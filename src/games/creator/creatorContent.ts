import type { Feeling, GameConfig, ThemeId } from '../lab/labEngine'
import { RIGHT_RULES } from '../lab/labEngine'
import { FEEL, type MyGame, type SceneId } from '../lab/labContent'
import type { Item, ItemSet } from './gameCode'

// ---------------------------------------------------------------- things
const I = (pic: string, code: string, name: string): Item => ({ pic, code, name })
export const ITEMS: Item[] = [
  I('lotion_bottle', 'bottle', 'ขวด'), I('canned_food', 'can', 'กระป๋อง'), I('newspaper', 'paper', 'กระดาษ'), I('beverage_box', 'milk_box', 'กล่องนม'),
  I('package', 'box', 'ลัง'), I('banana', 'banana', 'กล้วย'), I('red_apple', 'apple', 'แอปเปิล'), I('basket', 'basket', 'ตะกร้า'),
  I('droplet', 'water', 'หยดน้ำ'), I('potted_plant', 'plant', 'ต้นไม้'), I('leafy_green', 'leaf', 'ผักใบเขียว'), I('sunflower', 'flower', 'ดอกไม้'), I('sun', 'sun', 'แสงแดด'),
  I('backpack', 'bag', 'กระเป๋า'), I('books', 'book', 'หนังสือ'), I('pencil', 'pencil', 'ดินสอ'), I('alarm_clock', 'clock', 'นาฬิกา'),
  I('light_bulb', 'bulb', 'หลอดไฟ'), I('television', 'tv', 'ทีวี'), I('video_game', 'game', 'เกม'), I('bed', 'bed', 'เตียง'),
  I('battery', 'battery', 'ถ่านไฟฉาย'), I('pill', 'pill', 'ยาหมดอายุ'), I('oil_drum', 'oil', 'น้ำมันเก่า'), I('wastebasket', 'trash', 'ถังขยะล้น'),
  I('candy', 'candy', 'ลูกอม'), I('shopping_bags', 'plastic', 'ถุงหิ้ว'), I('cup_with_straw', 'cup', 'แก้วและหลอด'), I('mosquito', 'mosquito', 'ยุง'),
  I('student', 'student', 'นักเรียน'), I('child', 'child', 'น้องเล็ก'), I('detective', 'teacher', 'คุณครูเวร'),
]
const set = (good: string[], bad: string[]): ItemSet => {
  const pick = (c: string) => ITEMS.find((i) => i.code === c)!
  return { good: good.map(pick), bad: bad.map(pick) }
}

// ---------------------------------------------------------------- topics
export interface Topic {
  id: string
  name: string
  pic: string
  color: string
  theme: ThemeId
  items: ItemSet
  problem: string[]
  data: string[]
  goal: string[]
  names: string[]
}
export const TOPICS: Topic[] = [
  {
    id: 'waste', name: 'ขยะในโรงเรียน', pic: 'recycling_symbol', color: '#facc15', theme: 'morning',
    items: set(['bottle', 'can', 'paper'], ['battery', 'pill', 'oil']),
    problem: ['ขวดน้ำและกระป๋องถูกทิ้งรวมกับขยะทั่วไป ทั้งที่รีไซเคิลได้', 'หลังพักเที่ยงมีขยะเหลือบนโต๊ะโรงอาหารทุกวัน'],
    data: ['ดูถังรีไซเคิล 5 วัน พบขยะทั่วไปปนอยู่ 4 วัน', 'ถามเพื่อน 20 คน มี 15 คนไม่แน่ใจว่าขวดต้องทิ้งถังไหน'],
    goal: ['ให้ผู้เล่นอย่างน้อย 8 ใน 10 คน บอกได้ว่าอะไรรีไซเคิลได้', 'ลดขยะปนในถังรีไซเคิลของห้องเราให้เหลือไม่เกิน 1 วันต่อสัปดาห์'],
    names: ['Eco Rush', 'ล่าขุมทรัพย์รีไซเคิล'],
  },
  {
    id: 'power', name: 'เปิดไฟทิ้งไว้', pic: 'light_bulb', color: '#fb923c', theme: 'power',
    items: set(['bulb', 'tv', 'game'], ['student', 'child', 'teacher']),
    problem: ['ห้องเรียนเปิดไฟและพัดลมทิ้งไว้ตอนพักเที่ยง ทั้งที่ไม่มีคนอยู่', 'ที่บ้านเปิดทีวีทิ้งไว้ทั้งที่ไม่มีใครดู'],
    data: ['เดินดู 10 ห้องตอนพักเที่ยง มี 6 ห้องที่เปิดไฟทิ้งไว้', 'จดที่บ้าน 3 วัน พบว่าทีวีเปิดทิ้งไว้วันละ 2 ชั่วโมง'],
    goal: ['ให้ผู้เล่นปิดไฟทุกครั้งที่ออกจากห้องเป็นคนสุดท้าย', 'ลดห้องที่เปิดไฟทิ้งไว้ตอนพักเที่ยงจาก 6 ห้องเหลือ 2 ห้อง'],
    names: ['ยอดนักปิดไฟ', 'Power Saver'],
  },
  {
    id: 'water', name: 'น้ำเสีย น้ำรั่ว', pic: 'droplet', color: '#38bdf8', theme: 'water',
    items: set(['water', 'plant', 'leaf'], ['oil', 'plastic', 'battery']),
    problem: ['มีคนเทน้ำมันและเศษอาหารลงท่อ ทำให้น้ำในคลองเน่าเสีย', 'ก๊อกน้ำในโรงเรียนปิดไม่สนิท น้ำไหลทิ้งทั้งวัน'],
    data: ['ดูก๊อกน้ำ 12 ตัว มี 4 ตัวที่น้ำหยดตลอดเวลา', 'ถ่ายรูปคลองหลังโรงเรียน 1 สัปดาห์ พบถุงพลาสติกลอยทุกวัน'],
    goal: ['ให้ผู้เล่นบอกได้ 3 อย่างที่ห้ามทิ้งลงท่อ', 'ลดก๊อกน้ำที่ปิดไม่สนิทให้เหลือ 0 ตัว'],
    names: ['ผู้พิทักษ์สายน้ำ', 'Water Hero'],
  },
  {
    id: 'late', name: 'มาสาย ลืมของ', pic: 'alarm_clock', color: '#f472b6', theme: 'morning',
    items: set(['bag', 'book', 'clock'], ['bed', 'tv', 'game']),
    problem: ['เพื่อนหลายคนมาโรงเรียนไม่ทันเข้าแถว เพราะนอนดึกและเล่นเกม', 'ลืมหนังสือและการบ้านบ่อย เพราะไม่ได้จัดกระเป๋าไว้ก่อน'],
    data: ['นับ 5 วัน มีเพื่อนในห้องมาสายเฉลี่ยวันละ 4 คน', 'ถามเพื่อน 20 คน มี 12 คนจัดกระเป๋าตอนเช้า'],
    goal: ['ให้ผู้เล่นจัดกระเป๋าก่อนนอนอย่างน้อย 4 วันต่อสัปดาห์', 'ลดคนมาสายในห้องจากวันละ 4 คนเหลือ 1 คน'],
    names: ['ตื่นเช้าพิชิตเวลา', 'Morning Hero'],
  },
  {
    id: 'green', name: 'โรงเรียนร้อน ต้นไม้น้อย', pic: 'deciduous_tree', color: '#4ade80', theme: 'morning',
    items: set(['plant', 'water', 'sun'], ['trash', 'oil', 'mosquito']),
    problem: ['ลานกีฬาไม่มีร่มไม้ ตอนเที่ยงร้อนจนไม่มีใครออกไปเล่น', 'ต้นไม้ที่ปลูกไว้เหี่ยว เพราะไม่มีเวรรดน้ำ'],
    data: ['วัดอุณหภูมิตอนเที่ยง กลางลาน 38 องศา ใต้ต้นไม้ 32 องศา', 'ต้นไม้หน้าห้อง 10 ต้น เหี่ยวไปแล้ว 4 ต้น'],
    goal: ['ให้ทุกห้องมีเวรรดน้ำต้นไม้ครบ 5 วัน', 'ให้ผู้เล่นบอกได้ว่าต้นไม้ต้องการอะไรบ้าง 3 อย่าง'],
    names: ['ปลูกป่าในโรงเรียน', 'Green Guardian'],
  },
]
export const topicById = (id: string) => TOPICS.find((t) => t.id === id) ?? TOPICS[0]

// ------------------------------------------------------- 4. smaller jobs
export const TASKS: { text: string; need: boolean; why?: string }[] = [
  { text: 'เลือกของที่ต้องเก็บและของที่ต้องหลบ', need: true },
  { text: 'คิดกฎ ทำอะไรได้แต้ม ทำอะไรเสียหัวใจ', need: true },
  { text: 'เขียนโค้ดตามกฎที่คิดไว้', need: true },
  { text: 'ให้คนอื่นทดสอบ แล้วแก้ไข', need: true },
  { text: 'ซื้อคอมพิวเตอร์เครื่องใหม่', need: false, why: 'เครื่องที่ใช้อยู่ก็สร้างเกมได้แล้ว งานนี้ไม่จำเป็น' },
  { text: 'ทำให้เกมดังที่สุดในโลก', need: false, why: 'ใหญ่และกว้างเกินไป งานย่อยต้องลงมือทำและรู้ว่าเสร็จเมื่อไร' },
]

// ------------------------------------------------------- 5. rule plan
export type SpecialId = 'power' | 'fast' | 'bonus' | 'heal'
export interface Plan {
  gain: number
  cost: 'life' | 'score'
  special: SpecialId
}
export const START_PLAN: Plan = { gain: 10, cost: 'life', special: 'power' }
export const GAINS = [5, 10, 20]
export const COSTS: { id: Plan['cost']; text: string; icon: string }[] = [
  { id: 'life', text: 'เสียหัวใจ 1 ดวง', icon: '💔' },
  { id: 'score', text: 'เสีย 5 แต้ม และเสียหัวใจ 1 ดวง', icon: '📉' },
]
export const SPECIALS: { id: SpecialId; icon: string; name: string; text: (i: ItemSet) => string; code: (i: ItemSet) => string[]; tip: string }[] = [
  {
    id: 'power', icon: '⚡', name: 'พลังเขียว', text: () => 'เก็บของดีติดกันหลายชิ้น ได้เกราะป้องกัน 5 วินาที',
    code: () => ['if combo >= ___:', '    power = 5', '    combo = 0'], tip: 'ติดกันกี่ชิ้นดี? ลองเริ่มที่ 5',
  },
  {
    id: 'fast', icon: '🚀', name: 'ยิ่งเก่งยิ่งเร็ว', text: () => 'แต้มครบทุกช่วง เกมเร็วขึ้น 1 ระดับ',
    code: () => ['if kind == "good" and score % ___ == 0:', '    speed = speed + 1'], tip: '% คือเศษจากการหาร score % 100 == 0 แปลว่าแต้มหาร 100 ลงตัว',
  },
  {
    id: 'bonus', icon: '💎', name: 'ของล้ำค่า', text: (i) => `เก็บ${i.good[0].name}ได้แต้มพิเศษเพิ่ม`,
    code: (i) => [`if item == "${i.good[0].code}":`, '    score = score + ___', '    print("ของล้ำค่า!")'], tip: 'อยากให้ได้เพิ่มอีกกี่แต้ม?',
  },
  {
    id: 'heal', icon: '💚', name: 'ฟื้นหัวใจ', text: () => 'เก็บของดีติดกันหลายชิ้น ได้หัวใจคืน 1 ดวง',
    code: () => ['if combo >= ___:', '    life = life + 1', '    combo = 0'], tip: 'ติดกันกี่ชิ้นดี? ลองเริ่มที่ 8',
  },
]
export const specialOf = (id: SpecialId) => SPECIALS.find((s) => s.id === id)!
export function planLines(p: Plan, items: ItemSet): string[] {
  const s = specialOf(p.special)
  return [`ถ้าเก็บของดี ได้ ${p.gain} แต้ม`, `ถ้าโดนของไม่ดี ${COSTS.find((c) => c.id === p.cost)!.text}`, `กฎพิเศษ ${s.name}: ${s.text(items)}`]
}
/** The first rule is written as an example; the other two are the student's job. */
export function starterCode(p: Plan, items: ItemSet): string {
  const [a, b, c] = planLines(p, items)
  return [`# กฎ 1: ${a}`, 'if kind == "good":', `    score = score + ${p.gain}`, '    combo = combo + 1', '', `# กฎ 2: ${b}`, '', `# กฎ 3: ${c}`, ''].join('\n')
}
/** Help buttons: code with a blank to fill, so there is still something to think about. */
export function snippet(which: 'bad' | 'special', p: Plan, items: ItemSet): string[] {
  if (which === 'special') return specialOf(p.special).code(items)
  return ['if kind == "bad":', '    life = life - ___', ...(p.cost === 'score' ? ['    score = score - 5'] : []), '    combo = 0']
}
/** Puts a snippet under its "# กฎ n" comment, or at the end when that line is gone. */
export function insertSnippet(code: string, which: 'bad' | 'special', lines: string[]): string {
  const rows = code.split('\n')
  const at = rows.findIndex((r) => r.startsWith(which === 'bad' ? '# กฎ 2' : '# กฎ 3'))
  if (at < 0) return [...(code.trim() ? [code.trimEnd()] : []), ...lines].join('\n')
  rows.splice(at + 1, 0, ...lines)
  return rows.join('\n')
}
export const VARIABLES: [string, string][] = [
  ['kind', 'ของที่โดน: "good" หรือ "bad"'],
  ['item', 'ชื่อของที่โดน'],
  ['score', 'แต้ม'],
  ['life', 'หัวใจ (หมดแล้วเกมจบ)'],
  ['combo', 'จำนวนที่เก็บถูกติดกัน'],
  ['power', 'เกราะพลังเขียว เหลือกี่วินาที'],
  ['speed', 'ความเร็วเกม 1 ถึง 10'],
  ['print( )', 'ข้อความเด้งในเกม'],
]

// ------------------------------------------------------- 6. flowchart
export const flowSteps = (p: Plan): { shape: 'oval' | 'box' | 'io' | 'diamond'; text: string }[] => [
  { shape: 'oval', text: 'START เริ่มเกม' },
  { shape: 'box', text: 'สุ่มของออกมา 1 ชิ้น' },
  { shape: 'io', text: 'ผู้เล่นแตะของ รับค่า kind' },
  { shape: 'diamond', text: 'kind == "good" ใช่ไหม?' },
  { shape: 'box', text: `ใช่: score + ${p.gain} / ไม่ใช่: life - 1` },
  { shape: 'diamond', text: 'หัวใจหมดหรือหมดเวลา? (ถ้ายัง วนกลับไปสุ่มของ)' },
  { shape: 'oval', text: 'END แสดงแต้ม' },
]

// ------------------------------------------------------- 9–11. test and improve
export interface TestRound {
  speed: number
  lives: number
  seconds: number
  feel: Feeling[]
}
export const testSummary = (rounds: TestRound[]) =>
  rounds.map((r, i) => `ครั้งที่ ${i + 1} (เร็ว ${r.speed} หัวใจ ${r.lives} เวลา ${r.seconds} วิ): ${r.feel.map((f) => FEEL[f].label).join(', ')}`).join(' | ')
export const DEBUG_IDEAS = ['ผู้เล่นใหม่หัวใจหมดเร็วไป แก้โดยลดความเร็วและเพิ่มหัวใจ', 'คนเก่งบอกว่าง่ายไป แก้โดยเพิ่มเวลาให้เกมได้เร็วขึ้น', 'โค้ดบรรทัดกฎ 2 เงื่อนไขผิด ทำให้โดนของไม่ดีแล้วไม่เป็นอะไร แก้เงื่อนไขใหม่']
export const IMPROVE_IDEAS = ['เพิ่ม print( ) ให้มีข้อความชมตอนเก็บของล้ำค่า', 'เพิ่มกฎโบนัสของอีกชิ้น ให้ผู้เล่นจำได้ว่าชิ้นนั้นสำคัญ', 'เพิ่มกฎฟื้นหัวใจ ให้คนที่ตั้งใจเล่นมีโอกาสแก้ตัว']

// ------------------------------------------------------- answers and score
export interface CreatorAnswers {
  topic: string
  problem: string
  data: string
  goal: string
  decompose: string
  plan: Plan
  flowchart: string
  gameName: string
  hero: string
  scene: SceneId
  /** item codes */
  good: string[]
  bad: string[]
  code: string
  tune: { speed: number; lives: number; seconds: number } | null
  rounds: TestRound[]
  debug: string
  /** the code before the improve step, to see whether something was added */
  codeBefore: string
  improve: string
  best: number
}
export const EMPTY_ANSWERS: CreatorAnswers = {
  topic: '', problem: '', data: '', goal: '', decompose: '', plan: START_PLAN, flowchart: '', gameName: '', hero: 'robot', scene: 'day',
  good: [], bad: [], code: '', tune: null, rounds: [], debug: '', codeBefore: '', improve: '', best: 0,
}
const byCode = (codes: string[], fallback: Item[]) => {
  const list = codes.map((c) => ITEMS.find((i) => i.code === c)).filter((i): i is Item => !!i)
  return list.length === 3 ? list : fallback
}
export function itemsOf(a: CreatorAnswers): ItemSet {
  const t = topicById(a.topic)
  return { good: byCode(a.good, t.items.good), bad: byCode(a.bad, t.items.bad) }
}
export const START_TUNE = { speed: 5, lives: 1, seconds: 45 }
export function configOf(a: CreatorAnswers): GameConfig {
  return { theme: topicById(a.topic).theme, rules: RIGHT_RULES, ...(a.tune ?? START_TUNE), code: a.code, items: itemsOf(a) }
}
export function howToPlay(a: CreatorAnswers) {
  const { good, bad } = itemsOf(a)
  const names = (l: typeof good) => l.map((i) => i.name).join(' ')
  return `${topicById(a.topic).theme === 'power' ? 'แตะห้องที่มี' : 'เลื่อนไปเก็บ'} ${names(good)} · ระวัง ${names(bad)}`
}
export const gameOf = (a: CreatorAnswers): MyGame => ({ name: a.gameName, hero: a.hero, scene: a.scene, cfg: configOf(a), best: a.best })

/** Steps of a draft saved by the old, text-only Mission 7 still count; the game itself starts at the rules. */
export function upgradeDraft(stepIndex: number, old: Partial<CreatorAnswers> | undefined): { stepIndex: number; answers: CreatorAnswers } {
  const answers = { ...EMPTY_ANSWERS, ...(old ?? {}) }
  return { answers, stepIndex: Math.max(0, stepIndex > 4 && !old?.topic ? 4 : Math.min(stepIndex, 11)) }
}

export interface ScorePart {
  label: string
  got: number
  max: number
}
export function scoreOf(a: CreatorAnswers, special: boolean): ScorePart[] {
  const last = a.rounds.at(-1)
  const happy = last ? last.feel.filter((f) => f === 'fun').length : 0
  const squash = (s: string) => s.replace(/#.*$/gm, '').replace(/\s+/g, '')
  return [
    { label: 'วางแผนครบ 6 ขั้น', got: 30, max: 30 },
    { label: 'โค้ดกฎหลัก 2 ข้อทำงานถูก', got: 20, max: 20 },
    { label: 'โค้ดมีกฎพิเศษของตัวเอง', got: special ? 10 : 0, max: 10 },
    { label: 'ทดสอบแล้วปรับแก้', got: a.rounds.length >= 2 || happy === 3 ? 10 : 5, max: 10 },
    { label: 'ผู้ทดสอบสนุก', got: [5, 8, 11, 15][happy], max: 15 },
    { label: 'ปรับปรุงโค้ดให้ดีขึ้น', got: squash(a.code) !== squash(a.codeBefore) ? 15 : 5, max: 15 },
  ]
}
