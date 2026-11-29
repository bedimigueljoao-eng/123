/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import { CurriculumView } from './components/CurriculumView.tsx';
import { FocusSessionModal } from './components/FocusSessionModal.tsx';
import { LibraryView } from './components/LibraryView.tsx';
import { ScheduleView } from './components/ScheduleView.tsx';
import { SkillForgeView } from './components/SkillForgeView.tsx';
import { TopBar, type AppView } from './components/TopBar.tsx';
import { TutorView } from './components/TutorView.tsx';
import { VideosView } from './components/VideosView.tsx';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallBanner.tsx';
import type {
  FeynmanEvaluation,
  GeneratePlanRequest,
  SkillPlan,
  StudySession,
  Weekday,
  YouTubeVideo,
} from './types/study.ts';
import { apiUrl } from './utils/api.ts';
import { reschedulePlanSessions } from './utils/schedule.ts';

const STORAGE_PLANS_KEY = 'polimata_plans_v1';
const STORAGE_ACTIVE_ID_KEY = 'polimata_active_plan_id_v1';

function loadSavedPlans(): SkillPlan[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_PLANS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SkillPlan[]) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [plans, setPlans] = useState<SkillPlan[]>(() => loadSavedPlans());
  const [activePlanId, setActivePlanId] = useState<string | null>(() => {
    const saved = window.localStorage.getItem(STORAGE_ACTIVE_ID_KEY);
    const initialPlans = loadSavedPlans();
    if (saved && initialPlans.some((p) => p.id === saved)) {
      return saved;
    }
    return initialPlans[0]?.id ?? null;
  });

  const [activeView, setActiveView] = useState<AppView>(() =>
    loadSavedPlans().length > 0 ? 'curriculum' : 'forge'
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [tutorModuleIndex, setTutorModuleIndex] = useState<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_PLANS_KEY, JSON.stringify(plans));
    } catch {
      // Ignore quota errors gracefully
    }
  }, [plans]);

  useEffect(() => {
    try {
      if (activePlanId) {
        window.localStorage.setItem(STORAGE_ACTIVE_ID_KEY, activePlanId);
      } else {
        window.localStorage.removeItem(STORAGE_ACTIVE_ID_KEY);
      }
    } catch {
      // Ignore storage errors gracefully
    }
  }, [activePlanId]);

  const activePlan = useMemo(
    () => plans.find((p) => p.id === activePlanId) ?? null,
    [plans, activePlanId]
  );

  const activeSession = useMemo(() => {
    if (!activePlan || !activeSessionId) return null;
    return activePlan.sessions.find((s) => s.id === activeSessionId) ?? null;
  }, [activePlan, activeSessionId]);

  const updateActivePlan = (updater: (plan: SkillPlan) => SkillPlan) => {
    if (!activePlanId) return;
    setPlans((prev) => prev.map((p) => (p.id === activePlanId ? updater(p) : p)));
  };

  const handleGeneratePlan = async (payload: GeneratePlanRequest) => {
    setIsGenerating(true);
    setGenerateError(null);
    try {
      const response = await fetch(apiUrl('/api/plans/generate'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as { plan?: SkillPlan; error?: string };
      if (!response.ok || !data.plan) {
        throw new Error(data.error || 'Falha ao gerar o plano de estudo.');
      }

      const newPlan = data.plan;
      setPlans((prev) => [newPlan, ...prev]);
      setActivePlanId(newPlan.id);
      setActiveView('curriculum');
    } catch (err) {
      setGenerateError(
        err instanceof Error ? err.message : 'Erro inesperado ao conectar ao servidor.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDeepenModule = async (moduleIndex: number) => {
    if (!activePlan) return;
    const mod = activePlan.modules[moduleIndex];
    if (!mod) return;

    const response = await fetch(apiUrl('/api/plans/deepen-module'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        skillName: activePlan.skillName,
        moduleTitle: mod.title,
        moduleIndex,
        videoLanguage: activePlan.videoLanguage,
      }),
    });

    const data = (await response.json()) as {
      deepDiveQuestions?: string[];
      videos?: YouTubeVideo[];
      error?: string;
    };

    if (!response.ok) {
      throw new Error(data.error || 'Não foi possível aprofundar este módulo.');
    }

    updateActivePlan((plan) => ({
      ...plan,
      modules: plan.modules.map((m) =>
        m.index === moduleIndex
          ? {
              ...m,
              deepDiveQuestions: [
                ...(m.deepDiveQuestions ?? []),
                ...(data.deepDiveQuestions ?? []),
              ],
            }
          : m
      ),
      videos: [...plan.videos, ...(data.videos ?? [])],
    }));
  };

  const handleToggleVideoWatched = (videoId: string) => {
    updateActivePlan((plan) => ({
      ...plan,
      videos: plan.videos.map((v) => (v.id === videoId ? { ...v, watched: !v.watched } : v)),
    }));
  };

  const handleToggleSessionComplete = (sessionId: string) => {
    updateActivePlan((plan) => ({
      ...plan,
      sessions: plan.sessions.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              completed: !s.completed,
              completedAt: !s.completed ? new Date().toISOString() : undefined,
            }
          : s
      ),
    }));
  };

  const handleCompleteSession = (sessionId: string) => {
    updateActivePlan((plan) => ({
      ...plan,
      sessions: plan.sessions.map((s) =>
        s.id === sessionId
          ? { ...s, completed: true, completedAt: s.completedAt || new Date().toISOString() }
          : s
      ),
    }));
  };

  const handleUpdateSessionNotes = (sessionId: string, notes: string) => {
    updateActivePlan((plan) => ({
      ...plan,
      sessions: plan.sessions.map((s) => (s.id === sessionId ? { ...s, notes } : s)),
    }));
  };

  const handleSaveEvaluation = (sessionId: string, evaluation: FeynmanEvaluation) => {
    updateActivePlan((plan) => ({
      ...plan,
      sessions: plan.sessions.map((s) =>
        s.id === sessionId ? { ...s, feynmanEvaluation: evaluation } : s
      ),
    }));
  };

  const handleReschedule = (days: Weekday[], minutesPerDay: number) => {
    updateActivePlan((plan) => reschedulePlanSessions(plan, days, minutesPerDay));
  };

  const handleDeletePlan = (planId: string) => {
    const remaining = plans.filter((p) => p.id !== planId);
    setPlans(remaining);
    if (activePlanId === planId) {
      const nextId = remaining[0]?.id ?? null;
      setActivePlanId(nextId);
      if (!nextId) {
        setActiveView('forge');
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-[#0B1120]">
      <TopBar
        activeView={activeView}
        hasActivePlan={Boolean(activePlan)}
        onNavigate={(view) => setActiveView(view)}
      />

      <PWAInstallButton />

      <main className="flex-1">
        {activeView === 'forge' && (
          <SkillForgeView
            isGenerating={isGenerating}
            errorMessage={generateError}
            onSubmit={handleGeneratePlan}
            hasExistingPlans={plans.length > 0}
            onCancel={() => {
              if (activePlan) setActiveView('curriculum');
            }}
          />
        )}

        {activeView === 'curriculum' && activePlan && (
          <CurriculumView
            key={activePlan.id}
            plan={activePlan}
            onGoToSchedule={() => setActiveView('schedule')}
            onGoToVideos={() => setActiveView('videos')}
            onOpenTutor={(moduleIdx) => {
              setTutorModuleIndex(typeof moduleIdx === 'number' ? moduleIdx : null);
              setActiveView('tutor');
            }}
            onDeepenModule={handleDeepenModule}
          />
        )}

        {activeView === 'videos' && activePlan && (
          <VideosView key={activePlan.id} plan={activePlan} onToggleWatched={handleToggleVideoWatched} />
        )}

        {activeView === 'schedule' && activePlan && (
          <ScheduleView
            key={activePlan.id}
            plan={activePlan}
            onToggleSessionComplete={handleToggleSessionComplete}
            onOpenSession={(session: StudySession) => setActiveSessionId(session.id)}
            onReschedule={handleReschedule}
          />
        )}

        {activeView === 'tutor' && activePlan && (
          <TutorView
            key={activePlan.id}
            plan={activePlan}
            initialModuleIndex={tutorModuleIndex}
          />
        )}

        {activeView === 'library' && (
          <LibraryView
            plans={plans}
            activePlanId={activePlanId}
            onSelectPlan={(id) => {
              setActivePlanId(id);
              setTutorModuleIndex(null);
              setActiveView('curriculum');
            }}
            onDeletePlan={handleDeletePlan}
            onCreateNew={() => setActiveView('forge')}
          />
        )}
      </main>

      {activePlan && activeSession && (
        <FocusSessionModal
          plan={activePlan}
          session={activeSession}
          onClose={() => setActiveSessionId(null)}
          onUpdateNotes={handleUpdateSessionNotes}
          onSaveEvaluation={handleSaveEvaluation}
          onCompleteSession={handleCompleteSession}
          onToggleVideoWatched={handleToggleVideoWatched}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
