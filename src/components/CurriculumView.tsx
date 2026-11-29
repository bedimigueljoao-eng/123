import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Loader2, MessageSquare, Sparkles } from 'lucide-react';
import type { SkillPlan } from '../types/study.ts';
import { computePlanMetrics, formatMinutesHuman } from '../utils/schedule.ts';

interface CurriculumViewProps {
  plan: SkillPlan;
  onGoToSchedule: () => void;
  onGoToVideos: () => void;
  onOpenTutor: (moduleIndex?: number) => void;
  onDeepenModule: (moduleIndex: number) => Promise<void>;
}

export const CurriculumView: React.FC<CurriculumViewProps> = ({
  plan,
  onGoToSchedule,
  onGoToVideos,
  onOpenTutor,
  onDeepenModule,
}) => {
  const [deepeningIdx, setDeepeningIdx] = useState<number | null>(null);
  const [deepenError, setDeepenError] = useState<string | null>(null);
  const metrics = computePlanMetrics(plan);

  const handleDeepen = async (moduleIndex: number) => {
    setDeepeningIdx(moduleIndex);
    setDeepenError(null);
    try {
      await onDeepenModule(moduleIndex);
    } catch (err) {
      setDeepenError(err instanceof Error ? err.message : 'Erro ao aprofundar módulo.');
    } finally {
      setDeepeningIdx(null);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-10">
      {/* Header & Thesis */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-slate-200">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-3">
            <span>{plan.level}</span>
            <span aria-hidden="true">·</span>
            <span>{plan.depth}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{plan.minutesPerDay} min/dia</span>
            <span aria-hidden="true">·</span>
            <span>{plan.availableDays.join(', ')}</span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0B1120]">
            {plan.skillName}
          </h1>
          <p className="mt-3 text-base text-slate-600 leading-relaxed max-w-2xl">
            {plan.thesis}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onOpenTutor()}
            className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 bg-white text-[#0B1120] hover:bg-slate-50 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 text-[#1D4ED8]" />
            <span>Tutor Socrático</span>
          </button>
          <button
            type="button"
            onClick={onGoToVideos}
            className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 bg-white text-[#0B1120] hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer"
          >
            Ver Vídeos ({plan.videos.length})
          </button>
          <button
            type="button"
            onClick={onGoToSchedule}
            className="px-4 py-2.5 text-sm font-medium rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <span>Abrir Cronograma</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* 4-Column Real Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Progresso Geral</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#0B1120] tabular-nums">
            {metrics.completionRate}%
          </div>
          <div className="mt-2 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1D4ED8] transition-all duration-300"
              style={{ width: `${metrics.completionRate}%` }}
            />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Sessões Concluídas</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#0B1120] tabular-nums">
            {metrics.completedSessions} / {metrics.totalSessions}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {plan.weeksCount} semanas planejadas
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Tempo Dedicado</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#0B1120] tabular-nums">
            {formatMinutesHuman(metrics.completedMinutes)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            de {formatMinutesHuman(metrics.totalMinutes)} totais
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="text-xs text-slate-500">Aulas no YouTube</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#0B1120] tabular-nums">
            {metrics.watchedVideos} / {metrics.totalVideos}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            curadas por pesquisa
          </div>
        </div>
      </section>

      {/* Cognitive Principles */}
      {plan.cognitivePrinciples.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-serif text-xl font-semibold text-[#0B1120]">
            Princípios para Acelerar sua Inteligência neste Tema
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plan.cognitivePrinciples.map((principle, idx) => (
              <div
                key={idx}
                className="bg-white border border-slate-200 rounded-xl p-5 space-y-2"
              >
                <div className="font-mono text-xs font-semibold text-[#1D4ED8] tabular-nums">
                  0{idx + 1}.
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{principle}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* First Principles, Cognitive Traps & Capstone */}
      {((plan.firstPrinciples && plan.firstPrinciples.length > 0) ||
        (plan.commonTraps && plan.commonTraps.length > 0) ||
        plan.capstoneProject) && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {plan.firstPrinciples && plan.firstPrinciples.length > 0 && (
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h2 className="font-serif text-lg font-semibold text-[#0B1120]">
                Primeiros Princípios Irredutíveis
              </h2>
              <ol className="space-y-2.5 text-sm text-slate-700">
                {plan.firstPrinciples.map((fp, idx) => (
                  <li key={idx} className="leading-relaxed">
                    <span className="font-mono text-xs font-semibold text-[#1D4ED8] mr-2 tabular-nums">
                      0{idx + 1}.
                    </span>
                    {fp}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {plan.commonTraps && plan.commonTraps.length > 0 && (
            <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
              <h2 className="font-serif text-lg font-semibold text-[#0B1120]">
                Armadilhas Cognitivas a Evitar
              </h2>
              <ul className="space-y-2.5 text-sm text-slate-700">
                {plan.commonTraps.map((trap, idx) => (
                  <li key={idx} className="leading-relaxed">
                    <span className="font-mono text-xs font-semibold text-amber-700 mr-2 tabular-nums">
                      0{idx + 1}.
                    </span>
                    {trap}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {plan.capstoneProject && (
            <div className="lg:col-span-3 bg-[#0B1120] text-white rounded-xl p-6 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <div className="text-xs font-medium text-blue-300">Prova Final de Maestria</div>
                <h2 className="font-serif text-lg font-semibold text-white">
                  Projeto-Mestre
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {plan.capstoneProject}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onOpenTutor()}
                className="w-full py-2 px-3 rounded-lg bg-white text-[#0B1120] hover:bg-slate-100 text-xs font-semibold transition-colors cursor-pointer"
              >
                Debater Projeto no Tutor
              </button>
            </div>
          )}
        </section>
      )}

      {/* Curriculum Modules */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="font-serif text-2xl font-semibold text-[#0B1120]">
            Arquitetura de Módulos
          </h2>
          {deepenError && (
            <span className="text-xs text-red-700">{deepenError}</span>
          )}
        </div>

        <div className="space-y-4">
          {plan.modules.map((mod) => {
            const modSessions = plan.sessions.filter((s) => s.moduleIndex === mod.index);
            const modCompleted = modSessions.filter((s) => s.completed).length;
            const modVideos = plan.videos.filter((v) => v.moduleIndex === mod.index);
            const isModuleDone = modSessions.length > 0 && modCompleted === modSessions.length;
            const isDeepening = deepeningIdx === mod.index;

            return (
              <article
                key={mod.index}
                className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 space-y-5"
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#1D4ED8] tabular-nums">
                        Módulo {String(mod.index + 1).padStart(2, '0')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{mod.estimatedHours}h estimadas</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {modCompleted}/{modSessions.length} sessões
                      </span>
                      {isModuleDone && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Concluído</span>
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="font-serif text-xl font-semibold text-[#0B1120]">
                      {mod.title}
                    </h3>
                    <p className="text-sm text-slate-600">{mod.subtitle}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenTutor(mod.index)}
                      className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[#0B1120] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      <span>Treinar no Tutor</span>
                    </button>

                    <button
                      type="button"
                      disabled={isDeepening}
                      onClick={() => handleDeepen(mod.index)}
                      className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-[#F7F8FA] hover:bg-slate-100 text-[#0B1120] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
                    >
                      {isDeepening ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Buscando Desafios...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" />
                          <span>Aprofundar Módulo</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100 text-sm">
                  <div>
                    <div className="text-xs font-semibold text-slate-500 mb-2">
                      Modelos Mentais Centrais
                    </div>
                    <ul className="space-y-1.5 text-slate-700">
                      {mod.coreMentalModels.map((mm, i) => (
                        <li key={i} className="leading-snug">
                          {mm}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-500 mb-2">
                      Conceitos-Chave ({modVideos.length} vídeos ligados)
                    </div>
                    <p className="text-slate-700 leading-relaxed">
                      {mod.keyConcepts.join(' · ')}
                    </p>
                  </div>

                  <div>
                    <div className="text-xs font-semibold text-slate-500 mb-2">
                      Marco Prático de Domínio
                    </div>
                    <p className="text-slate-700 leading-relaxed">
                      {mod.practicalMilestone}
                    </p>
                  </div>
                </div>

                {mod.deepDiveQuestions && mod.deepDiveQuestions.length > 0 && (
                  <div className="pt-4 border-t border-slate-200 space-y-2">
                    <div className="text-xs font-semibold text-[#1D4ED8]">
                      Perguntas de Aprofundamento Crítico
                    </div>
                    <ol className="list-decimal list-inside space-y-1.5 text-sm text-slate-700">
                      {mod.deepDiveQuestions.map((q, qi) => (
                        <li key={qi} className="leading-relaxed">
                          {q}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
