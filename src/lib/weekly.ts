/*
 * "ภารกิจประจำสัปดาห์": three small goals that change every Monday.
 * Everyone in the school gets the same three, so friends can talk about them.
 * Progress is counted in profile.drafts.week and reset when a new week starts.
 */
export type WeekKind = 'checkin' | 'eco' | 'claw' | 'arcade' | 'review' | 'lab' | 'mission'

export interface Quest {
  id: string
  kind: WeekKind
  need: number
  text: string
  pic: string
  /** where the button takes the student */
  to: string
}

export const QUESTS: Quest[] = [
  { id: 'checkin3', kind: 'checkin', need: 3, text: 'เช็กอินเข้าเรียน 3 วัน', pic: 'alarm_clock', to: '/world' },
  { id: 'checkin5', kind: 'checkin', need: 5, text: 'เช็กอินเข้าเรียนครบ 5 วัน', pic: 'alarm_clock', to: '/world' },
  { id: 'eco2', kind: 'eco', need: 2, text: 'ทำภารกิจรักษ์โลกจริง 2 วัน', pic: 'recycling_symbol', to: '/world' },
  { id: 'eco4', kind: 'eco', need: 4, text: 'ทำภารกิจรักษ์โลกจริง 4 วัน', pic: 'recycling_symbol', to: '/world' },
  { id: 'claw5', kind: 'claw', need: 5, text: 'ตอบคำถามในตู้คีบให้ถูก 5 ข้อ', pic: 'teddy_bear', to: '/claw' },
  { id: 'claw10', kind: 'claw', need: 10, text: 'ตอบคำถามในตู้คีบให้ถูก 10 ข้อ', pic: 'teddy_bear', to: '/claw' },
  { id: 'arcade3', kind: 'arcade', need: 3, text: 'เล่นเกมใน Green Arcade 3 รอบ', pic: 'video_game', to: '/arcade' },
  { id: 'review2', kind: 'review', need: 2, text: 'เล่นเกมเพื่อนแล้วให้ดาว 2 ผลงาน', pic: 'star_face', to: '/studio' },
  { id: 'lab1', kind: 'lab', need: 1, text: 'ผ่าน Coding Lab 1 เลเวล (เลเวลเดิมก็ได้)', pic: 'light_bulb', to: '/lab' },
  { id: 'mission1', kind: 'mission', need: 1, text: 'เล่นภารกิจหลักให้ผ่าน 1 ครั้ง (ด่านเดิมก็ได้)', pic: 'chequered_flag', to: '/world' },
]
/** tickets for each quest, and once more for finishing all three */
export const QUEST_TICKETS = 2
export const ALL_DONE_TICKETS = 2
export const WEEK_KEY = 'week'

/** Monday of this week as YYYY-MM-DD, in the student's own time. */
export function weekId(now = new Date()): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Three quests of different kinds, the same for everybody in a week. */
export function questsOf(week: string): Quest[] {
  let seed = [...week].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32)
  const pool = [...QUESTS]
  const out: Quest[] = []
  while (out.length < 3 && pool.length) {
    const q = pool.splice(Math.floor(rnd() * pool.length), 1)[0]
    if (!out.some((o) => o.kind === q.kind)) out.push(q)
  }
  return out
}

export interface WeekSave {
  id: string
  n: Partial<Record<WeekKind, number>>
}

export function readWeek(drafts: Record<string, unknown> | undefined, now = new Date()): WeekSave {
  const w = drafts?.[WEEK_KEY] as WeekSave | undefined
  return w && w.id === weekId(now) ? w : { id: weekId(now), n: {} }
}

/** One more of `kind` this week. */
export function bump(save: WeekSave, kind: WeekKind, now = new Date()): WeekSave {
  const fresh = save.id === weekId(now) ? save : { id: weekId(now), n: {} }
  return { ...fresh, n: { ...fresh.n, [kind]: (fresh.n[kind] ?? 0) + 1 } }
}

export const questKey = (week: string, q: Quest) => `week:${week}:${q.id}`
export const allDoneKey = (week: string) => `week:${week}:all`
