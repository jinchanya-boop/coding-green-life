import type { GreenHabits, StudentProfile } from '../types'

// ---------------------------------------------------------------------------
// Green Pledge (คำมั่นสัญญารักษ์โลก) — student picks 3 at orientation.
// ---------------------------------------------------------------------------
export const PLEDGES: { id: string; icon: string; text: string }[] = [
  { id: 'sort', icon: '♻️', text: 'ฉันจะแยกขยะให้ถูกถังทุกครั้ง' },
  { id: 'bottle', icon: '🥤', text: 'ฉันจะพกขวดน้ำ/แก้วส่วนตัว ลดใช้พลาสติก' },
  { id: 'energy', icon: '💡', text: 'ฉันจะปิดไฟ ปิดพัดลม ปิดคอมเมื่อไม่ใช้งาน' },
  { id: 'food', icon: '🍚', text: 'ฉันจะกินอาหารให้หมด ไม่ทิ้งเศษอาหาร' },
  { id: 'ontime', icon: '⏰', text: 'ฉันจะเข้าเรียนตรงเวลาและทำภารกิจให้ครบ' },
  { id: 'persist', icon: '💪', text: 'ฉันจะไม่ยอมแพ้เมื่อเจอบั๊ก จะลองแก้ใหม่จนสำเร็จ' },
  { id: 'share', icon: '📣', text: 'ฉันจะชวนเพื่อนและครอบครัวรักษ์โลกไปด้วยกัน' },
]

// ---------------------------------------------------------------------------
// Daily real-life Green Action (ภารกิจรักษ์โลกในชีวิตจริง) — 1 per day.
// ---------------------------------------------------------------------------
export type EcoCategory = 'reduce' | 'reuse' | 'recycle' | 'energy'

export const ECO_CATEGORY_LABEL: Record<EcoCategory, { label: string; color: string }> = {
  reduce: { label: 'ลดใช้', color: '#5EEAD4' },
  reuse: { label: 'ใช้ซ้ำ', color: '#F4B942' },
  recycle: { label: 'แยกขยะ', color: '#8FD694' },
  energy: { label: 'ประหยัดพลังงาน', color: '#7DD3FC' },
}

export const ECO_ACTIONS: { id: string; icon: string; text: string; category: EcoCategory }[] = [
  { id: 'no-bag', icon: '🛍️', text: 'ปฏิเสธถุงพลาสติก / ใช้ถุงผ้า', category: 'reduce' },
  { id: 'own-bottle', icon: '🥤', text: 'ใช้ขวดน้ำหรือแก้วส่วนตัว', category: 'reduce' },
  { id: 'clean-plate', icon: '🍚', text: 'กินอาหารหมดจาน ไม่เหลือทิ้ง', category: 'reduce' },
  { id: 'reuse-paper', icon: '📄', text: 'ใช้กระดาษสองหน้า / ใช้ของซ้ำ', category: 'reuse' },
  { id: 'fix-item', icon: '🧵', text: 'ซ่อมหรือดัดแปลงของเก่าแทนการทิ้ง', category: 'reuse' },
  { id: 'sort-waste', icon: '♻️', text: 'แยกขยะถูกประเภทที่บ้าน/โรงเรียน', category: 'recycle' },
  { id: 'pick-litter', icon: '🧤', text: 'เก็บขยะที่เห็นตกอยู่ไปทิ้งให้ถูกถัง', category: 'recycle' },
  { id: 'compost', icon: '🌱', text: 'นำเศษอาหาร/ใบไม้ไปทำปุ๋ย', category: 'recycle' },
  { id: 'lights-off', icon: '💡', text: 'ปิดไฟ/พัดลม/จอคอมเมื่อไม่ใช้', category: 'energy' },
  { id: 'walk-bike', icon: '🚲', text: 'เดินหรือปั่นจักรยานแทนการใช้รถ', category: 'energy' },
]

export const ECO_ACTION_ENERGY = 8
export const CHECK_IN_ENERGY = 3
export const MIN_ECO_NOTE = 8

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
export function emptyHabits(): GreenHabits {
  return { pledgeIds: [], checkInDays: [], ecoActions: [] }
}

export function habitsOf(p: StudentProfile | null | undefined): GreenHabits {
  const h = p?.habits
  return {
    ...emptyHabits(),
    ...(h ?? {}),
    pledgeIds: h?.pledgeIds ?? [],
    checkInDays: h?.checkInDays ?? [],
    ecoActions: h?.ecoActions ?? [],
  }
}

/** Local-time YYYY-MM-DD (not UTC — a check-in at 06:30 in Thailand is "today"). */
export function todayKey(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function prevSchoolDay(d: Date): Date {
  const r = new Date(d)
  do {
    r.setDate(r.getDate() - 1)
  } while (r.getDay() === 0 || r.getDay() === 6)
  return r
}

/**
 * Consecutive school-day streak (weekends don't break it). If the student
 * hasn't checked in yet today the streak still counts up to the last school day,
 * so the number doesn't flash to 0 every morning.
 */
export function checkInStreak(days: string[], now = new Date()): number {
  if (days.length === 0) return 0
  const set = new Set(days)
  let cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  if (!set.has(todayKey(cursor))) {
    // today not checked in yet (or it's a weekend) — count from the last school day
    cursor = prevSchoolDay(cursor)
    if (!set.has(todayKey(cursor))) return 0
  }
  let streak = 0
  while (set.has(todayKey(cursor))) {
    streak++
    cursor = prevSchoolDay(cursor)
  }
  return streak
}

export function bestStreak(days: string[]): number {
  if (days.length === 0) return 0
  const sorted = [...new Set(days)].sort()
  let best = 1
  let run = 1
  for (let i = 1; i < sorted.length; i++) {
    const expectedPrev = todayKey(prevSchoolDay(parseKey(sorted[i])))
    if (sorted[i - 1] === expectedPrev) {
      run++
      best = Math.max(best, run)
    } else {
      run = 1
    }
  }
  return best
}

export function didEcoActionToday(h: GreenHabits): boolean {
  const t = todayKey()
  return h.ecoActions.some((a) => a.date === t)
}

// ---------------------------------------------------------------------------
// Discipline badges — rewards behaviour, not just scores.
// ---------------------------------------------------------------------------
export interface DisciplineBadgeDef {
  id: string
  icon: string
  name: string
  desc: string
  progress: (p: StudentProfile) => { value: number; target: number }
}

function retriedAndPassed(p: StudentProfile): number {
  // a mission where the student failed at least once and later passed
  const byMission = new Map<string, { failed: boolean; passedAfterFail: boolean }>()
  const sorted = [...p.attempts].sort((a, b) => a.completedAt.localeCompare(b.completedAt))
  for (const a of sorted) {
    const passed = a.score / a.maxScore >= 0.6
    const cur = byMission.get(a.missionId) ?? { failed: false, passedAfterFail: false }
    if (!passed) cur.failed = true
    else if (cur.failed) cur.passedAfterFail = true
    byMission.set(a.missionId, cur)
  }
  return [...byMission.values()].filter((v) => v.passedAfterFail).length
}

export const DISCIPLINE_BADGES: DisciplineBadgeDef[] = [
  {
    id: 'pledge',
    icon: '🤝',
    name: 'ให้คำมั่นสัญญา',
    desc: 'เลือกคำมั่นสัญญารักษ์โลก 3 ข้อ',
    progress: (p) => ({ value: habitsOf(p).pledgeAt ? 1 : 0, target: 1 }),
  },
  {
    id: 'ontime5',
    icon: '⏰',
    name: 'วินัยตรงเวลา',
    desc: 'เช็กอินเข้าเรียนครบ 5 วัน',
    progress: (p) => ({ value: habitsOf(p).checkInDays.length, target: 5 }),
  },
  {
    id: 'streak3',
    icon: '🔥',
    name: 'ต่อเนื่องไม่ขาด',
    desc: 'เช็กอินติดกัน 3 วันเรียน',
    progress: (p) => ({ value: bestStreak(habitsOf(p).checkInDays), target: 3 }),
  },
  {
    id: 'reflect5',
    icon: '📝',
    name: 'นักสะท้อนคิด',
    desc: 'เขียน Reflection ครบ 5 ภารกิจ',
    progress: (p) => ({ value: new Set(p.reflections.map((r) => r.missionId)).size, target: 5 }),
  },
  {
    id: 'persist',
    icon: '💪',
    name: 'ไม่ยอมแพ้',
    desc: 'ทำภารกิจที่เคยไม่ผ่านจนผ่านได้',
    progress: (p) => ({ value: retriedAndPassed(p), target: 1 }),
  },
  {
    id: 'eco5',
    icon: '🌍',
    name: 'ฮีโร่ชีวิตจริง',
    desc: 'ทำภารกิจรักษ์โลกในชีวิตจริง 5 ครั้ง',
    progress: (p) => ({ value: habitsOf(p).ecoActions.length, target: 5 }),
  },
  {
    id: 'eco-all',
    icon: '🌈',
    name: 'รักษ์โลกครบด้าน',
    desc: 'ทำภารกิจรักษ์โลกครบทั้ง 4 ด้าน',
    progress: (p) => {
      const cats = new Set(
        habitsOf(p).ecoActions.map((a) => ECO_ACTIONS.find((e) => e.id === a.actionId)?.category).filter(Boolean)
      )
      return { value: cats.size, target: 4 }
    },
  },
]

export function earnedDisciplineBadges(p: StudentProfile) {
  return DISCIPLINE_BADGES.filter((b) => {
    const { value, target } = b.progress(p)
    return value >= target
  })
}

/** 0-100 composite used on the student's own "Green Discipline" meter. */
export function disciplineScore(p: StudentProfile): number {
  const all = DISCIPLINE_BADGES.map((b) => {
    const { value, target } = b.progress(p)
    return Math.min(1, value / target)
  })
  return Math.round((all.reduce((s, v) => s + v, 0) / all.length) * 100)
}

/**
 * How healthy the student's Green City looks (0-100). Missions carry most of
 * the weight, but real-life actions and showing up consistently visibly clean
 * the city too — so discipline and eco behaviour have an in-game payoff.
 */
export function cityHealth(p: StudentProfile, totalMissions: number): number {
  const h = habitsOf(p)
  const missionsDone = Object.values(p.missions).filter((m) => m.status === 'completed').length
  const v =
    0.6 * (missionsDone / totalMissions) +
    0.25 * Math.min(h.ecoActions.length, 10) / 10 +
    0.15 * Math.min(h.checkInDays.length, 10) / 10
  return Math.round(Math.min(1, v) * 100)
}
