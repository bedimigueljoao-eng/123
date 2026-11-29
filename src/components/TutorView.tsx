import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, Loader2, RotateCcw } from 'lucide-react';
import type { SkillPlan, TutorMessage, TutorMode } from '../types/study.ts';
import { apiUrl } from '../utils/api.ts';

interface TutorViewProps {
  plan: SkillPlan;
  initialModuleIndex?: number | null;
}

const MODE_LABELS: { id: TutorMode; label: string; description: string }[] = [
  {
    id: 'socratic',
    label: 'Diálogo Socrático',
    description: 'Deduza conceitos por primeiros princípios através de perguntas guiadas.',
  },
  {
    id: 'defense',
    label: 'Banca de Defesa',
    description: 'Arguição oral rigorosa estilo Oxford/MIT para expor lacunas no seu domínio.',
  },
  {
    id: 'scenario',
    label: 'Cenário Real',
    description: 'Decisões estratégicas sob restrições reais e análise de segunda ordem.',
  },
  {
    id: 'strategic',
    label: 'Análise Fria & Pressão',
    description: 'Dedução lógica sem impulso emocional, leitura de incentivos e antecipação de jogadas.',
  },
];

function loadTutorHistory(planId: string): TutorMessage[] {
  try {
    const raw = window.localStorage.getItem(`polimata_tutor_${planId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TutorMessage[]) : [];
  } catch {
    return [];
  }
}

export const TutorView: React.FC<TutorViewProps> = ({ plan, initialModuleIndex }) => {
  const [mode, setMode] = useState<TutorMode>('socratic');
  const [selectedModuleIdx, setSelectedModuleIdx] = useState<number | 'all'>(
    typeof initialModuleIndex === 'number' ? initialModuleIndex : 'all'
  );
  const [messages, setMessages] = useState<TutorMessage[]>(() => loadTutorHistory(plan.id));
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages(loadTutorHistory(plan.id));
  }, [plan.id]);

  useEffect(() => {
    if (typeof initialModuleIndex === 'number') {
      setSelectedModuleIdx(initialModuleIndex);
    }
  }, [initialModuleIndex]);

  useEffect(() => {
    try {
      window.localStorage.setItem(`polimata_tutor_${plan.id}`, JSON.stringify(messages));
    } catch {
      // Ignore storage quota errors
    }
  }, [plan.id, messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  const activeModuleTitle = useMemo(() => {
    if (selectedModuleIdx === 'all') return '';
    return plan.modules[selectedModuleIdx]?.title || '';
  }, [plan.modules, selectedModuleIdx]);

  const starterPrompts = useMemo(() => {
    const scope = activeModuleTitle || plan.skillName;
    if (mode === 'defense') {
      return [
        `Faça-me uma pergunta difícil de banca oral sobre ${scope}.`,
        `Quero defender os primeiros princípios de ${scope}. Pode me arguir.`,
        `Qual é o contraexemplo que derruba a visão superficial sobre ${scope}?`,
      ];
    }
    if (mode === 'scenario') {
      return [
        `Proponha um caso complexo do mundo real aplicando ${scope} para eu resolver.`,
        `Quais consequências de segunda ordem quase ninguém prevê ao aplicar ${scope}?`,
        `Teste minha tomada de decisão sob incerteza dentro de ${scope}.`,
      ];
    }
    if (mode === 'strategic') {
      return [
        `Simule uma situação de alta pressão envolvendo ${scope} onde preciso manter calma absoluta e deduzir incentivos ocultos.`,
        `Apresente um argumento aparentemente convincente sobre ${scope} contendo uma falha lógica oculta para eu desmontar.`,
        `Como pensar 3 jogadas à frente usando ${scope} sem revelar minhas intenções cedo demais?`,
      ];
    }
    return [
      `Guie-me pelos primeiros princípios de ${scope} através de perguntas.`,
      `Explique onde a intuição comum falha em ${scope} e me teste em seguida.`,
      `Ajude-me a conectar ${scope} a modelos mentais de outras disciplinas.`,
    ];
  }, [mode, activeModuleTitle, plan.skillName]);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isStreaming) return;

    setErrorMsg(null);
    const userMsg: TutorMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      text: trimmed,
      mode,
      moduleTitle: activeModuleTitle || undefined,
    };

    const assistantId = `msg_${Date.now()}_m`;
    const historyPayload = messages.slice(-8).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        id: assistantId,
        role: 'model',
        text: '',
        mode,
        moduleTitle: activeModuleTitle || undefined,
      },
    ]);
    setInput('');
    setIsStreaming(true);

    try {
      const response = await fetch(apiUrl('/api/tutor/chat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skillName: plan.skillName,
          level: plan.level,
          moduleTitle: activeModuleTitle,
          mode,
          message: trimmed,
          history: historyPayload,
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      const hasCustomBase = Boolean((import.meta.env.VITE_API_BASE_URL || '').trim());
      if (!response.ok) {
        const rawErr = await response.text();
        const lowerErr = rawErr.trim().toLowerCase();
        if (lowerErr.startsWith('<!doctype') || lowerErr.startsWith('<html')) {
          throw new Error(
            'Servidor de IA não encontrado nesta hospedagem. No APK Android ou site estático, configure VITE_API_BASE_URL com a URL do seu backend Node.'
          );
        }
        let errMessage =
          (response.status === 404 || response.status === 405) && !hasCustomBase
            ? 'Servidor de IA não encontrado nesta hospedagem (404). No APK ou site estático, configure VITE_API_BASE_URL apontando para o backend Node.'
            : `Falha ao conectar ao Tutor Socrático (${response.status}).`;
        try {
          const parsedErr = JSON.parse(rawErr) as { error?: string };
          if (parsedErr.error) errMessage = parsedErr.error;
        } catch {
          // keep fallback message
        }
        throw new Error(errMessage);
      }

      if (!contentType.includes('text/event-stream')) {
        const rawText = await response.text();
        const lowerText = rawText.trim().toLowerCase();
        if (lowerText.startsWith('<!doctype') || lowerText.startsWith('<html')) {
          throw new Error(
            'Servidor de IA não encontrado nesta hospedagem. Configure VITE_API_BASE_URL apontando para o backend Node.'
          );
        }
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Fluxo de resposta indisponível.');
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';

        for (const evt of events) {
          const line = evt.trim();
          if (!line.startsWith('data:')) continue;
          const payloadStr = line.slice(5).trim();
          if (payloadStr === '[DONE]') continue;
          try {
            const parsed = JSON.parse(payloadStr) as { text?: string; error?: string };
            if (parsed.error) {
              throw new Error(parsed.error);
            }
            if (parsed.text) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantId ? { ...m, text: m.text + parsed.text } : m
                )
              );
            }
          } catch (e) {
            if (e instanceof Error && e.message !== 'Unexpected end of JSON input') {
              throw e;
            }
          }
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro inesperado no tutor.');
      setMessages((prev) => prev.filter((m) => m.id !== assistantId || m.text.length > 0));
    } finally {
      setIsStreaming(false);
    }
  };

  const activeModeInfo = MODE_LABELS.find((m) => m.id === mode)!;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8] mb-1.5">
            Treinamento Cognitivo de Alta Exigência
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#0B1120]">
            Tutor Socrático — {plan.skillName}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{activeModeInfo.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Módulo em foco"
            value={selectedModuleIdx}
            onChange={(e) =>
              setSelectedModuleIdx(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-[#0B1120]"
          >
            <option value="all">Todo o plano ({plan.skillName})</option>
            {plan.modules.map((m) => (
              <option key={m.index} value={m.index}>
                Módulo {String(m.index + 1).padStart(2, '0')}: {m.title}
              </option>
            ))}
          </select>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#0B1120] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpar Sessão</span>
            </button>
          )}
        </div>
      </div>

      {/* Mode Segmented Control */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {MODE_LABELS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                mode === item.id
                  ? 'bg-white text-[#0B1120] shadow-xs'
                  : 'text-slate-600 hover:text-[#0B1120]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Dialogue Stage */}
      <div className="bg-white border border-slate-200 rounded-xl flex flex-col min-h-[480px]">
        <div className="flex-1 p-6 space-y-6 overflow-y-auto max-h-[540px]">
          {messages.length === 0 ? (
            <div className="py-10 max-w-2xl mx-auto space-y-6">
              <div className="space-y-2">
                <h2 className="font-serif text-xl font-semibold text-[#0B1120]">
                  Inicie um duelo intelectual com o Tutor
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Ao contrário de chats comuns, este tutor não dá respostas fáceis. Ele exige precisão, testa seus primeiros princípios e confronta lacunas no seu raciocínio.
                </p>
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-500">
                  Pontos de partida recomendados
                </div>
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                  {starterPrompts.map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => sendMessage(prompt)}
                      className="w-full text-left px-4 py-3.5 text-sm text-[#0B1120] hover:bg-[#F7F8FA] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <span>{prompt}</span>
                      <ArrowUp className="w-4 h-4 text-[#1D4ED8] rotate-45 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {messages.map((msg) => (
                <article
                  key={msg.id}
                  className={`pb-5 border-b border-slate-100 last:border-b-0 ${
                    msg.role === 'user' ? 'pl-0 sm:pl-10' : ''
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
                    <span
                      className={`font-semibold ${
                        msg.role === 'model' ? 'text-[#1D4ED8]' : 'text-[#0B1120]'
                      }`}
                    >
                      {msg.role === 'model' ? 'Tutor Polímata' : 'Você'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {MODE_LABELS.find((m) => m.id === msg.mode)?.label || 'Diálogo'}
                    </span>
                    {msg.moduleTitle && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[260px]">{msg.moduleTitle}</span>
                      </>
                    )}
                  </div>

                  <div className="text-sm sm:text-[15px] text-[#0B1120] leading-relaxed whitespace-pre-wrap">
                    {msg.text || (isStreaming ? 'Analisando raciocínio...' : '')}
                  </div>
                </article>
              ))}
              <div ref={endRef} />
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="mx-6 mb-3 p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
            {errorMsg}
          </div>
        )}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="border-t border-slate-200 p-4 flex items-end gap-3 bg-[#F7F8FA]/60 rounded-b-xl"
        >
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendMessage(input);
              }
            }}
            placeholder="Escreva seu argumento, resposta ou dúvida com máxima clareza... (Enter envia)"
            className="flex-1 px-4 py-2.5 text-sm rounded-lg border border-slate-300 bg-white text-[#0B1120] placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15 resize-none"
          />
          <button
            type="submit"
            disabled={isStreaming || !input.trim()}
            className="px-4 py-2.5 h-[42px] rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-300 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            {isStreaming ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Pensando...</span>
              </>
            ) : (
              <>
                <span>Responder</span>
                <ArrowUp className="w-3.5 h-3.5" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
