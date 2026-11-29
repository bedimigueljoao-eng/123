import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  GeneratePlanRequest,
  GroundingSource,
  SkillLevel,
  SkillPlan,
  StudyDepth,
  StudyModule,
  StudySession,
  VideoLanguage,
  Weekday,
  YouTubeVideo,
} from './src/types/study.ts';
import { ALL_WEEKDAYS } from './src/types/study.ts';
import {
  buildYouTubeSearchUrl,
  computeFocusSplit,
  extractYouTubeVideoId,
  sanitizeExternalUrl,
} from './src/utils/schedule.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';
const FALLBACK_FREE_MODEL = 'gemini-3.1-flash-lite';

function isRetryableGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('NOT_FOUND') ||
    msg.includes('404')
  );
}

function parseGeminiJson<T>(rawText: string | undefined): T {
  const trimmed = (rawText ?? '').trim();
  if (!trimmed) {
    throw new Error('GEMINI_EMPTY_RESPONSE');
  }
  const withoutFences = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(withoutFences) as T;
  } catch {
    const firstBrace = withoutFences.indexOf('{');
    const lastBrace = withoutFences.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(withoutFences.slice(firstBrace, lastBrace + 1)) as T;
    }
    throw new Error('GEMINI_INVALID_JSON');
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function generateFreeTier(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>
) {
  try {
    return await ai.models.generateContent({ model: MODEL_NAME, ...params });
  } catch (err) {
    if (isRetryableGeminiError(err)) {
      await sleep(1200);
      const fallbackConfig = params.config
        ? { ...params.config, thinkingConfig: undefined }
        : undefined;
      try {
        return await ai.models.generateContent({
          model: FALLBACK_FREE_MODEL,
          contents: params.contents,
          config: fallbackConfig,
        });
      } catch (fallbackErr) {
        if (isRetryableGeminiError(fallbackErr)) {
          await sleep(1800);
          return await ai.models.generateContent({
            model: FALLBACK_FREE_MODEL,
            contents: params.contents,
            config: fallbackConfig,
          });
        }
        throw fallbackErr;
      }
    }
    throw err;
  }
}

async function generateStreamFreeTier(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContentStream']>[0], 'model'>
) {
  try {
    return await ai.models.generateContentStream({ model: MODEL_NAME, ...params });
  } catch (err) {
    if (isRetryableGeminiError(err)) {
      await sleep(1000);
      const fallbackConfig = params.config
        ? { ...params.config, thinkingConfig: undefined }
        : undefined;
      return await ai.models.generateContentStream({
        model: FALLBACK_FREE_MODEL,
        contents: params.contents,
        config: fallbackConfig,
      });
    }
    throw err;
  }
}

const VALID_LEVELS: SkillLevel[] = ['Iniciante', 'Intermediário', 'Avançado'];
const VALID_DEPTHS: StudyDepth[] = ['Fundamentos Sólidos', 'Domínio Prático', 'Maestria Profunda'];
const VALID_LANGUAGES: VideoLanguage[] = ['Português e Inglês', 'Apenas Português', 'Apenas Inglês'];

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function normalizeGenerateRequest(body: unknown): GeneratePlanRequest {
  if (!body || typeof body !== 'object') {
    throw new Error('Dados da requisição inválidos.');
  }
  const raw = body as Record<string, unknown>;
  const skillName = typeof raw.skillName === 'string' ? raw.skillName.trim().slice(0, 140) : '';
  if (skillName.length < 2) {
    throw new Error('Informe uma habilidade ou tema com pelo menos 2 caracteres.');
  }

  const level: SkillLevel = VALID_LEVELS.includes(raw.level as SkillLevel)
    ? (raw.level as SkillLevel)
    : 'Iniciante';
  const depth: StudyDepth = VALID_DEPTHS.includes(raw.depth as StudyDepth)
    ? (raw.depth as StudyDepth)
    : 'Domínio Prático';
  const videoLanguage: VideoLanguage = VALID_LANGUAGES.includes(raw.videoLanguage as VideoLanguage)
    ? (raw.videoLanguage as VideoLanguage)
    : 'Português e Inglês';

  const rawMinutes = Number(raw.minutesPerDay);
  const minutesPerDay = Number.isFinite(rawMinutes)
    ? Math.min(360, Math.max(15, Math.round(rawMinutes)))
    : 60;

  const rawWeeks = Number(raw.weeksCount);
  const weeksCount = Number.isFinite(rawWeeks)
    ? Math.min(16, Math.max(1, Math.round(rawWeeks)))
    : 4;

  const rawDays = Array.isArray(raw.availableDays) ? raw.availableDays : [];
  const filteredDays = ALL_WEEKDAYS.filter((d) => rawDays.includes(d));
  const availableDays: Weekday[] =
    filteredDays.length > 0 ? filteredDays : ['Seg', 'Qua', 'Sex'];

  return {
    skillName,
    level,
    depth,
    minutesPerDay,
    availableDays,
    weeksCount,
    videoLanguage,
  };
}

function collectVerifiedYouTubeUrls(text: string, chunks: GroundingSource[]): Set<string> {
  const verifiedIds = new Set<string>();
  const urlRegex = /https?:\/\/[^\s)"'<>]+/g;

  for (const chunk of chunks) {
    const id = extractYouTubeVideoId(chunk.uri);
    if (id) verifiedIds.add(id);
  }

  const matches = text.match(urlRegex) || [];
  for (const match of matches) {
    const cleaned = match.replace(/[.,;!?]+$/, '');
    const id = extractYouTubeVideoId(cleaned);
    if (id) verifiedIds.add(id);
  }

  return verifiedIds;
}

function handleGeminiError(err: unknown, res: express.Response) {
  const message = err instanceof Error ? err.message : 'Erro desconhecido ao gerar plano.';
  if (message === 'GEMINI_API_KEY_MISSING') {
    return res.status(500).json({
      error:
        'A chave GEMINI_API_KEY não está configurada no servidor. Configure-a no painel Settings > Secrets.',
    });
  }
  if (message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID') || message.includes('403')) {
    return res.status(403).json({
      error:
        'Falha na autenticação com a API Gemini. Verifique sua chave no painel Settings > Secrets.',
    });
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return res.status(429).json({
      error:
        'Limite gratuito de requisições atingido no momento. Aguarde alguns segundos e tente novamente.',
    });
  }
  if (message.includes('UNAVAILABLE') || message.includes('503')) {
    return res.status(503).json({
      error:
        'Os servidores gratuitos da IA estão momentaneamente sobrecarregados. Tente novamente em alguns segundos.',
    });
  }
  if (message.includes('Informe uma habilidade') || message.includes('Dados da requisição')) {
    return res.status(400).json({ error: message });
  }
  console.error('Erro no servidor Polímata:', err);
  const safeReason =
    message === 'GEMINI_EMPTY_RESPONSE' || message === 'GEMINI_INVALID_JSON'
      ? 'A resposta da IA veio incompleta. Tente gerar novamente.'
      : 'Não foi possível concluir a geração do plano de estudo. Tente novamente em instantes.';
  return res.status(500).json({ error: safeReason });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const allowedOrigins = new Set<string>([
    'capacitor://localhost',
    'http://localhost',
    'https://localhost',
    'http://localhost:3000',
  ]);
  if (process.env.APP_URL) {
    const safeAppUrl = sanitizeExternalUrl(process.env.APP_URL);
    if (safeAppUrl) {
      allowedOrigins.add(new URL(safeAppUrl).origin);
    }
  }
  if (process.env.CORS_ORIGIN) {
    for (const rawOrigin of process.env.CORS_ORIGIN.split(',')) {
      const safeOrigin = sanitizeExternalUrl(rawOrigin);
      if (safeOrigin) {
        allowedOrigins.add(new URL(safeOrigin).origin);
      }
    }
  }

  app.use('/api', (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    return next();
  });

  app.get('/api/health', (_req, res) => {
    return res.json({ ok: true, model: MODEL_NAME, fallbackModel: FALLBACK_FREE_MODEL });
  });

  app.post('/api/plans/generate', async (req, res) => {
    try {
      const input = normalizeGenerateRequest(req.body);
      const ai = getGeminiClient();

      const languageInstruction =
        input.videoLanguage === 'Apenas Português'
          ? 'Priorize vídeos e aulas em Português (Brasil ou Portugal) de canais educacionais sérios e universitários.'
          : input.videoLanguage === 'Apenas Inglês'
            ? 'Priorize palestras universitárias, cursos completos e canais técnicos renomados em Inglês (MIT OCW, Stanford, 3Blue1Brown, etc. quando relevante).'
            : 'Misture os melhores vídeos em Português e Inglês (canais universitários, especialistas reconhecidos e aulas completas).';

      // Step 1: Google Search grounding to find real YouTube videos & educational references (with graceful fallback on quota limits)
      let searchText = '';
      const groundingSources: GroundingSource[] = [];
      const seenUris = new Set<string>();

      try {
        const searchPrompt = `Pesquise no YouTube 6 vídeos reais para dominar: "${input.skillName}" (${input.level}).
${languageInstruction}
Liste título, canal e URL youtube.com/watch?v=...`;

        const searchPromise = ai.models.generateContent({
          model: MODEL_NAME,
          contents: searchPrompt,
          config: {
            tools: [{ googleSearch: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });
        const timeoutPromise = new Promise<never>((_, reject) => {
          setTimeout(() => reject(new Error('SEARCH_TIMEOUT')), 3500);
        });
        const searchResponse = await Promise.race([searchPromise, timeoutPromise]);

        searchText = searchResponse.text ?? '';
        const rawChunks = searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        for (const chunk of rawChunks) {
          const uri = chunk.web?.uri;
          const title = chunk.web?.title;
          if (uri && title) {
            const safeUri = sanitizeExternalUrl(uri);
            if (safeUri && !seenUris.has(safeUri)) {
              seenUris.add(safeUri);
              groundingSources.push({ title: title.slice(0, 140), uri: safeUri });
            }
          }
        }
      } catch (searchErr) {
        console.warn('Pesquisa Google Search ignorada por tempo/limite, usando síntese direta:', searchErr);
      }

      const verifiedVideoIds = collectVerifiedYouTubeUrls(searchText, groundingSources);

      const totalSessionsTarget = input.weeksCount * input.availableDays.length;
      const cappedSessionsTarget = Math.min(48, Math.max(input.availableDays.length, totalSessionsTarget));
      const modulesTarget = Math.min(4, Math.max(3, Math.ceil(input.weeksCount / 3) + 1));
      const aiSessionsTarget = Math.min(6, Math.max(modulesTarget, cappedSessionsTarget));

      // Step 2: Synthesize rigorous curriculum, curated videos, and core study sessions
      const synthesisPrompt = `Crie um plano de estudo rigoroso e conciso em Português para dominar "${input.skillName}".

Parâmetros do estudante:
- Nível atual: ${input.level}
- Profundidade: ${input.depth}
- Tempo/dia: ${input.minutesPerDay} min | Dias: ${input.availableDays.join(', ')} | Semanas: ${input.weeksCount}
- Idioma dos vídeos: ${input.videoLanguage}

Resultados reais da pesquisa YouTube (use URLs verificadas abaixo; se não houver watch?v= explícito, deixe url "" e dê título e canal exatos):
---
${searchText.slice(0, 7000)}
---
Fontes:
${groundingSources.map((s) => `- ${s.title}: ${s.uri}`).join('\n').slice(0, 1500)}

Requisitos estruturais (frases curtas e densas):
1. "thesis": 2 frases sobre como dominar "${input.skillName}" transforma a capacidade analítica do estudante.
2. "cognitivePrinciples": 3 princípios cognitivos específicos desta área.
3. "firstPrinciples": 3 primeiros princípios irredutíveis da área.
4. "commonTraps": 3 armadilhas que eliminam estudantes comuns.
5. "capstoneProject": 1 projeto-mestre prático final.
6. "modules": Exatamente ${modulesTarget} módulos progressivos (index 0..${modulesTarget - 1}).
7. "videos": Entre 5 e 7 vídeos reais recomendados ligados aos módulos (moduleIndex 0..${modulesTarget - 1}).
8. "sessions": Exatamente ${aiSessionsTarget} sessões progressivas cobrindo todos os ${modulesTarget} módulos (moduleIndex 0..${modulesTarget - 1}), cada uma com objetivo direto, pergunta de Recordação Ativa, Desafio de Feynman, protocolo de 24h (mentalDrill) e videoIndices.`;

      const structuredResponse = await generateFreeTier(ai, {
        contents: synthesisPrompt,
        config: {
          systemInstruction:
            'Responda exclusivamente em Português claro, preciso e direto. Evite jargões vazios e foque em rigor intelectual de nível universitário de elite, primeiros princípios, prática deliberada e aplicação real.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              thesis: { type: Type.STRING },
              cognitivePrinciples: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              firstPrinciples: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              commonTraps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              capstoneProject: { type: Type.STRING },
              modules: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    index: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    subtitle: { type: Type.STRING },
                    estimatedHours: { type: Type.NUMBER },
                    coreMentalModels: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    keyConcepts: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    practicalMilestone: { type: Type.STRING },
                  },
                  required: [
                    'index',
                    'title',
                    'subtitle',
                    'estimatedHours',
                    'coreMentalModels',
                    'keyConcepts',
                    'practicalMilestone',
                  ],
                },
              },
              videos: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    channel: { type: Type.STRING },
                    durationMinutes: { type: Type.INTEGER },
                    url: { type: Type.STRING },
                    moduleIndex: { type: Type.INTEGER },
                    whyWatch: { type: Type.STRING },
                    keyTakeaways: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: [
                    'title',
                    'channel',
                    'durationMinutes',
                    'url',
                    'moduleIndex',
                    'whyWatch',
                    'keyTakeaways',
                  ],
                },
              },
              sessions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    week: { type: Type.INTEGER },
                    weekday: { type: Type.STRING },
                    moduleIndex: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    objective: { type: Type.STRING },
                    activeRecallPrompt: { type: Type.STRING },
                    feynmanChallenge: { type: Type.STRING },
                    mentalDrill: { type: Type.STRING },
                    videoIndices: {
                      type: Type.ARRAY,
                      items: { type: Type.INTEGER },
                    },
                  },
                  required: [
                    'week',
                    'weekday',
                    'moduleIndex',
                    'title',
                    'objective',
                    'activeRecallPrompt',
                    'feynmanChallenge',
                    'mentalDrill',
                    'videoIndices',
                  ],
                },
              },
            },
            required: [
              'thesis',
              'cognitivePrinciples',
              'firstPrinciples',
              'commonTraps',
              'capstoneProject',
              'modules',
              'videos',
              'sessions',
            ],
          },
        },
      });

      const parsed = parseGeminiJson<{
        thesis?: string;
        cognitivePrinciples?: string[];
        firstPrinciples?: string[];
        commonTraps?: string[];
        capstoneProject?: string;
        modules?: Array<Partial<StudyModule>>;
        videos?: Array<{
          title?: string;
          channel?: string;
          durationMinutes?: number;
          url?: string;
          moduleIndex?: number;
          whyWatch?: string;
          keyTakeaways?: string[];
        }>;
        sessions?: Array<{
          week?: number;
          weekday?: string;
          moduleIndex?: number;
          title?: string;
          objective?: string;
          activeRecallPrompt?: string;
          feynmanChallenge?: string;
          mentalDrill?: string;
          videoIndices?: number[];
        }>;
      }>(structuredResponse.text);

      const planId = `plan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      const modules: StudyModule[] = (parsed.modules ?? []).map((m, idx) => ({
        index: idx,
        title: (m.title || `Módulo ${idx + 1}`).trim(),
        subtitle: (m.subtitle || '').trim(),
        estimatedHours: Number.isFinite(m.estimatedHours) ? Math.max(1, Number(m.estimatedHours)) : 4,
        coreMentalModels: Array.isArray(m.coreMentalModels) ? m.coreMentalModels.slice(0, 4) : [],
        keyConcepts: Array.isArray(m.keyConcepts) ? m.keyConcepts.slice(0, 6) : [],
        practicalMilestone: (m.practicalMilestone || '').trim(),
      }));

      const safeModules = modules.length > 0 ? modules : [
        {
          index: 0,
          title: `Fundamentos de ${input.skillName}`,
          subtitle: 'Base estrutural e modelos mentais essenciais',
          estimatedHours: Math.max(2, Math.round((cappedSessionsTarget * input.minutesPerDay) / 60)),
          coreMentalModels: ['Primeiros Princípios', 'Técnica de Feynman'],
          keyConcepts: [input.skillName],
          practicalMilestone: 'Explicar os fundamentos centrais sem consultar anotações.',
        },
      ];

      const videos: YouTubeVideo[] = (parsed.videos ?? []).map((v, idx) => {
        const title = (v.title || `Aula ${idx + 1}: ${input.skillName}`).trim();
        const channel = (v.channel || 'YouTube').trim();
        const searchUrl = buildYouTubeSearchUrl(`${title} ${channel}`);
        const rawUrl = (v.url || '').trim();
        const extractedId = rawUrl ? extractYouTubeVideoId(rawUrl) : null;
        // Trust videoId only if it appeared in our Google Search grounding results
        const verifiedId = extractedId && verifiedVideoIds.has(extractedId) ? extractedId : null;
        const safeWatchUrl = verifiedId
          ? `https://www.youtube.com/watch?v=${verifiedId}`
          : searchUrl;

        const modIdx =
          typeof v.moduleIndex === 'number' && v.moduleIndex >= 0 && v.moduleIndex < safeModules.length
            ? v.moduleIndex
            : idx % safeModules.length;

        return {
          id: `${planId}_vid_${idx}`,
          title,
          channel,
          durationMinutes: Number.isFinite(v.durationMinutes)
            ? Math.min(240, Math.max(4, Math.round(Number(v.durationMinutes))))
            : 20,
          url: safeWatchUrl,
          searchUrl,
          videoId: verifiedId,
          moduleIndex: modIdx,
          whyWatch: (v.whyWatch || 'Aprofunda o entendimento prático deste módulo.').trim(),
          keyTakeaways: Array.isArray(v.keyTakeaways) ? v.keyTakeaways.slice(0, 4) : [],
          watched: false,
        };
      });

      // Deterministic slot normalization so the schedule ALWAYS matches user's exact days & weeks
      const rawSessions = parsed.sessions ?? [];
      const sessions: StudySession[] = [];
      let cursor = 0;

      for (let week = 1; week <= input.weeksCount; week++) {
        for (const weekday of input.availableDays) {
          if (sessions.length >= cappedSessionsTarget) break;
          const mappedIdx =
            rawSessions.length > 0
              ? Math.min(
                  rawSessions.length - 1,
                  Math.floor((cursor / cappedSessionsTarget) * rawSessions.length)
                )
              : 0;
          const src = rawSessions[mappedIdx];
          const isExtensionPass =
            rawSessions.length < cappedSessionsTarget &&
            cursor > 0 &&
            Math.floor(((cursor - 1) / cappedSessionsTarget) * rawSessions.length) === mappedIdx;
          const modIdx =
            src &&
            typeof src.moduleIndex === 'number' &&
            src.moduleIndex >= 0 &&
            src.moduleIndex < safeModules.length
              ? src.moduleIndex
              : Math.min(
                  safeModules.length - 1,
                  Math.floor((cursor / cappedSessionsTarget) * safeModules.length)
                );

          const linkedVideoIds = (src?.videoIndices ?? [])
            .filter((vi) => typeof vi === 'number' && vi >= 0 && vi < videos.length)
            .map((vi) => videos[vi].id);

          if (linkedVideoIds.length === 0) {
            const modVideos = videos.filter((v) => v.moduleIndex === modIdx);
            if (modVideos.length > 0) {
              linkedVideoIds.push(modVideos[0].id);
            } else if (videos.length > 0) {
              linkedVideoIds.push(videos[cursor % videos.length].id);
            }
          }

          const baseTitle = (src?.title || `${safeModules[modIdx].title} — Sessão ${cursor + 1}`).trim();
          sessions.push({
            id: `${planId}_ses_${sessions.length}`,
            week,
            weekday,
            moduleIndex: modIdx,
            title: isExtensionPass ? `${baseTitle} (Prática & Consolidação)` : baseTitle,
            durationMinutes: input.minutesPerDay,
            focusSplit: computeFocusSplit(input.minutesPerDay),
            objective: (src?.objective || safeModules[modIdx].subtitle || 'Dominar conceitos centrais e praticar.').trim(),
            activeRecallPrompt: (
              src?.activeRecallPrompt ||
              `Sem olhar suas notas, liste os 3 pilares principais de "${safeModules[modIdx].title}".`
            ).trim(),
            feynmanChallenge: (
              src?.feynmanChallenge ||
              `Explique em 4 frases simples como funciona o conceito central desta sessão para alguém iniciante.`
            ).trim(),
            mentalDrill: (
              src?.mentalDrill ||
              `Observe hoje 1 situação real onde este conceito se aplica e anote a variável decisiva antes de agir.`
            ).trim(),
            recommendedVideoIds: Array.from(new Set(linkedVideoIds)).slice(0, 2),
            completed: false,
            notes: '',
          });

          cursor++;
        }
      }

      const plan: SkillPlan = {
        id: planId,
        skillName: input.skillName,
        createdAt: new Date().toISOString(),
        level: input.level,
        depth: input.depth,
        minutesPerDay: input.minutesPerDay,
        availableDays: input.availableDays,
        weeksCount: input.weeksCount,
        videoLanguage: input.videoLanguage,
        thesis: (parsed.thesis || '').trim(),
        cognitivePrinciples: Array.isArray(parsed.cognitivePrinciples)
          ? parsed.cognitivePrinciples.slice(0, 3)
          : [],
        firstPrinciples: Array.isArray(parsed.firstPrinciples)
          ? parsed.firstPrinciples.slice(0, 4)
          : [],
        commonTraps: Array.isArray(parsed.commonTraps)
          ? parsed.commonTraps.slice(0, 3)
          : [],
        capstoneProject: (parsed.capstoneProject || '').trim(),
        modules: safeModules,
        videos,
        sessions,
        groundingSources: groundingSources.slice(0, 8),
      };

      return res.json({ plan });
    } catch (err) {
      return handleGeminiError(err, res);
    }
  });

  app.post('/api/plans/deepen-module', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const skillName = typeof body.skillName === 'string' ? body.skillName.trim().slice(0, 140) : '';
      const moduleTitle = typeof body.moduleTitle === 'string' ? body.moduleTitle.trim().slice(0, 140) : '';
      const moduleIndex = Number.isInteger(body.moduleIndex) ? Number(body.moduleIndex) : 0;
      const videoLanguage: VideoLanguage = VALID_LANGUAGES.includes(body.videoLanguage as VideoLanguage)
        ? (body.videoLanguage as VideoLanguage)
        : 'Português e Inglês';

      if (!skillName || !moduleTitle) {
        return res.status(400).json({ error: 'Dados do módulo inválidos.' });
      }

      const ai = getGeminiClient();

      let searchText = '';
      let chunks: GroundingSource[] = [];
      try {
        const searchResponse = await generateFreeTier(ai, {
          contents: `Encontre 3 vídeos ou palestras excelentes e reais no YouTube sobre "${moduleTitle}" dentro do contexto de "${skillName}" (${videoLanguage}). Inclua links youtube.com/watch?v=... quando disponíveis, título exato, canal e duração estimada.`,
          config: {
            tools: [{ googleSearch: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        searchText = searchResponse.text ?? '';
        const rawChunks = searchResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
        chunks = rawChunks
          .map((c) => ({
            title: c.web?.title || '',
            uri: c.web?.uri ? sanitizeExternalUrl(c.web.uri) || '' : '',
          }))
          .filter((c) => c.uri);
      } catch (searchErr) {
        console.warn('Pesquisa de aprofundamento ignorada por limite temporário:', searchErr);
      }

      const verifiedIds = collectVerifiedYouTubeUrls(searchText, chunks);

      const synthesisResponse = await generateFreeTier(ai, {
        contents: `Com base nos resultados de pesquisa abaixo sobre "${moduleTitle}" (${skillName}), gere:
1. "deepDiveQuestions": 3 perguntas difíceis de pensamento crítico / aplicação prática para testar domínio real deste módulo.
2. "videos": 2 vídeos recomendados do YouTube encontrados abaixo (deixe url "" se não houver watch?v= explícito).

Resultados da pesquisa:
${searchText.slice(0, 6000)}`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              deepDiveQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              videos: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    channel: { type: Type.STRING },
                    durationMinutes: { type: Type.INTEGER },
                    url: { type: Type.STRING },
                    whyWatch: { type: Type.STRING },
                    keyTakeaways: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: ['title', 'channel', 'durationMinutes', 'url', 'whyWatch', 'keyTakeaways'],
                },
              },
            },
            required: ['deepDiveQuestions', 'videos'],
          },
        },
      });

      const parsed = parseGeminiJson<{
        deepDiveQuestions?: string[];
        videos?: Array<{
          title?: string;
          channel?: string;
          durationMinutes?: number;
          url?: string;
          whyWatch?: string;
          keyTakeaways?: string[];
        }>;
      }>(synthesisResponse.text);

      const stamp = Date.now();
      const extraVideos: YouTubeVideo[] = (parsed.videos ?? []).map((v, idx) => {
        const title = (v.title || `${moduleTitle} — Aula Complementar ${idx + 1}`).trim();
        const channel = (v.channel || 'YouTube').trim();
        const searchUrl = buildYouTubeSearchUrl(`${title} ${channel}`);
        const extractedId = v.url ? extractYouTubeVideoId(v.url) : null;
        const verifiedId = extractedId && verifiedIds.has(extractedId) ? extractedId : null;
        return {
          id: `deep_${stamp}_${idx}`,
          title,
          channel,
          durationMinutes: Number.isFinite(v.durationMinutes)
            ? Math.min(240, Math.max(5, Math.round(Number(v.durationMinutes))))
            : 25,
          url: verifiedId ? `https://www.youtube.com/watch?v=${verifiedId}` : searchUrl,
          searchUrl,
          videoId: verifiedId,
          moduleIndex,
          whyWatch: (v.whyWatch || 'Aprofundamento prático deste tópico.').trim(),
          keyTakeaways: Array.isArray(v.keyTakeaways) ? v.keyTakeaways.slice(0, 3) : [],
          watched: false,
        };
      });

      return res.json({
        deepDiveQuestions: Array.isArray(parsed.deepDiveQuestions)
          ? parsed.deepDiveQuestions.slice(0, 3)
          : [],
        videos: extraVideos,
      });
    } catch (err) {
      return handleGeminiError(err, res);
    }
  });

  app.post('/api/tutor/chat', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const skillName = typeof body.skillName === 'string' ? body.skillName.trim().slice(0, 140) : '';
      const level = VALID_LEVELS.includes(body.level as SkillLevel)
        ? (body.level as SkillLevel)
        : 'Iniciante';
      const moduleTitle =
        typeof body.moduleTitle === 'string' ? body.moduleTitle.trim().slice(0, 160) : '';
      const mode =
        body.mode === 'defense' || body.mode === 'scenario' || body.mode === 'strategic'
          ? body.mode
          : 'socratic';
      const userMessage =
        typeof body.message === 'string' ? body.message.trim().slice(0, 3000) : '';

      if (!skillName || !userMessage) {
        return res.status(400).json({ error: 'Informe uma mensagem válida para o tutor.' });
      }

      const rawHistory = Array.isArray(body.history) ? body.history.slice(-10) : [];
      const historyContents = rawHistory
        .filter(
          (item): item is { role: 'user' | 'model'; text: string } =>
            Boolean(item) &&
            typeof item === 'object' &&
            (item.role === 'user' || item.role === 'model') &&
            typeof item.text === 'string' &&
            item.text.trim().length > 0
        )
        .map((item) => ({
          role: item.role,
          parts: [{ text: item.text.slice(0, 3000) }],
        }));

      const modeInstruction =
        mode === 'defense'
          ? 'Modo BANCA DE DEFESA ORAL (estilo Oxford/MIT): Avalie a resposta do estudante com rigor cirúrgico. Aponte qualquer imprecisão conceitual, exija definições exatas ou contraexemplos e encerre sempre com uma única pergunta difícil de arguição.'
          : mode === 'scenario'
            ? 'Modo CENÁRIO REAL E DECISÃO ESTRATÉGICA: Apresente ou critique um problema complexo de mundo real usando esta habilidade. Analise os trade-offs da decisão do estudante, revele consequências de segunda e terceira ordem e proponha a próxima variável crítica.'
            : mode === 'strategic'
              ? 'Modo ANÁLISE FRIA E PRESSÃO: Treine controle emocional absoluto, dedução lógica e leitura de incentivos ocultos. Exija que o estudante separe fato de emoção, identifique vieses ou manipulações na situação analisada, antecipe 3 jogadas à frente e tome a decisão de maior valor esperado sem impulsividade.'
              : 'Modo DIÁLOGO SOCRÁTICO: Nunca entregue uma aula passiva longa. Valide brevemente o que estiver correto no raciocínio do estudante, exponha pressupostos ocultos usando primeiros princípios e conduza-o com 1 ou 2 perguntas socráticas precisas para que ele deduza a resposta.';

      const systemInstruction = `Você é um tutor particular polímata treinando um estudante para alcançar o nível dos 1% mais capazes em "${skillName}" (nível atual: ${level}${moduleTitle ? `, foco no módulo: "${moduleTitle}"` : ''}).
${modeInstruction}
Regras:
- Responda exclusivamente em Português claro, denso em valor intelectual e sem bajulação.
- Use exemplos concretos, modelos mentais e raciocínio de primeiros princípios.
- Mantenha respostas objetivas e estruturadas (máximo ~220 palavras por turno, para manter o ritmo de treino ativo).`;

      const ai = getGeminiClient();

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');

      const stream = await generateStreamFreeTier(ai, {
        contents: [
          ...historyContents,
          { role: 'user', parts: [{ text: userMessage }] },
        ],
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      for await (const chunk of stream) {
        if (chunk.text) {
          res.write(`data: ${JSON.stringify({ text: chunk.text })}\n\n`);
        }
      }
      res.write('data: [DONE]\n\n');
      return res.end();
    } catch (err) {
      if (!res.headersSent) {
        return handleGeminiError(err, res);
      }
      res.write(`data: ${JSON.stringify({ error: 'Falha durante a resposta do tutor.' })}\n\n`);
      return res.end();
    }
  });

  app.post('/api/tutor/evaluate-feynman', async (req, res) => {
    try {
      const body = req.body as Record<string, unknown>;
      const skillName = typeof body.skillName === 'string' ? body.skillName.trim().slice(0, 140) : '';
      const sessionTitle =
        typeof body.sessionTitle === 'string' ? body.sessionTitle.trim().slice(0, 160) : '';
      const objective = typeof body.objective === 'string' ? body.objective.trim().slice(0, 500) : '';
      const feynmanChallenge =
        typeof body.feynmanChallenge === 'string'
          ? body.feynmanChallenge.trim().slice(0, 500)
          : '';
      const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 4000) : '';

      if (!skillName || notes.length < 15) {
        return res.status(400).json({
          error: 'Escreva pelo menos uma explicação curta (15+ caracteres) antes de submeter à avaliação.',
        });
      }

      const ai = getGeminiClient();
      const response = await generateFreeTier(ai, {
        contents: `Você é um examinador sênior de elite avaliando a síntese Feynman de um estudante em "${skillName}".
Sessão: ${sessionTitle}
Objetivo da sessão: ${objective}
Desafio proposto: ${feynmanChallenge}

Explicação escrita pelo estudante:
"""
${notes}
"""

Avalie com honestidade intelectual e rigor:
- "strengths": o que demonstra compreensão real e clareza causal.
- "blindSpot": a principal lacuna lógica, simplificação perigosa ou conceito que faltou explicar.
- "followUpQuestion": uma pergunta cirúrgica para o estudante testar se realmente domina o mecanismo.
- "masteryStatus": retorne exatamente "Sólido" se a explicação cobrir o mecanismo central com precisão, ou "Precisa Refinar" se estiver superficial ou imprecisa.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              strengths: { type: Type.STRING },
              blindSpot: { type: Type.STRING },
              followUpQuestion: { type: Type.STRING },
              masteryStatus: { type: Type.STRING },
            },
            required: ['strengths', 'blindSpot', 'followUpQuestion', 'masteryStatus'],
          },
        },
      });

      const parsed = parseGeminiJson<{
        strengths?: string;
        blindSpot?: string;
        followUpQuestion?: string;
        masteryStatus?: string;
      }>(response.text);

      const masteryStatus =
        parsed.masteryStatus === 'Sólido' ? 'Sólido' : 'Precisa Refinar';

      return res.json({
        evaluation: {
          strengths: (parsed.strengths || 'Boa estrutura inicial de síntese.').trim(),
          blindSpot: (parsed.blindSpot || 'Aprofunde os mecanismos causais e exceções.').trim(),
          followUpQuestion: (
            parsed.followUpQuestion || 'Como esse conceito falharia em um caso extremo?'
          ).trim(),
          masteryStatus,
          evaluatedAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      return handleGeminiError(err, res);
    }
  });

  app.use('/api', (_req, res) => {
    return res.status(404).json({ error: 'Rota da API não encontrada.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Aplicação não compilada.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Polímata servidor ativo em http://localhost:${PORT}`);
  });
}

startServer();
