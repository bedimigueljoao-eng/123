import React, { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2, Pause, Play, RotateCcw, Search, Sparkles, X } from 'lucide-react';
import type { FeynmanEvaluation, SkillPlan, StudySession, YouTubeVideo } from '../types/study.ts';
import { apiUrl } from '../utils/api.ts';

interface FocusSessionModalProps {
  plan: SkillPlan;
  session: StudySession;
  onClose: () => void;
  onUpdateNotes: (sessionId: string, notes: string) => void;
  onSaveEvaluation: (sessionId: string, evaluation: FeynmanEvaluation) => void;
  onCompleteSession: (sessionId: string) => void;
  onToggleVideoWatched: (videoId: string) => void;
}

export const FocusSessionModal: React.FC<FocusSessionModalProps> = ({
  plan,
  session,
  onClose,
  onUpdateNotes,
  onSaveEvaluation,
  onCompleteSession,
  onToggleVideoWatched,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(session.durationMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [notes, setNotes] = useState(session.notes);
  const [embeddedVideoId, setEmbeddedVideoId] = useState<string | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [evalError, setEvalError] = useState<string | null>(null);

  useEffect(() => {
    setSecondsLeft(session.durationMinutes * 60);
    setIsRunning(false);
    setNotes(session.notes);
    setEmbeddedVideoId(null);
  }, [session.id, session.durationMinutes, session.notes]);

  useEffect(() => {
    if (!isRunning) return;
    const interval = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [isRunning]);

  const linkedVideos: YouTubeVideo[] = session.recommendedVideoIds
    .map((id) => plan.videos.find((v) => v.id === id))
    .filter((v): v is YouTubeVideo => Boolean(v));

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedClock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const handleNotesChange = (value: string) => {
    setNotes(value);
    onUpdateNotes(session.id, value);
  };

  const handleEvaluateSynthesis = async () => {
    if (isEvaluating) return;
    setIsEvaluating(true);
    setEvalError(null);
    try {
      const response = await fetch(apiUrl('/api/tutor/evaluate-feynman'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          skillName: plan.skillName,
          sessionTitle: session.title,
          objective: session.objective,
          feynmanChallenge: session.feynmanChallenge,
          notes,
        }),
      });
      const data = (await response.json()) as {
        evaluation?: FeynmanEvaluation;
        error?: string;
      };
      if (!response.ok || !data.evaluation) {
        throw new Error(data.error || 'Não foi possível avaliar sua síntese.');
      }
      onSaveEvaluation(session.id, data.evaluation);
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : 'Erro ao avaliar síntese.');
    } finally {
      setIsEvaluating(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Sessão de estudo: ${session.title}`}
      className="fixed inset-0 z-50 bg-[#0B1120]/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-4xl max-h-[92vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              Semana {session.week} · {session.weekday} · Módulo{' '}
              {String(session.moduleIndex + 1).padStart(2, '0')} · {session.durationMinutes} min
            </div>
            <h2 className="font-serif text-xl font-semibold text-[#0B1120] truncate">
              {session.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de sessão"
            className="p-2 rounded-lg text-slate-500 hover:text-[#0B1120] hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Timer & Focus Split Strip */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center p-5 rounded-xl bg-[#F7F8FA] border border-slate-200">
            <div className="md:col-span-5 flex items-center gap-4">
              <div className="font-mono text-3xl font-semibold text-[#0B1120] tabular-nums">
                {formattedClock}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsRunning((r) => !r)}
                  className="px-3.5 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {isRunning ? (
                    <>
                      <Pause className="w-3.5 h-3.5" />
                      <span>Pausar</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Iniciar</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsRunning(false);
                    setSecondsLeft(session.durationMinutes * 60);
                  }}
                  aria-label="Reiniciar temporizador"
                  className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-[#0B1120] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="md:col-span-7 grid grid-cols-3 gap-3 text-xs">
              <div>
                <div className="text-slate-500">1. Vídeo-aula</div>
                <div className="font-mono font-semibold text-[#0B1120] tabular-nums">
                  {session.focusSplit.videoMinutes} min
                </div>
              </div>
              <div>
                <div className="text-slate-500">2. Prática Ativa</div>
                <div className="font-mono font-semibold text-[#0B1120] tabular-nums">
                  {session.focusSplit.practiceMinutes} min
                </div>
              </div>
              <div>
                <div className="text-slate-500">3. Síntese Feynman</div>
                <div className="font-mono font-semibold text-[#0B1120] tabular-nums">
                  {session.focusSplit.recallMinutes} min
                </div>
              </div>
            </div>
          </div>

          {/* Session Objective */}
          <div className="space-y-1.5">
            <h3 className="text-xs font-semibold text-slate-500">Objetivo da Sessão</h3>
            <p className="text-sm text-[#0B1120] leading-relaxed">{session.objective}</p>
          </div>

          {/* Linked YouTube Videos */}
          {linkedVideos.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-slate-200">
              <h3 className="text-xs font-semibold text-slate-500">
                Aulas no YouTube para esta Sessão
              </h3>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl">
                {linkedVideos.map((vid) => (
                  <div key={vid.id} className="p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <div className="text-xs text-slate-500">
                          {vid.channel} · {vid.durationMinutes} min
                        </div>
                        <div className="text-sm font-semibold text-[#0B1120]">{vid.title}</div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {vid.videoId ? (
                          <button
                            type="button"
                            onClick={() =>
                              setEmbeddedVideoId((prev) =>
                                prev === vid.videoId ? null : vid.videoId
                              )
                            }
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>
                              {embeddedVideoId === vid.videoId ? 'Ocultar Vídeo' : 'Assistir Aqui'}
                            </span>
                          </button>
                        ) : (
                          <a
                            href={vid.searchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#0B1120] text-white hover:bg-slate-800 inline-flex items-center gap-1.5"
                          >
                            <Search className="w-3.5 h-3.5" />
                            <span>Buscar no YouTube</span>
                          </a>
                        )}
                        <a
                          href={vid.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
                        >
                          <span>Abrir</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onToggleVideoWatched(vid.id)}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                            vid.watched
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {vid.watched ? 'Assistido' : 'Marcar Assistido'}
                        </button>
                      </div>
                    </div>

                    {embeddedVideoId && embeddedVideoId === vid.videoId && (
                      <div className="aspect-video w-full rounded-lg overflow-hidden bg-black">
                        <iframe
                          src={`https://www.youtube-nocookie.com/embed/${vid.videoId}?rel=0`}
                          title={vid.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="w-full h-full border-0"
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Active Recall, Feynman Challenge & Daily Protocol */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
            <div className="p-4 rounded-xl bg-[#F7F8FA] border border-slate-200 space-y-1.5">
              <div className="text-xs font-semibold text-[#1D4ED8]">Recordação Ativa</div>
              <p className="text-sm text-[#0B1120] leading-relaxed">{session.activeRecallPrompt}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#F7F8FA] border border-slate-200 space-y-1.5">
              <div className="text-xs font-semibold text-[#1D4ED8]">Desafio de Feynman</div>
              <p className="text-sm text-[#0B1120] leading-relaxed">{session.feynmanChallenge}</p>
            </div>
            {session.mentalDrill && (
              <div className="md:col-span-2 p-4 rounded-xl bg-[#F7F8FA] border border-slate-200 space-y-1.5">
                <div className="text-xs font-semibold text-[#0B1120]">
                  Protocolo Prático de 24h (Aplicação no Mundo Real)
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{session.mentalDrill}</p>
              </div>
            )}
          </div>

          {/* Personal Synthesis Notes & AI Feynman Evaluation */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label htmlFor="feynman-notes" className="block text-xs font-semibold text-slate-700">
                Suas notas e síntese com suas próprias palavras (salvas automaticamente)
              </label>
              <button
                type="button"
                disabled={isEvaluating || notes.trim().length < 15}
                onClick={handleEvaluateSynthesis}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-xs font-semibold text-[#0B1120] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
              >
                {isEvaluating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Avaliando Síntese...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    <span>Avaliar Síntese com Tutor</span>
                  </>
                )}
              </button>
            </div>
            <textarea
              id="feynman-notes"
              rows={4}
              value={notes}
              onChange={(e) => handleNotesChange(e.target.value)}
              placeholder="Explique aqui o que acabou de aprender de forma clara e simples (mín. 15 caracteres para avaliação do tutor)..."
              className="w-full px-4 py-3 text-sm rounded-lg border border-slate-300 bg-white text-[#0B1120] placeholder:text-slate-400 focus:outline-none focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
            />
            {evalError && <p className="text-xs text-red-700">{evalError}</p>}

            {session.feynmanEvaluation && (
              <div className="p-4 rounded-xl border border-slate-200 bg-[#F7F8FA] space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#0B1120]">
                    Parecer da Banca Avaliadora
                  </span>
                  <span
                    className={`font-semibold ${
                      session.feynmanEvaluation.masteryStatus === 'Sólido'
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {session.feynmanEvaluation.masteryStatus}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed">
                  <div>
                    <div className="font-semibold text-slate-500 mb-1">O que está sólido</div>
                    <p className="text-slate-800">{session.feynmanEvaluation.strengths}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-500 mb-1">Lacuna a corrigir</div>
                    <p className="text-slate-800">{session.feynmanEvaluation.blindSpot}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-[#1D4ED8] mb-1">
                      Pergunta de aprofundamento
                    </div>
                    <p className="text-[#0B1120] font-medium">
                      {session.feynmanEvaluation.followUpQuestion}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer Action */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-[#0B1120] cursor-pointer"
            >
              Fechar
            </button>
            <button
              type="button"
              onClick={() => {
                onCompleteSession(session.id);
                onClose();
              }}
              className="px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {session.completed ? 'Sessão já Concluída (Salvar e Fechar)' : 'Concluir Sessão'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
