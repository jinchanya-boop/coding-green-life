export type AvatarId = 'fern' | 'coral' | 'moss' | 'ember'

export interface Badge {
  id: string
  name: string
  icon: string
  earnedAt: string
}

export interface MissionAttempt {
  missionId: string
  attemptNumber: number
  score: number
  maxScore: number
  correctCount: number
  wrongCount: number
  errorTypes: string[]
  timeSeconds: number
  completedAt: string
}

export interface Reflection {
  missionId: string
  learned: string
  problem: string
  solution: string
  mistake: string
  improve: string
  realLifeUse: string
  createdAt: string
}

export interface MissionState {
  status: 'locked' | 'unlocked' | 'in_progress' | 'completed'
  bestScore: number
  attempts: number
  lastAttemptAt?: string
}

export interface LabLevelState {
  status: 'locked' | 'unlocked' | 'completed'
  bestScore: number
  attempts: number
}

export type AssessmentSkill = 'computationalThinking' | 'algorithm' | 'coding' | 'problemSolving'

export interface AssessmentResult {
  type: 'pre' | 'post'
  totalScore: number
  maxScore: number
  scoreBySkill: Record<AssessmentSkill, { correct: number; total: number }>
  takenAt: string
}

// ---------------------------------------------------------------------------
// Green Habits: evidence for objective 2.2 / target 3.1.2 (discipline +
// environmental responsibility). Everything is self-paced and student-owned.
// ---------------------------------------------------------------------------
export interface EcoActionLog {
  id: string
  actionId: string
  note: string
  date: string // YYYY-MM-DD (local)
  createdAt: string
}

export interface GreenHabits {
  tutorialDone?: boolean
  pledgeIds: string[]
  pledgeAt?: string
  checkInDays: string[] // YYYY-MM-DD (local), unique
  ecoActions: EcoActionLog[]
}

export interface StudentProfile {
  id: string
  studentCode: string
  name: string
  className: string
  avatar: AvatarId
  xp: number
  level: number
  greenEnergy: number
  badges: Badge[]
  missions: Record<string, MissionState>
  codingLab: Record<string, LabLevelState>
  attempts: MissionAttempt[]
  reflections: Reflection[]
  preTest?: AssessmentResult
  postTest?: AssessmentResult
  habits?: GreenHabits
  /** ภาคเรียน/ปีการศึกษา this progress belongs to, e.g. '2/2569' */
  term?: string
  /** เลขประจำตัวนักเรียน used to log in (teacher-assigned accounts) */
  studentNo?: string
  /** Last local change — used to decide whether this device or the server is newer */
  updatedAt?: string
  /** In-progress work that should follow the student across devices (e.g. Mission 7) */
  drafts?: Record<string, unknown>
  arcade?: ArcadeState
  createdAt: string
}

export interface ArcadeState {
  tickets: number
  best: Record<string, number>
  plays: number
  /** reward keys already paid out, so tickets are granted once per event */
  rewarded: string[]
}

export type GreenHeroLevel =
  | 'GREEN ROOKIE'
  | 'GREEN EXPLORER'
  | 'GREEN CODER'
  | 'GREEN DEBUGGER'
  | 'GREEN CREATOR'
  | 'GREEN HERO'

export interface MissionDef {
  id: string
  order: number
  code: string
  title: string
  role: string
  gpas: string
  threeR: string
  learningGoal: string
  storyIntro: string
  maxScore: number
  unlockRequires?: string
  /** 3 short "what you need to know" bullets shown before/while playing */
  keyConcepts?: string[]
  /** One line linking the coding concept to a real environmental behaviour */
  ecoLink?: string
  /** Coding Lab levels to recommend when the student is stuck on this mission */
  practiceLabs?: string[]
  icon?: string
}
