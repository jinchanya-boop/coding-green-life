import { NO_RULES, type Feeling, type GameConfig, type RuleId, type Rules, type ThemeId } from './labEngine'

export interface Theme {
  id: ThemeId
  name: string
  icon: string
  desc: string
  how: string
  good: string[]
  bad: string[]
  goodName: string
  badName: string
  accent: string
  eco: string
}
export const THEMES: Theme[] = [
  {
    id: 'water',
    name: 'ผู้พิทักษ์น้ำ',
    icon: 'droplet',
    desc: 'รับหยดน้ำสะอาด หลบของที่ทำให้น้ำเสีย',
    how: 'ลากนิ้วหรือเลื่อนเมาส์ (หรือกด ← →) เพื่อวิ่งไปรับ',
    good: ['droplet', 'droplet', 'droplet'],
    bad: ['oil_drum', 'battery', 'wastebasket'],
    goodName: 'หยดน้ำ',
    badName: 'ของที่ทำให้น้ำเสีย',
    accent: '#38bdf8',
    eco: 'น้ำมัน ถ่านไฟฉาย และขยะ ทำให้น้ำเสีย อย่าทิ้งลงท่อหรือแม่น้ำ',
  },
  {
    id: 'power',
    name: 'นักประหยัดไฟ',
    icon: 'high_voltage',
    desc: 'ปิดไฟห้องที่ไม่มีคน อย่าปิดห้องที่เพื่อนใช้อยู่',
    how: 'แตะห้องที่เปิดเครื่องใช้ไฟฟ้าทิ้งไว้ (หรือกดเลข 1–9)',
    good: ['light_bulb', 'television', 'video_game'],
    bad: ['student', 'child', 'detective'],
    goodName: 'ห้องที่เปิดไฟทิ้งไว้',
    badName: 'ห้องที่มีคนใช้',
    accent: '#facc15',
    eco: 'ปิดไฟทุกครั้งที่ออกจากห้อง ช่วยลดค่าไฟและลดมลพิษจากการผลิตไฟฟ้า',
  },
  {
    id: 'morning',
    name: 'วินัยยามเช้า',
    icon: 'backpack',
    desc: 'เก็บของไปโรงเรียนให้ครบ หลบสิ่งที่ทำให้สาย',
    how: 'ลากนิ้วหรือเลื่อนเมาส์ (หรือกด ← →) เพื่อวิ่งไปเก็บ',
    good: ['backpack', 'books', 'pencil'],
    bad: ['bed', 'television', 'video_game'],
    goodName: 'ของไปโรงเรียน',
    badName: 'สิ่งที่ทำให้สาย',
    accent: '#fb923c',
    eco: 'จัดกระเป๋าตั้งแต่ก่อนนอน ตอนเช้าไม่ต้องรีบ และไม่ลืมของ',
  },
]
export const themeOf = (id: ThemeId) => THEMES.find((t) => t.id === id)!

// ----------------------------------------------------------------- rules
export interface RuleOption {
  id: string
  when: string
  then: string
  /** shown when this option is not the right one */
  why?: string
}
export interface RuleSlot {
  id: RuleId
  title: string
  want: string
  options: RuleOption[]
  correct: string
  learn: string
  /** where the demo starts, so the rule shows its effect quickly */
  demo: { score?: number; combo?: number; go: 'good' | 'bad' }
}
export function ruleSlots(t: Theme): RuleSlot[] {
  const hitGood = t.id === 'power' ? `ปิด${t.goodName}` : `เก็บ${t.goodName}`
  const hitBad = t.id === 'power' ? `ปิด${t.badName}` : `ชน${t.badName}`
  return [
    {
      id: 'good',
      title: 'กฎให้แต้ม',
      want: `${hitGood}ได้ 1 ครั้ง ได้เพิ่ม 10 แต้ม เก็บสะสมไปเรื่อย ๆ`,
      correct: 'plus',
      options: [
        { id: 'set', when: hitGood, then: 'score = 10', why: 'แต้มค้างที่ 10 ตลอด เพราะ score = 10 คือตั้งค่าใหม่ ไม่ได้บวกเพิ่ม' },
        { id: 'plus', when: hitGood, then: 'score = score + 10' },
        { id: 'minus', when: hitGood, then: 'score = score - 10', why: 'ทำดีแต่แต้มติดลบ! ผู้เล่นคงงงแย่' },
      ],
      learn: 'score = score + 10 คือเอาค่าเดิมมาบวกเพิ่ม ตัวแปรจึงสะสมแต้มได้',
      demo: { go: 'good' },
    },
    {
      id: 'bad',
      title: 'กฎความท้าทาย',
      want: `${hitBad}แล้วต้องเสียหัวใจ 1 ดวง หัวใจหมดเกมจบ`,
      correct: 'hurt',
      options: [
        { id: 'bonus', when: hitBad, then: 'score = score + 10', why: 'ทำพลาดแต่ได้แต้ม! แบบนี้ผู้เล่นจะตั้งใจทำผิดกันหมด' },
        { id: 'heal', when: hitBad, then: 'life = life + 1', why: 'ยิ่งพลาดหัวใจยิ่งเพิ่ม เกมจะไม่มีวันจบ' },
        { id: 'hurt', when: hitBad, then: 'life = life - 1' },
      ],
      learn: 'life เป็นตัวแปรที่ลดลงทีละ 1 เมื่อเป็น 0 เกมจบ ผู้เล่นจึงต้องระวัง',
      demo: { go: 'bad' },
    },
    {
      id: 'combo',
      title: 'กฎพลังเขียว',
      want: 'คนที่ทำถูกติดกันถึง 5 ครั้งเท่านั้น ถึงได้พลังเขียว (แต้ม ×2 และมีเกราะ)',
      correct: 'five',
      options: [
        { id: 'less', when: 'combo <= 5', then: 'power = ON', why: 'ยังไม่ทันเก่งก็ได้พลังแล้ว เพราะ <= 5 เป็นจริงตั้งแต่ combo เป็น 1' },
        { id: 'score', when: 'score >= 5', then: 'power = ON', why: 'กฎนี้ดูแต้ม ไม่ได้ดูว่าทำถูกติดกัน เก็บแค่ชิ้นเดียวก็ได้พลังตลอดเกม' },
        { id: 'five', when: 'combo >= 5', then: 'power = ON' },
      ],
      learn: 'combo นับจำนวนที่ถูกติดกัน พลาดเมื่อไรกลับเป็น 0 พลังจึงเป็นรางวัลของคนที่ตั้งใจ',
      demo: { combo: 2, score: 20, go: 'good' },
    },
    {
      id: 'level',
      title: 'กฎเพิ่มความยาก',
      want: 'ยิ่งเก่งเกมยิ่งเร็ว แต่ต้องค่อย ๆ เร็วขึ้น ให้ผู้เล่นตั้งตัวทัน',
      correct: 'steps',
      options: [
        { id: 'every', when: 'ทำถูก 1 ครั้ง', then: 'speed = speed + 1', why: 'เร็วขึ้นทุกครั้งที่ทำถูก แป๊บเดียวก็เร็วจนเล่นไม่ทัน' },
        { id: 'steps', when: 'score ครบทุก 100 แต้ม', then: 'speed = speed + 1' },
        { id: 'slow', when: 'score ครบทุก 100 แต้ม', then: 'speed = speed - 1', why: 'ยิ่งเก่งเกมยิ่งช้า น่าเบื่อแน่ ๆ' },
      ],
      learn: 'เกมที่ปรับความยากตามฝีมือผู้เล่น เรียกว่า Adaptive Difficulty',
      demo: { score: 80, go: 'good' },
    },
  ]
}

/** Things a player can notice in the unfinished game; only some are true. */
export const NOTICES: { text: string; real: boolean }[] = [
  { text: 'ทำถูกแล้วแต้มไม่ขึ้น', real: true },
  { text: 'ไม่มีอะไรให้ทำเลยในเกม', real: false },
  { text: 'ทำพลาดก็ไม่เป็นไร', real: true },
  { text: 'เล่นไปนาน ๆ ก็ไม่ยากขึ้น', real: true },
]

// ---------------------------------------------------------------- tuning
export const START_TUNE = { speed: 5, lives: 1, seconds: 45 }
export const TIMES = [30, 45, 60]
export const FEEL: Record<Feeling, { label: string; pic: string; color: string }> = {
  easy: { label: 'ง่ายไป', pic: 'yawning_face', color: '#38bdf8' },
  fun: { label: 'สนุก!', pic: 'star_face', color: '#4ade80' },
  hard: { label: 'ยากไป', pic: 'tired_face', color: '#f87171' },
}
export function tuneHint(f: Feeling[]): string {
  const hard = f.includes('hard')
  const easy = f.includes('easy')
  if (hard && easy) return 'บางคนว่ายาก บางคนว่าง่าย ลองเพิ่มหัวใจช่วยมือใหม่ก่อน แล้วค่อยปรับความเร็วหรือเวลา'
  if (hard) return 'มีคนหัวใจหมดเร็วไป ลองลดความเร็ว หรือเพิ่มหัวใจ'
  if (easy) return 'มีคนไม่เคยพลาดเลย ลองเพิ่มความเร็ว หรือเพิ่มเวลาให้เกมได้ยากขึ้น'
  return 'ทุกคนสนุก! นี่คือเกมที่ออกแบบมาพอดี'
}

// --------------------------------------------------------------- scoring
export const RULE_POINTS = 15
export const rulePoints = (wrong: number) => Math.max(5, RULE_POINTS - wrong * 5)
/** 40 when all three testers have fun; extra rounds after the 4th cost a little. */
export function tunePoints(happy: number, tests: number): number {
  const base = [8, 16, 28, 40][happy]
  return happy === 3 ? Math.max(30, base - Math.max(0, tests - 4) * 2) : base
}
export const MIN_TESTS = 3

// ------------------------------------------------------------- my game
export type SceneId = 'day' | 'sunset' | 'night'
export const SCENES: { id: SceneId; name: string; icon: string }[] = [
  { id: 'day', name: 'กลางวัน', icon: '☀️' },
  { id: 'sunset', name: 'เย็น', icon: '🌇' },
  { id: 'night', name: 'กลางคืน', icon: '🌙' },
]
export const HEROES = ['robot', 'turtle', 'cat_face', 'frog', 'unicorn', 'dolphin', 'student', 'detective']

export interface MyGame {
  name: string
  hero: string
  scene: SceneId
  cfg: GameConfig
  best: number
}
export const MY_GAME_KEY = 'm5Game'
export function readMyGame(drafts: Record<string, unknown> | undefined): MyGame | null {
  const g = drafts?.[MY_GAME_KEY] as MyGame | undefined
  return g?.cfg?.rules && THEMES.some((t) => t.id === g.cfg.theme) ? g : null
}
export const withRules = (done: Partial<Rules>): Rules => ({ ...NO_RULES, ...done })
