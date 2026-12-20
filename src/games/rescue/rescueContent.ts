/**
 * "กู้เมือง Green City" — Mission 4. Each case is a short program that controls
 * one place in the city. The simulator really executes it line by line, so the
 * student sees what the buggy version, a wrong fix and the right fix each do.
 */

import type { BugId } from './bossContent'

export interface CodeLine {
  text: string
  indent: number
  /** what this line does — shown when the student accuses a line that is fine */
  ok: string
}
export interface FixOption {
  id: string
  text: string
}

export type SceneState =
  | { kind: 'bottle'; at: number; score: number; done: boolean }
  | { kind: 'green'; temp: number | null; fan: 'on' | 'off' | null; test: number }
  | { kind: 'robot'; at: number | null; checked: number[]; stuck: boolean; done: boolean }

export interface Step {
  /** index into lines; -1 = the machine itself is speaking */
  line: number
  vars: Record<string, string | number>
  /** the variable this step just wrote */
  changed?: string
  say: string
  scene: SceneState
  /** marks a test that came out right or wrong */
  verdict?: 'good' | 'bad'
}
export interface RunResult {
  steps: Step[]
  ok: boolean
  want: string
  got: string
}

export interface RescueCase {
  id: 'bottle' | 'green' | 'robot'
  icon: string
  place: string
  title: string
  alarm: string
  /** what the machine is supposed to do */
  goal: string
  lines: CodeLine[]
  bugLine: number
  fixes: FixOption[]
  correct: string
  hint: string
  bug: { id: BugId; name: string; trait: string; cure: string }
  eco: string
}

export interface Drop {
  key: string
  name: string
  recycle: boolean
}
export const DROPS: Drop[] = [
  { key: 'lotion_bottle', name: 'ขวดพลาสติก', recycle: true },
  { key: 'banana', name: 'เปลือกกล้วย', recycle: false },
  { key: 'canned_food', name: 'กระป๋อง', recycle: true },
  { key: 'newspaper', name: 'หนังสือพิมพ์', recycle: true },
]
export const TEMPS = [30, 35, 40]
export const STUDENTS = 4

export const CASES: RescueCase[] = [
  {
    id: 'bottle',
    icon: 'recycling_symbol',
    place: 'ตู้รับขยะรีไซเคิล',
    title: 'ตู้รับขวดไม่นับแต้ม',
    alarm: 'เด็ก ๆ เอาขยะรีไซเคิลมาหยอดตู้ แต่หน้าจอขึ้น 0 แต้มตลอดเลย!',
    goal: 'หยอดขยะรีไซเคิล 1 ชิ้น ได้ 1 แต้ม (ขยะอื่นไม่ได้แต้ม)',
    lines: [
      { text: 'SET score = 0', indent: 0, ok: 'เริ่มนับจาก 0 ถูกแล้ว เพราะตอนแรกยังไม่มีใครหยอดอะไร' },
      { text: 'FOR item IN ของที่หยอด', indent: 0, ok: 'หยิบของมาตรวจครบทุกชิ้น ลองกดเดินทีละบรรทัดดูสิ' },
      { text: 'IF item รีไซเคิลได้ THEN', indent: 1, ok: 'แยกขยะรีไซเคิลออกจากเปลือกกล้วยได้ถูกแล้ว' },
      { text: 'score = score + 0', indent: 2, ok: '' },
      { text: 'END IF', indent: 1, ok: 'แค่บอกว่าจบ IF ตรงนี้' },
      { text: 'END FOR', indent: 0, ok: 'แค่บอกให้วนกลับไปหยิบชิ้นถัดไป' },
      { text: 'OUTPUT score', indent: 0, ok: 'แสดงค่า score ตามจริง ปัญหาคือค่าที่ส่งมาผิดตั้งแต่ก่อนหน้านี้' },
    ],
    bugLine: 3,
    fixes: [
      { id: 'set1', text: 'score = 1' },
      { id: 'minus', text: 'score = score - 1' },
      { id: 'plus1', text: 'score = score + 1' },
    ],
    correct: 'plus1',
    hint: 'จับตาดูค่า score ตอนตู้เจอขยะรีไซเคิล มันควรเพิ่มขึ้น แต่มีบรรทัดหนึ่งทำให้มันเท่าเดิม',
    bug: { id: 'zero', name: 'เจ้าบวกศูนย์', trait: 'ทำเป็นขยันบวก แต่ค่าไม่เคยเปลี่ยน', cure: 'ตัวนับต้องบวกทีละ 1: score = score + 1' },
    eco: 'ตู้รับขวดช่วยให้ขยะกลับไปเป็นของใหม่ และแต้มช่วยให้คนอยากแยกขยะมากขึ้น',
  },
  {
    id: 'green',
    icon: 'potted_plant',
    place: 'เรือนกระจก',
    title: 'เรือนกระจกร้อนจัด',
    alarm: 'บางวันต้นไม้เหี่ยวทั้งเรือน เพราะพัดลมไม่ยอมเปิด!',
    goal: 'อุณหภูมิตั้งแต่ 35°C ขึ้นไป ต้องเปิดพัดลม ต่ำกว่านั้นให้ปิดเพื่อประหยัดไฟ',
    lines: [
      { text: 'INPUT temp', indent: 0, ok: 'อ่านค่าจากเทอร์โมมิเตอร์ได้ถูกต้อง' },
      { text: 'IF temp > 35 THEN', indent: 0, ok: '' },
      { text: 'fan = "เปิด"', indent: 1, ok: 'ถ้ามาถึงบรรทัดนี้ พัดลมเปิดจริง ลองดูว่าตอน 35°C โปรแกรมมาถึงบรรทัดนี้ไหม' },
      { text: 'ELSE', indent: 0, ok: 'ทางเลือกเมื่อเงื่อนไขไม่จริง ถูกแล้ว' },
      { text: 'fan = "ปิด"', indent: 1, ok: 'ปิดพัดลมตอนไม่ร้อน ช่วยประหยัดไฟ ถูกแล้ว' },
      { text: 'END IF', indent: 0, ok: 'แค่บอกว่าจบ IF ตรงนี้' },
      { text: 'OUTPUT fan', indent: 0, ok: 'ส่งคำสั่งไปที่พัดลมตามจริง' },
    ],
    bugLine: 1,
    fixes: [
      { id: 'eq', text: 'IF temp == 35 THEN' },
      { id: 'gte', text: 'IF temp >= 35 THEN' },
      { id: 'lt', text: 'IF temp < 35 THEN' },
    ],
    correct: 'gte',
    hint: 'ระบบทดสอบ 3 อุณหภูมิ คือ 30, 35 และ 40 ผิดแค่ตอนไหน? แล้วบรรทัดไหนเป็นคนตัดสินใจ',
    bug: { id: 'edge', name: 'เจ้าเกือบถึง', trait: 'ชอบซ่อนตรงค่าขอบพอดี ค่าอื่นทำงานถูกหมด', cure: '"ตั้งแต่ 35 ขึ้นไป" ต้องใช้ >= เพราะ > ไม่รวม 35' },
    eco: 'ตั้งเงื่อนไขให้พอดี ต้นไม้ก็รอด ไฟฟ้าก็ไม่เปลือง',
  },
  {
    id: 'robot',
    icon: 'robot',
    place: 'ห้องเรียน',
    title: 'หุ่นยนต์ตรวจเวรค้าง',
    alarm: 'หุ่นยนต์ตรวจเวรแยกขยะ ถามนักเรียนคนแรกซ้ำไปซ้ำมา ไม่ไปหาคนอื่นสักที!',
    goal: 'ตรวจเวรนักเรียนให้ครบ 4 คน คนละ 1 ครั้ง แล้วบอกว่า "ตรวจครบแล้ว"',
    lines: [
      { text: 'SET i = 1', indent: 0, ok: 'เริ่มจากนักเรียนคนที่ 1 ถูกแล้ว' },
      { text: 'WHILE i <= 4', indent: 0, ok: 'ทำซ้ำจนครบคนที่ 4 ถูกแล้ว แต่ลองดูว่า i เคยไปถึง 4 ไหม' },
      { text: 'ตรวจเวรนักเรียนคนที่ i', indent: 1, ok: 'หุ่นยนต์ไปหาคนที่ i ตามคำสั่งเป๊ะ ๆ ปัญหาอยู่ที่ค่า i ต่างหาก' },
      { text: 'i = 1', indent: 1, ok: '' },
      { text: 'END WHILE', indent: 0, ok: 'แค่วนกลับไปเช็กเงื่อนไขที่บรรทัด 2' },
      { text: 'OUTPUT "ตรวจครบแล้ว"', indent: 0, ok: 'ข้อความถูกแล้ว แต่โปรแกรมไม่เคยมาถึงบรรทัดนี้เลย' },
    ],
    bugLine: 3,
    fixes: [
      { id: 'two', text: 'i = 2' },
      { id: 'minus', text: 'i = i - 1' },
      { id: 'next', text: 'i = i + 1' },
    ],
    correct: 'next',
    hint: 'ดูค่า i ให้ดี ทุกครั้งที่วนกลับมา i ควรเปลี่ยนเป็นคนถัดไป มีบรรทัดไหนทำให้ i กลับไปเป็นค่าเดิม',
    bug: { id: 'loop', name: 'เจ้าวนลูป', trait: 'พาโปรแกรมเดินเป็นวงกลมไม่รู้จบ (Infinite Loop)', cure: 'ในลูปต้องมีบรรทัดที่พาไปหาจุดหยุด: i = i + 1' },
    eco: 'ทำเวรครบทุกคน คนละหน้าที่ คือวินัยที่ทำให้ห้องเรียนสะอาดทุกวัน',
  },
]

/** Text of every line, with the chosen fix in place of the buggy one. */
export function codeWith(c: RescueCase, fix: string | null): string[] {
  const f = c.fixes.find((x) => x.id === fix)
  return c.lines.map((l, i) => (i === c.bugLine && f ? f.text : l.text))
}

export function simulate(c: RescueCase, fix: string | null): RunResult {
  return c.id === 'bottle' ? runBottle(fix) : c.id === 'green' ? runGreen(fix) : runRobot(fix)
}

function runBottle(fix: string | null): RunResult {
  const steps: Step[] = []
  let score = 0
  const scene = (at: number, done = false): SceneState => ({ kind: 'bottle', at, score, done })
  steps.push({ line: 0, vars: { score }, changed: 'score', say: 'ตั้ง score เป็น 0', scene: scene(-1) })
  DROPS.forEach((d, i) => {
    const vars = () => ({ item: d.name, score })
    steps.push({ line: 1, vars: vars(), changed: 'item', say: `หยิบ “${d.name}” มาตรวจ`, scene: scene(i) })
    steps.push({ line: 2, vars: vars(), say: d.recycle ? 'รีไซเคิลได้ → ใช่ ทำบรรทัดถัดไป' : 'รีไซเคิลไม่ได้ → ข้ามไป ไม่ให้แต้ม', scene: scene(i) })
    if (d.recycle) {
      const before = score
      score = fix === 'plus1' ? score + 1 : fix === 'minus' ? score - 1 : fix === 'set1' ? 1 : score + 0
      steps.push({ line: 3, vars: vars(), changed: 'score', say: before === score ? `score ยังเป็น ${score} เท่าเดิม` : `score เปลี่ยนจาก ${before} เป็น ${score}`, scene: scene(i) })
    }
  })
  const want = DROPS.filter((d) => d.recycle).length
  const ok = score === want
  steps.push({ line: 6, vars: { score }, say: `หน้าจอแสดง ${score} แต้ม`, scene: scene(DROPS.length, true), verdict: ok ? 'good' : 'bad' })
  return { steps, ok, want: `${want} แต้ม (มีขยะรีไซเคิล ${want} ชิ้น)`, got: `${score} แต้ม` }
}

function runGreen(fix: string | null): RunResult {
  const steps: Step[] = []
  const [op, test] =
    fix === 'gte' ? ['>=', (t: number) => t >= 35] as const : fix === 'eq' ? ['==', (t: number) => t === 35] as const : fix === 'lt' ? ['<', (t: number) => t < 35] as const : ['>', (t: number) => t > 35] as const
  const bad: string[] = []
  TEMPS.forEach((temp, n) => {
    const scene = (fan: 'on' | 'off' | null): SceneState => ({ kind: 'green', temp, fan, test: n })
    const on = test(temp)
    const fan = on ? 'เปิด' : 'ปิด'
    const good = on === temp >= 35
    if (!good) bad.push(`${temp}°C พัดลม${fan}`)
    steps.push({ line: 0, vars: { temp }, changed: 'temp', say: `ทดสอบครั้งที่ ${n + 1}: วัดได้ ${temp}°C`, scene: scene(null) })
    steps.push({ line: 1, vars: { temp }, say: `${temp} ${op} 35 ? → ${on ? 'จริง' : 'ไม่จริง ไปที่ ELSE'}`, scene: scene(null) })
    steps.push({ line: on ? 2 : 4, vars: { temp, fan }, changed: 'fan', say: `สั่ง${fan}พัดลม`, scene: scene(on ? 'on' : 'off') })
    steps.push({
      line: 6,
      vars: { temp, fan },
      say: good ? `${temp}°C พัดลม${fan} ถูกต้อง` : temp >= 35 ? `${temp}°C แต่พัดลมปิด ต้นไม้เหี่ยว!` : `${temp}°C ไม่ร้อน แต่พัดลมเปิด เปลืองไฟ!`,
      scene: scene(on ? 'on' : 'off'),
      verdict: good ? 'good' : 'bad',
    })
  })
  return { steps, ok: bad.length === 0, want: '30°C ปิด · 35°C เปิด · 40°C เปิด', got: bad.length ? `ผิดที่ ${bad.join(' และ ')}` : 'ถูกครบทั้ง 3 อุณหภูมิ' }
}

const LOOP_LIMIT = 5 // a real computer would never stop — we call it stuck here
function runRobot(fix: string | null): RunResult {
  const steps: Step[] = []
  const checked: number[] = []
  let i = 1
  const scene = (at: number | null, stuck = false, done = false): SceneState => ({ kind: 'robot', at, checked: [...checked], stuck, done })
  steps.push({ line: 0, vars: { i }, changed: 'i', say: 'เริ่มที่นักเรียนคนที่ 1', scene: scene(null) })
  for (let n = 0; n < LOOP_LIMIT; n++) {
    const go = i <= STUDENTS
    steps.push({ line: 1, vars: { i }, say: `${i} <= 4 ? → ${go ? 'จริง ทำต่อ' : 'ไม่จริง ออกจากลูป'}`, scene: scene(checked.at(-1) ?? null) })
    if (!go) {
      steps.push({ line: 5, vars: { i }, say: 'หุ่นยนต์บอกว่า “ตรวจครบแล้ว”', scene: scene(null, false, true), verdict: 'good' })
      return { steps, ok: checked.join() === '1,2,3,4', want: 'ตรวจคนที่ 1, 2, 3, 4', got: `ตรวจคนที่ ${checked.join(', ')}` }
    }
    if (i < 1) {
      steps.push({ line: 2, vars: { i }, say: `ไม่มีนักเรียนคนที่ ${i}! หุ่นยนต์งงจนค้าง`, scene: scene(null, true), verdict: 'bad' })
      return { steps, ok: false, want: 'ตรวจคนที่ 1, 2, 3, 4', got: `ตรวจคนที่ ${checked.join(', ')} แล้วไปหาคนที่ ${i} ซึ่งไม่มีจริง` }
    }
    checked.push(i)
    steps.push({ line: 2, vars: { i }, say: `ตรวจเวรนักเรียนคนที่ ${i}`, scene: scene(i) })
    const before = i
    i = fix === 'next' ? i + 1 : fix === 'minus' ? i - 1 : fix === 'two' ? 2 : 1
    steps.push({ line: 3, vars: { i }, changed: 'i', say: before === i ? `i ยังเป็น ${i} เท่าเดิม` : `i เปลี่ยนจาก ${before} เป็น ${i}`, scene: scene(checked.at(-1)!) })
  }
  steps.push({ line: 1, vars: { i }, say: 'วนไม่จบ! หุ่นยนต์ค้าง ไม่เคยไปถึงบรรทัดสุดท้าย', scene: scene(checked.at(-1)!, true), verdict: 'bad' })
  return { steps, ok: false, want: 'ตรวจคนที่ 1, 2, 3, 4', got: `ตรวจคนที่ ${checked.join(', ')}, … ไม่จบสักที` }
}

/** 100 for a clean solve; every wrong accusation or wrong fix costs 15. */
export const caseScore = (wrong: number) => Math.max(20, 100 - wrong * 15)
export function rankOf(score: number): { name: string; stars: number } {
  if (score >= 100) return { name: 'ยอดนักสืบ', stars: 3 }
  if (score >= 70) return { name: 'นักสืบมือดี', stars: 2 }
  return { name: 'นักสืบฝึกหัด', stars: 1 }
}
