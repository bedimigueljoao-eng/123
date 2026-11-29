import React, { useMemo, useState } from 'react';
import { CalendarClock, Check, CheckCircle2, Play, RotateCcw } from 'lucide-react';
import type { SkillPlan, StudySession, Weekday } from '../types/study.ts';
import { ALL_WEEKDAYS } from '../types/study.ts';
import { formatMinutesHuman } from '../utils/schedule.ts';

interface ScheduleViewProps {
  plan: SkillPlan;
  onToggleSessionComplete: (sessionId: string) => void;
  onOpenSession: (session: StudySession) => void;
  onReschedule: (days: Weekday[], minutesPerDay: number) => void;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({
  plan,
  onToggleSessionComplete,
  onOpenSession,
  onReschedule,
}) => {
  const [selectedWeek, setSelectedWeek] = useState<number>(1);
  const [draftDays, setDraftDays] = useState<Weekday[]>(plan.availableDays);
  const [draftMinutes, setDraftMinutes] = useState<number>(plan.minutesPerDay);
  const [rescheduledNotice, setRescheduledNotice] = useState(false);

  const weeksList = useMemo(() => {
    const maxWeek = Math.max(
      plan.weeksCount,
      plan.sessions.reduce((acc, s) => Math.max(acc, s.week), 1)
    );
    return Array.from({ length: maxWeek }, (_, i) => i + 1);
  }, [plan.sessions, plan.weeksCount]);

  const activeWeek = Math.min(selectedWeek, weeksList.length);

  const sessionsInWeek = useMemo(() => {
    return plan.sessions.filter((s) => s.week === activeWeek);
  }, [plan.sessions, activeWeek]);

  const weekCompletedCount = sessionsInWeek.filter((s) => s.completed).length;

  const toggleDraftDay = (day: Weekday) => {
    setDraftDays((prev) => {
      if (prev.includes(day)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== day);
      }
      return ALL_WEEKDAYS.filter((d) => prev.includes(d) || d === day);
    });
  };

  const hasChanges =
    draftMinutes !== plan.minutesPerDay ||
    draftDays.join(',') !== plan.availableDays.join(',');

  const handleApplySchedule = () => {
    onReschedule(draftDays, draftMinutes);
    setRescheduledNotice(true);
    window.setTimeout(() => setRescheduledNotice(false), 3000);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-8">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8] mb-1.5">
            Cronograma Adaptado ao seu Tempo
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#0B1120]">
            Agenda de Estudo — {plan.skillName}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Ajuste seus dias livres ou minutos diários a qualquer momento para reorganizar as sessões pendentes automaticamente.
          </p>
        </div>

        <div className="font-mono text-xs text-slate-600 tabular-nums shrink-0">
          Semana {activeWeek}: {weekCompletedCount} de {sessionsInWeek.length} sessões concluídas
        </div>
      </div>

      {/* Availability Re-organizer Toolbar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex flex-wrap items-center gap-5">
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              Dias disponíveis
            </span>
            <div className="flex items-center gap-1">
              {ALL_WEEKDAYS.map((day) => {
                const active = draftDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDraftDay(day)}
                    aria-pressed={active}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      active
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

          <div>
            <label
              htmlFor="schedule-minutes"
              className="block text-xs font-semibold text-slate-700 mb-2"
            >
              Minutos por sessão
            </label>
            <div className="flex items-center gap-2">
              <input
                id="schedule-minutes"
                type="number"
                min={15}
                max={360}
                step={5}
                value={draftMinutes}
                onChange={(e) =>
                  setDraftMinutes(Math.min(360, Math.max(15, Number(e.target.value) || 15)))
                }
                className="w-20 px-3 py-1.5 text-xs font-mono font-semibold rounded-md border border-slate-200 bg-white text-[#0B1120] tabular-nums"
              />
              <span className="text-xs text-slate-500">min / dia</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {rescheduledNotice && (
            <span className="text-xs font-medium text-emerald-700">
              Cronograma atualizado
            </span>
          )}
          <button
            type="button"
            disabled={!hasChanges}
            onClick={handleApplySchedule}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-200 disabled:text-slate-500 text-white inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reorganizar Cronograma</span>
          </button>
        </div>
      </section>

      {/* Week Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {weeksList.map((weekNum) => {
          const wSessions = plan.sessions.filter((s) => s.week === weekNum);
          const wDone = wSessions.filter((s) => s.completed).length;
          const isCurrent = weekNum === activeWeek;
          return (
            <button
              key={weekNum}
              type="button"
              onClick={() => setSelectedWeek(weekNum)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                isCurrent
                  ? 'bg-[#0B1120] border-[#0B1120] text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
              }`}
            >
              Semana {weekNum} ({wDone}/{wSessions.length})
            </button>
          );
        })}
      </div>

      {/* 7-Day Schedule Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-3">
        {ALL_WEEKDAYS.map((day) => {
          const daySessions = sessionsInWeek.filter((s) => s.weekday === day);
          const isAvailableDay = plan.availableDays.includes(day) || daySessions.length > 0;

          return (
            <div
              key={day}
              className={`rounded-xl border p-4 flex flex-col justify-between min-h-[240px] ${
                isAvailableDay
                  ? 'bg-white border-slate-200'
                  : 'bg-slate-50/70 border-slate-200/70'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-semibold text-[#0B1120]">{day}</span>
                  {daySessions.length > 0 ? (
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {formatMinutesHuman(
                        daySessions.reduce((sum, s) => sum + s.durationMinutes, 0)
                      )}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">Livre</span>
                  )}
                </div>

                {daySessions.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    {isAvailableDay ? 'Sem sessão alocada' : 'Descanso e consolidação'}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {daySessions.map((session) => {
                      const mod = plan.modules[session.moduleIndex];
                      return (
                        <div key={session.id} className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-mono text-[11px] font-medium text-[#1D4ED8] tabular-nums">
                              Módulo {String(session.moduleIndex + 1).padStart(2, '0')}
                            </span>
                            <button
                              type="button"
                              onClick={() => onToggleSessionComplete(session.id)}
                              aria-label={
                                session.completed
                                  ? 'Marcar sessão como pendente'
                                  : 'Marcar sessão como concluída'
                              }
                              className={`p-1 rounded transition-colors cursor-pointer ${
                                session.completed
                                  ? 'text-emerald-700 hover:bg-emerald-50'
                                  : 'text-slate-400 hover:text-[#0B1120] hover:bg-slate-100'
                              }`}
                            >
                              {session.completed ? (
                                <CheckCircle2 className="w-4 h-4" />
                              ) : (
                                <Check className="w-4 h-4" />
                              )}
                            </button>
                          </div>

                          <h3
                            className={`text-sm font-semibold leading-snug ${
                              session.completed ? 'text-slate-500 line-through' : 'text-[#0B1120]'
                            }`}
                          >
                            {session.title}
                          </h3>

                          {mod && (
                            <p className="text-xs text-slate-500 line-clamp-2">{mod.title}</p>
                          )}

                          <div className="text-[11px] font-mono text-slate-500 tabular-nums pt-1">
                            {session.focusSplit.videoMinutes}m vídeo ·{' '}
                            {session.focusSplit.practiceMinutes}m prática ·{' '}
                            {session.focusSplit.recallMinutes}m síntese
                          </div>

                          <button
                            type="button"
                            onClick={() => onOpenSession(session)}
                            className={`w-full mt-2 py-2 px-3 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                              session.completed
                                ? 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                                : 'bg-[#0B1120] text-white hover:bg-slate-800'
                            }`}
                          >
                            {session.completed ? (
                              <>
                                <CalendarClock className="w-3.5 h-3.5" />
                                <span>Revisar Sessão</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5" />
                                <span>Iniciar Sessão</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
