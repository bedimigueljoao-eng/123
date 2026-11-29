import React, { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, Calendar, Clock, PlayCircle } from 'lucide-react';
import type {
  GeneratePlanRequest,
  SkillLevel,
  StudyDepth,
  VideoLanguage,
  Weekday,
} from '../types/study.ts';
import { ALL_WEEKDAYS } from '../types/study.ts';
import { computeFocusSplit, formatMinutesHuman } from '../utils/schedule.ts';

interface SkillForgeViewProps {
  isGenerating: boolean;
  errorMessage: string | null;
  onSubmit: (payload: GeneratePlanRequest) => void;
  hasExistingPlans: boolean;
  onCancel?: () => void;
}

const STARTER_SKILLS = [
  'Inteligência Estratégica, Lógica Fria e Autocontrole',
  'Teoria dos Jogos e Pensamento de Segunda Ordem',
  'Lógica Formal, Dedução e Detecção de Vieses',
  'Regulação Emocional sob Pressão e Estoicismo',
  'Leitura Comportamental, Incentivos e Negociação',
];

const LEVELS: SkillLevel[] = ['Iniciante', 'Intermediário', 'Avançado'];
const DEPTHS: StudyDepth[] = ['Fundamentos Sólidos', 'Domínio Prático', 'Maestria Profunda'];
const MINUTE_PRESETS = [25, 45, 60, 90, 120];
const WEEK_PRESETS = [2, 4, 6, 8, 12];
const LANGUAGES: VideoLanguage[] = ['Português e Inglês', 'Apenas Português', 'Apenas Inglês'];

const LOADING_STEPS = [
  'Pesquisando aulas e palestras reais no YouTube...',
  'Estruturando módulos progressivos e modelos mentais...',
  'Distribuindo sessões no seu cronograma semanal...',
];

export const SkillForgeView: React.FC<SkillForgeViewProps> = ({
  isGenerating,
  errorMessage,
  onSubmit,
  hasExistingPlans,
  onCancel,
}) => {
  const [skillName, setSkillName] = useState('');
  const [level, setLevel] = useState<SkillLevel>('Iniciante');
  const [depth, setDepth] = useState<StudyDepth>('Domínio Prático');
  const [minutesPerDay, setMinutesPerDay] = useState<number>(60);
  const [availableDays, setAvailableDays] = useState<Weekday[]>(['Seg', 'Ter', 'Qua', 'Qui', 'Sex']);
  const [weeksCount, setWeeksCount] = useState<number>(4);
  const [videoLanguage, setVideoLanguage] = useState<VideoLanguage>('Português e Inglês');
  const [imageError, setImageError] = useState(false);
  const [loadingStepIdx, setLoadingStepIdx] = useState(0);

  useEffect(() => {
    if (!isGenerating) {
      setLoadingStepIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setLoadingStepIdx((prev) => (prev + 1) % LOADING_STEPS.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, [isGenerating]);

  const toggleDay = (day: Weekday) => {
    setAvailableDays((prev) => {
      if (prev.includes(day)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== day);
      }
      return ALL_WEEKDAYS.filter((d) => prev.includes(d) || d === day);
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillName.trim() || isGenerating) return;
    onSubmit({
      skillName: skillName.trim(),
      level,
      depth,
      minutesPerDay,
      availableDays,
      weeksCount,
      videoLanguage,
    });
  };

  const totalSessions = availableDays.length * weeksCount;
  const totalMinutes = totalSessions * minutesPerDay;
  const focusSplit = computeFocusSplit(minutesPerDay);

  return (
    <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-[#1D4ED8] mb-2">
            Arquitetura Cognitiva Personalizada
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0B1120] leading-[1.15]">
            Domine qualquer habilidade com método, aulas reais e horário exato.
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
            Informe o que deseja aprender e quanto tempo livre tem na semana. A aplicação desenha o currículo, seleciona vídeos do YouTube e organiza suas sessões diárias.
          </p>
        </div>
        {hasExistingPlans && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="text-sm font-medium text-slate-600 hover:text-[#0B1120] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-end"
          >
            Voltar ao plano ativo
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left: Configuration Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between gap-6"
        >
          <div className="space-y-6">
            <div>
              <label
                htmlFor="skill-input"
                className="block text-sm font-semibold text-[#0B1120] mb-2"
              >
                Qual habilidade ou assunto você quer dominar?
              </label>
              <input
                id="skill-input"
                type="text"
                required
                maxLength={140}
                value={skillName}
                onChange={(e) => setSkillName(e.target.value)}
                placeholder="Ex.: Teoria dos Jogos, Cálculo I, Arquitetura de Software, Retórica..."
                className="w-full px-4 py-3 text-base rounded-lg border border-slate-300 bg-white text-[#0B1120] placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
              />
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>Sugestões:</span>
                {STARTER_SKILLS.map((starter) => (
                  <button
                    key={starter}
                    type="button"
                    onClick={() => {
                      setSkillName(starter);
                      if (starter.startsWith('Inteligência Estratégica')) {
                        setDepth('Maestria Profunda');
                      }
                    }}
                    className="text-left text-slate-700 hover:text-[#1D4ED8] underline decoration-slate-300 hover:decoration-[#1D4ED8] underline-offset-2 transition-colors cursor-pointer"
                  >
                    {starter}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-slate-100">
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-2">
                  Seu nível atual
                </span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                  {LEVELS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setLevel(item)}
                      className={`py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        level === item
                          ? 'bg-white text-[#0B1120] shadow-xs'
                          : 'text-slate-600 hover:text-[#0B1120]'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-2">
                  Objetivo de profundidade
                </span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                  {DEPTHS.map((item) => {
                    const shortLabel =
                      item === 'Fundamentos Sólidos'
                        ? 'Fundamentos'
                        : item === 'Domínio Prático'
                          ? 'Prático'
                          : 'Maestria';
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setDepth(item)}
                        className={`py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                          depth === item
                            ? 'bg-white text-[#0B1120] shadow-xs'
                            : 'text-slate-600 hover:text-[#0B1120]'
                        }`}
                      >
                        {shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <label
                  htmlFor="minutes-range"
                  className="text-xs font-semibold text-slate-700"
                >
                  Tempo disponível por sessão
                </label>
                <span className="font-mono text-sm font-semibold text-[#1D4ED8] tabular-nums">
                  {minutesPerDay} min / dia
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {MINUTE_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMinutesPerDay(preset)}
                    className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md border transition-colors cursor-pointer tabular-nums ${
                      minutesPerDay === preset
                        ? 'border-[#1D4ED8] bg-[#1D4ED8]/5 text-[#1D4ED8]'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {preset} min
                  </button>
                ))}
                <input
                  id="minutes-range"
                  type="range"
                  min={15}
                  max={240}
                  step={5}
                  value={minutesPerDay}
                  onChange={(e) => setMinutesPerDay(Number(e.target.value))}
                  aria-label="Minutos disponíveis por dia"
                  className="flex-1 min-w-[140px] accent-[#1D4ED8] cursor-pointer"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-700">
                  Dias disponíveis na semana
                </span>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {availableDays.length} {availableDays.length === 1 ? 'dia' : 'dias'} / semana
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {ALL_WEEKDAYS.map((day) => {
                  const selected = availableDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      aria-pressed={selected}
                      className={`py-2.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#0B1120] border-[#0B1120] text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-slate-100">
              <div>
                <span className="block text-xs font-semibold text-slate-700 mb-2">
                  Duração do cronograma
                </span>
                <div className="flex items-center gap-1.5">
                  {WEEK_PRESETS.map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setWeeksCount(w)}
                      className={`flex-1 py-2 text-xs font-mono font-medium rounded-lg border transition-colors cursor-pointer tabular-nums ${
                        weeksCount === w
                          ? 'border-[#1D4ED8] bg-[#1D4ED8]/5 text-[#1D4ED8]'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {w}s
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="video-language"
                  className="block text-xs font-semibold text-slate-700 mb-2"
                >
                  Idioma dos vídeos sugeridos
                </label>
                <select
                  id="video-language"
                  value={videoLanguage}
                  onChange={(e) => setVideoLanguage(e.target.value as VideoLanguage)}
                  className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-[#0B1120] focus:outline-none focus:border-[#1D4ED8]"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-xs sm:text-sm text-red-800"
            >
              {errorMessage}
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              {isGenerating
                ? LOADING_STEPS[loadingStepIdx]
                : 'Gera plano modular, vídeos do YouTube e sessões com técnica de Feynman.'}
            </p>
            <button
              type="submit"
              disabled={isGenerating || !skillName.trim()}
              className="px-6 py-3 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-300 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <span>{isGenerating ? 'Construindo Plano...' : 'Traçar Plano e Cronograma'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>

        {/* Right: Visual Studio & Real Commitment Summary */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="relative aspect-16/9 lg:aspect-auto lg:h-60 bg-slate-100 overflow-hidden border-b border-slate-200">
            {!imageError ? (
              <img
                src="/src/assets/images/atelier_study_desk_1795965045843.jpg"
                alt="Mesa de estudo silenciosa com caderno de geometria e bússola sob luz natural"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-500 p-6 text-center">
                <BookOpen className="w-8 h-8 mb-2 text-slate-400" />
                <span className="font-serif text-base text-slate-700">Estúdio de Maestria</span>
              </div>
            )}
          </div>

          <div className="p-6 sm:p-8 flex-1 flex flex-col justify-between gap-6">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#0B1120]">
                Resumo da sua Capacidade Real
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Cada sessão é dividida cientificamente para maximizar retenção e impedir estudo passivo.
              </p>

              <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-slate-200 pt-5">
                <div>
                  <dt className="text-xs text-slate-500 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span>Total de Sessões</span>
                  </dt>
                  <dd className="mt-1 font-mono text-2xl font-semibold text-[#0B1120] tabular-nums">
                    {totalSessions}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-slate-400" />
                    <span>Carga Acumulada</span>
                  </dt>
                  <dd className="mt-1 font-mono text-2xl font-semibold text-[#0B1120] tabular-nums">
                    {formatMinutesHuman(totalMinutes)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="border-t border-slate-200 pt-5 space-y-3">
              <p className="text-xs font-semibold text-slate-700">
                Arquitetura de cada sessão de {minutesPerDay} min
              </p>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-[#F7F8FA] border border-slate-200">
                  <div className="flex items-center gap-1 text-slate-500 mb-1">
                    <PlayCircle className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    <span>Vídeo-aula</span>
                  </div>
                  <div className="font-mono font-semibold text-[#0B1120] tabular-nums">
                    {focusSplit.videoMinutes} min
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#F7F8FA] border border-slate-200">
                  <div className="text-slate-500 mb-1">Prática Ativa</div>
                  <div className="font-mono font-semibold text-[#0B1120] tabular-nums">
                    {focusSplit.practiceMinutes} min
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#F7F8FA] border border-slate-200">
                  <div className="text-slate-500 mb-1">Síntese Feynman</div>
                  <div className="font-mono font-semibold text-[#0B1120] tabular-nums">
                    {focusSplit.recallMinutes} min
                  </div>
                </div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
};
