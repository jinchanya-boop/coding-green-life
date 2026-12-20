/** ราชาบั๊ก — quick, randomised find-the-bug questions built from the three bugs of Mission 4. */

export type BugId = 'zero' | 'edge' | 'loop'
export type CardId = BugId | 'king'

export interface BossQuestion {
  family: BugId
  key: string // template + context, to avoid asking the same thing twice in a row
  goal: string
  symptom: string
  lines: { text: string; indent: number }[]
  bugLine: number
  fixed: string
  why: string
}

export const BOSS_HP = 6
export const CITY_LIGHTS = 5
export const SECONDS_PER_QUESTION = 45

export const BUG_CARDS: Record<CardId, { name: string; pic: string; color: string; trait: string; cure: string; where: string }> = {
  zero: { name: 'เจ้าบวกศูนย์', pic: 'bug', color: '#22c55e', trait: 'ทำเป็นขยันบวก แต่ค่าไม่เคยเปลี่ยน', cure: 'ตัวนับต้องบวกเพิ่มจริง เช่น score = score + 1', where: 'ตู้รับขยะรีไซเคิล' },
  edge: { name: 'เจ้าเกือบถึง', pic: 'beetle', color: '#38bdf8', trait: 'ซ่อนตรงค่าขอบพอดี ค่าอื่นทำงานถูกหมด', cure: '“ตั้งแต่” ใช้ >= ส่วน “ไม่เกิน” ใช้ <=', where: 'เรือนกระจก' },
  loop: { name: 'เจ้าวนลูป', pic: 'snail', color: '#f59e0b', trait: 'พาโปรแกรมเดินเป็นวงกลมไม่รู้จบ', cure: 'ในลูปต้องมีบรรทัดที่พาไปหาจุดหยุด เช่น i = i + 1', where: 'ห้องเรียน' },
  king: { name: 'ราชาบั๊ก', pic: 'alien_monster', color: '#c084fc', trait: 'หัวหน้าแก๊ง ใช้กลโกงของลูกน้องได้ทุกแบบ', cure: 'ใจเย็น อ่านเป้าหมาย แล้วไล่ดูโค้ดทีละบรรทัด', where: 'ปราบบอสท้ายภารกิจ' },
}

type Rng = () => number
const pickOne = <T,>(rng: Rng, a: readonly T[]): T => a[Math.floor(rng() * a.length)]
const between = (rng: Rng, a: number, b: number) => a + Math.floor(rng() * (b - a + 1))
const L = (text: string, indent = 0) => ({ text, indent })

const ZERO = [
  { key: 'tree', item: 'ต้นไม้', list: 'ต้นที่ปลูกวันนี้', v: 'trees', unit: 'ต้น', cond: null },
  { key: 'bag', item: 'นักเรียน', list: 'ห้อง ม.2', v: 'count', unit: 'คน', cond: 'พกถุงผ้า' },
  { key: 'duty', item: 'นักเรียน', list: 'เวรวันนี้', v: 'done', unit: 'คน', cond: 'ทำเวรเสร็จ' },
  { key: 'can', item: 'กระป๋อง', list: 'ถังเหลือง', v: 'cans', unit: 'ใบ', cond: null },
] as const
const EDGE_UP = [
  { key: 'dust', goal: (n: number) => `ฝุ่น PM2.5 ตั้งแต่ ${n} ขึ้นไป ให้เตือนสวมหน้ากาก`, v: 'pm', out: 'สวมหน้ากาก', lo: 35, hi: 50 },
  { key: 'bin', goal: (n: number) => `ขยะในถังตั้งแต่ ${n} กก. ขึ้นไป ให้เรียกรถขยะ`, v: 'weight', out: 'เรียกรถขยะ', lo: 10, hi: 30 },
  { key: 'badge', goal: (n: number) => `แยกขยะตั้งแต่ ${n} ชิ้นขึ้นไป ได้เหรียญ`, v: 'items', out: 'ได้เหรียญ', lo: 5, hi: 20 },
] as const
const EDGE_DOWN = [
  { key: 'late', goal: () => 'มาถึงโรงเรียนไม่เกิน 8 นาฬิกา ถือว่าตรงเวลา', v: 'hour', yes: 'ตรงเวลา', no: 'สาย', lo: 8, hi: 8 },
  { key: 'water', goal: (n: number) => `ใช้น้ำไม่เกิน ${n} ลิตร ถือว่าประหยัด`, v: 'water', yes: 'ประหยัด', no: 'ใช้น้ำเกิน', lo: 40, hi: 80 },
] as const
const LOOPS = [
  { key: 'plant', act: 'รดน้ำต้นไม้ต้นที่ i', all: (n: number) => `รดน้ำต้นไม้ต้นที่ 1 ถึง ${n}`, unit: 'ต้น' },
  { key: 'light', act: 'ปิดไฟห้องที่ i', all: (n: number) => `ปิดไฟห้องที่ 1 ถึง ${n} หลังเลิกเรียน`, unit: 'ห้อง' },
  { key: 'bins', act: 'ตรวจถังขยะใบที่ i', all: (n: number) => `ตรวจถังขยะใบที่ 1 ถึง ${n}`, unit: 'ใบ' },
] as const

function makeOne(family: BugId, rng: Rng): BossQuestion {
  if (family === 'zero') {
    const c = pickOne(rng, ZERO)
    const bad = `${c.v} = ${c.v} + 0`
    const lines = c.cond
      ? [L(`SET ${c.v} = 0`), L(`FOR ${c.item} IN ${c.list}`), L(`IF ${c.cond} THEN`, 1), L(bad, 2), L('END IF', 1), L('END FOR'), L(`OUTPUT ${c.v}`)]
      : [L(`SET ${c.v} = 0`), L(`FOR ${c.item} IN ${c.list}`), L(bad, 1), L('END FOR'), L(`OUTPUT ${c.v}`)]
    return {
      family,
      key: `zero-${c.key}`,
      goal: `นับจำนวน${c.item}${c.cond ? `ที่${c.cond}` : ''}`,
      symptom: `ผลออกมาเป็น 0 ${c.unit}ทุกครั้ง`,
      lines,
      bugLine: c.cond ? 3 : 2,
      fixed: `${c.v} = ${c.v} + 1`,
      why: 'บวก 0 แล้วค่าไม่เปลี่ยน ต้องบวกทีละ 1',
    }
  }
  if (family === 'edge') {
    const shape = between(rng, 0, 2)
    if (shape === 0) {
      const c = pickOne(rng, EDGE_UP)
      const n = between(rng, c.lo, c.hi)
      return { family, key: `edge-${c.key}`, goal: c.goal(n), symptom: `พอค่าเป็น ${n} พอดี กลับไม่มีอะไรเกิดขึ้น`, lines: [L(`INPUT ${c.v}`), L(`IF ${c.v} > ${n} THEN`), L(`OUTPUT "${c.out}"`, 1), L('END IF')], bugLine: 1, fixed: `IF ${c.v} >= ${n} THEN`, why: `“ตั้งแต่ ${n}” ต้องรวม ${n} ด้วย จึงใช้ >=` }
    }
    if (shape === 1) {
      const c = pickOne(rng, EDGE_DOWN)
      const n = between(rng, c.lo, c.hi)
      return { family, key: `edge-${c.key}`, goal: c.goal(n), symptom: `พอค่าเป็น ${n} พอดี กลับขึ้นว่า “${c.no}”`, lines: [L(`SET result = "${c.no}"`), L(`INPUT ${c.v}`), L(`IF ${c.v} < ${n} THEN`), L(`result = "${c.yes}"`, 1), L('END IF'), L('OUTPUT result')], bugLine: 2, fixed: `IF ${c.v} <= ${n} THEN`, why: `“ไม่เกิน ${n}” ต้องรวม ${n} ด้วย จึงใช้ <=` }
    }
    const c = pickOne(rng, LOOPS)
    const n = between(rng, 4, 9)
    return { family, key: `edge-loop-${c.key}`, goal: c.all(n), symptom: `ขาดไป 1 ${c.unit} ทำถึงแค่ ${c.unit}ที่ ${n - 1}`, lines: [L('SET i = 1'), L(`WHILE i < ${n}`), L(c.act, 1), L('i = i + 1', 1), L('END WHILE')], bugLine: 1, fixed: `WHILE i <= ${n}`, why: `< ${n} จะหยุดก่อนถึง ${n} ต้องใช้ <=` }
  }
  const c = pickOne(rng, LOOPS)
  const n = between(rng, 4, 9)
  const first = rng() < 0.5
  return {
    family,
    key: `loop-${c.key}`,
    goal: c.all(n),
    symptom: `ทำแต่${c.unit}ที่ 1 ซ้ำ ๆ ไม่จบสักที`,
    lines: first
      ? [L('SET i = 1'), L(`WHILE i <= ${n}`), L(c.act, 1), L('i = 1', 1), L('END WHILE'), L('OUTPUT "เสร็จแล้ว"')]
      : [L('SET i = 0'), L(`WHILE i < ${n}`), L('i = 1', 1), L(c.act, 1), L('END WHILE'), L('OUTPUT "เสร็จแล้ว"')],
    bugLine: first ? 3 : 2,
    fixed: 'i = i + 1',
    why: 'i กลับไปเป็น 1 ทุกรอบ ต้องเพิ่มทีละ 1 จึงจะไปถึงจุดหยุด',
  }
}

/** Next question: families take turns; never the same story as any in `recent`. */
export function nextQuestion(turn: number, order: BugId[], recent: string[], rng: Rng = Math.random): BossQuestion {
  const family = order[turn % order.length]
  let q = makeOne(family, rng)
  for (let k = 0; k < 20 && recent.includes(q.key); k++) q = makeOne(family, rng)
  return q
}

export function shuffledFamilies(rng: Rng = Math.random): BugId[] {
  const a: BugId[] = ['zero', 'edge', 'loop']
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ------------------------------------------------------------------ album
export interface BugAlbumData {
  caught: Partial<Record<CardId, number>>
  /** best star count from the story cases */
  stars: Partial<Record<BugId, number>>
}
export const ALBUM_KEY = 'm4Album'

export function readAlbum(drafts: Record<string, unknown> | undefined): BugAlbumData {
  const a = drafts?.[ALBUM_KEY] as Partial<BugAlbumData> | undefined
  return { caught: { ...(a?.caught ?? {}) }, stars: { ...(a?.stars ?? {}) } }
}
export function addCatches(a: BugAlbumData, got: Partial<Record<CardId, number>>, stars?: Partial<Record<BugId, number>>): BugAlbumData {
  const out: BugAlbumData = { caught: { ...a.caught }, stars: { ...a.stars } }
  for (const [k, n] of Object.entries(got) as [CardId, number][]) if (n > 0) out.caught[k] = (out.caught[k] ?? 0) + n
  for (const [k, n] of Object.entries(stars ?? {}) as [BugId, number][]) out.stars[k] = Math.max(out.stars[k] ?? 0, n)
  return out
}
export const cardsFound = (a: BugAlbumData) => (Object.keys(BUG_CARDS) as CardId[]).filter((k) => (a.caught[k] ?? 0) > 0).length
/** Catch a bug 5 times and its card turns gold. */
export const GOLD_AT: Record<CardId, number> = { zero: 5, edge: 5, loop: 5, king: 3 }
