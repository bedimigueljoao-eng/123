import React, { useState } from 'react';
import { ArrowRight, Plus, Trash2 } from 'lucide-react';
import type { SkillPlan } from '../types/study.ts';
import { computePlanMetrics, formatMinutesHuman } from '../utils/schedule.ts';

interface LibraryViewProps {
  plans: SkillPlan[];
  activePlanId: string | null;
  onSelectPlan: (planId: string) => void;
  onDeletePlan: (planId: string) => void;
  onCreateNew: () => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  plans,
  activePlanId,
  onSelectPlan,
  onDeletePlan,
  onCreateNew,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8] mb-1.5">Biblioteca Pessoal</p>
          <h1 className="font-serif text-3xl font-semibold text-[#0B1120]">
            Minhas Habilidades
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Alterne entre os seus planos de estudo ativos ou inicie uma nova frente de conhecimento.
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="px-4 py-2.5 text-sm font-medium rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Adicionar Habilidade</span>
        </button>
      </div>

      {plans.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
          <h2 className="font-serif text-xl font-semibold text-[#0B1120]">
            Nenhuma habilidade criada ainda
          </h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Defina a primeira habilidade que deseja dominar para gerar seu currículo, vídeos e cronograma.
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] cursor-pointer"
          >
            Criar Primeiro Plano
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {plans.map((plan) => {
            const metrics = computePlanMetrics(plan);
            const isActive = plan.id === activePlanId;
            return (
              <article
                key={plan.id}
                className={`bg-white border rounded-xl p-6 flex flex-col justify-between gap-5 ${
                  isActive ? 'border-[#1D4ED8]' : 'border-slate-200'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                    <span>
                      {plan.level} · {plan.minutesPerDay} min/dia · {plan.availableDays.join(', ')}
                    </span>
                    {isActive && (
                      <span className="font-medium text-[#1D4ED8]">Plano Ativo</span>
                    )}
                  </div>

                  <h2 className="font-serif text-xl font-semibold text-[#0B1120]">
                    {plan.skillName}
                  </h2>

                  <p className="text-sm text-slate-600 line-clamp-2">{plan.thesis}</p>

                  <div className="pt-2 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-600 font-mono tabular-nums">
                      <span>
                        {metrics.completedSessions}/{metrics.totalSessions} sessões
                      </span>
                      <span>
                        {formatMinutesHuman(metrics.completedMinutes)} /{' '}
                        {formatMinutesHuman(metrics.totalMinutes)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#1D4ED8]"
                        style={{ width: `${metrics.completionRate}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                  {confirmDeleteId === plan.id ? (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-slate-600">Excluir plano?</span>
                      <button
                        type="button"
                        onClick={() => {
                          onDeletePlan(plan.id);
                          setConfirmDeleteId(null);
                        }}
                        className="font-semibold text-red-700 hover:underline cursor-pointer"
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-slate-500 hover:text-[#0B1120] cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(plan.id)}
                      className="text-xs text-slate-500 hover:text-red-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remover</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onSelectPlan(plan.id)}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B1120] hover:bg-slate-800 text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{isActive ? 'Abrir Plano' : 'Ativar Plano'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
