export type Weekday = 'Seg' | 'Ter' | 'Qua' | 'Qui' | 'Sex' | 'Sáb' | 'Dom';

export const ALL_WEEKDAYS: Weekday[] = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

export type SkillLevel = 'Iniciante' | 'Intermediário' | 'Avançado';

export type StudyDepth = 'Fundamentos Sólidos' | 'Domínio Prático' | 'Maestria Profunda';

export type VideoLanguage = 'Português e Inglês' | 'Apenas Português' | 'Apenas Inglês';

export interface YouTubeVideo {
  id: string;
  title: string;
  channel: string;
  durationMinutes: number;
  url: string;
  searchUrl: string;
  videoId: string | null;
  moduleIndex: number;
  whyWatch: string;
  keyTakeaways: string[];
  watched: boolean;
}

export interface FocusSplit {
  videoMinutes: number;
  practiceMinutes: number;
  recallMinutes: number;
}

export interface FeynmanEvaluation {
  strengths: string;
  blindSpot: string;
  followUpQuestion: string;
  masteryStatus: 'Sólido' | 'Precisa Refinar';
  evaluatedAt: string;
}

export interface StudySession {
  id: string;
  week: number;
  weekday: Weekday;
  moduleIndex: number;
  title: string;
  durationMinutes: number;
  focusSplit: FocusSplit;
  objective: string;
  activeRecallPrompt: string;
  feynmanChallenge: string;
  mentalDrill?: string;
  recommendedVideoIds: string[];
  completed: boolean;
  completedAt?: string;
  notes: string;
  feynmanEvaluation?: FeynmanEvaluation;
}

export interface StudyModule {
  index: number;
  title: string;
  subtitle: string;
  estimatedHours: number;
  coreMentalModels: string[];
  keyConcepts: string[];
  practicalMilestone: string;
  deepDiveQuestions?: string[];
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface SkillPlan {
  id: string;
  skillName: string;
  createdAt: string;
  level: SkillLevel;
  depth: StudyDepth;
  minutesPerDay: number;
  availableDays: Weekday[];
  weeksCount: number;
  videoLanguage: VideoLanguage;
  thesis: string;
  cognitivePrinciples: string[];
  firstPrinciples?: string[];
  commonTraps?: string[];
  capstoneProject?: string;
  modules: StudyModule[];
  videos: YouTubeVideo[];
  sessions: StudySession[];
  groundingSources: GroundingSource[];
}

export type TutorMode = 'socratic' | 'defense' | 'scenario' | 'strategic';

export interface TutorMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  mode: TutorMode;
  moduleTitle?: string;
}

export interface GeneratePlanRequest {
  skillName: string;
  level: SkillLevel;
  depth: StudyDepth;
  minutesPerDay: number;
  availableDays: Weekday[];
  weeksCount: number;
  videoLanguage: VideoLanguage;
}
