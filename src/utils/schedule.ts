import type { FocusSplit, SkillPlan, StudySession, Weekday } from '../types/study.ts';
import { ALL_WEEKDAYS } from '../types/study.ts';

export function computeFocusSplit(totalMinutes: number): FocusSplit {
  const safeTotal = Math.max(15, Math.round(totalMinutes));
  const videoMinutes = Math.max(5, Math.round(safeTotal * 0.4));
  const recallMinutes = Math.max(5, Math.round(safeTotal * 0.2));
  const practiceMinutes = Math.max(5, safeTotal - videoMinutes - recallMinutes);
  return { videoMinutes, practiceMinutes, recallMinutes };
}

export function formatMinutesHuman(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  if (mins < 60) {
    return `${mins} min`;
  }
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem === 0 ? `${hours}h` : `${hours}h ${rem}m`;
}

export function sanitizeExternalUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    let candidate: string | null = null;
    if (host === 'youtu.be') {
      candidate = parsed.pathname.slice(1).split('/')[0] || null;
    } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      if (parsed.pathname === '/watch') {
        candidate = parsed.searchParams.get('v');
      } else if (parsed.pathname.startsWith('/embed/') || parsed.pathname.startsWith('/shorts/')) {
        candidate = parsed.pathname.split('/')[2] || null;
      }
    }
    if (candidate && /^[A-Za-z0-9_-]{11}$/.test(candidate)) {
      return candidate;
    }
    return null;
  } catch {
    return null;
  }
}

export function buildYouTubeSearchUrl(query: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query.trim())}`;
}

export function reschedulePlanSessions(
  plan: SkillPlan,
  newDays: Weekday[],
  newMinutesPerDay: number,
  newWeeksCount?: number
): SkillPlan {
  const orderedDays = ALL_WEEKDAYS.filter((d) => newDays.includes(d));
  const effectiveDays: Weekday[] = orderedDays.length > 0 ? orderedDays : ['Seg', 'Qua', 'Sex'];
  const clampedMinutes = Math.min(360, Math.max(15, Math.round(newMinutesPerDay)));

  const completed = plan.sessions.filter((s) => s.completed);
  const pending = plan.sessions.filter((s) => !s.completed);

  // Build available slots starting from week 1 (skipping slots already used by completed sessions)
  const usedSlots = new Set(completed.map((s) => `${s.week}-${s.weekday}`));
  const targetWeeks = newWeeksCount
    ? Math.min(16, Math.max(1, newWeeksCount))
    : Math.max(plan.weeksCount, Math.ceil((completed.length + pending.length) / effectiveDays.length));

  const reassignedPending: StudySession[] = [];
  let pendingIdx = 0;
  let week = 1;

  while (pendingIdx < pending.length && week <= 24) {
    for (const day of effectiveDays) {
      if (pendingIdx >= pending.length) break;
      const slotKey = `${week}-${day}`;
      if (usedSlots.has(slotKey)) continue;
      const session = pending[pendingIdx++];
      reassignedPending.push({
        ...session,
        week,
        weekday: day,
        durationMinutes: clampedMinutes,
        focusSplit: computeFocusSplit(clampedMinutes),
      });
    }
    week++;
  }

  const allSessions = [...completed, ...reassignedPending].sort((a, b) => {
    if (a.week !== b.week) return a.week - b.week;
    return ALL_WEEKDAYS.indexOf(a.weekday) - ALL_WEEKDAYS.indexOf(b.weekday);
  });

  const maxWeek = allSessions.reduce((acc, s) => Math.max(acc, s.week), targetWeeks);

  return {
    ...plan,
    availableDays: effectiveDays,
    minutesPerDay: clampedMinutes,
    weeksCount: maxWeek,
    sessions: allSessions,
  };
}

export function computePlanMetrics(plan: SkillPlan) {
  const totalSessions = plan.sessions.length;
  const completedSessions = plan.sessions.filter((s) => s.completed).length;
  const totalMinutes = plan.sessions.reduce((sum, s) => sum + s.durationMinutes, 0);
  const completedMinutes = plan.sessions
    .filter((s) => s.completed)
    .reduce((sum, s) => sum + s.durationMinutes, 0);
  const totalVideos = plan.videos.length;
  const watchedVideos = plan.videos.filter((v) => v.watched).length;
  const completionRate = totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0;

  return {
    totalSessions,
    completedSessions,
    totalMinutes,
    completedMinutes,
    totalVideos,
    watchedVideos,
    completionRate,
  };
}
