import { preparePython, type PyError } from '../../lib/miniPython'

/*
 * Mission 7: the student's own Python is the rule book of their game. It runs
 * each time the player touches something, reads and changes the variables below.
 */
export interface Item {
  pic: string
  /** its name in the code: item == "bottle" */
  code: string
  name: string
}
export interface ItemSet {
  good: Item[]
  bad: Item[]
}
export interface GameState {
  score: number
  life: number
  combo: number
  /** seconds of shield left */
  power: number
  speed: number
}
const LIMITS: Record<keyof GameState, [number, number]> = { score: [-99999, 99999], life: [0, 9], combo: [0, 9999], power: [0, 10], speed: [1, 10] }

type Program = ReturnType<typeof preparePython>

export function applyCode(program: Program, was: GameState, kind: 'good' | 'bad', item: string): { state: GameState; say?: string; error?: PyError } {
  const r = program({ ...was, kind, item })
  if (r.error) return { state: was, error: r.error }
  const state = { ...was }
  for (const k of Object.keys(LIMITS) as (keyof GameState)[]) {
    const v = r.vars[k]
    if (typeof v !== 'number') return { state: was, error: { kind: 'TypeError', line: 1, message: `${k} ต้องเก็บเป็นตัวเลข แต่ตอนนี้ไม่ใช่` } }
    state[k] = Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], v))
  }
  return { state, say: r.prints[0]?.slice(0, 22) || undefined }
}

export interface CodeCheck {
  error?: PyError
  /** a good thing raises the score */
  good: boolean
  /** a bad thing costs life or score */
  bad: boolean
  /** something more than the two basic rules happens */
  special: boolean
}
/** Plays the code through typical situations, without drawing anything. */
export function checkCode(code: string, items: ItemSet): CodeCheck {
  const program = preparePython(code)
  const out: CodeCheck = { good: false, bad: false, special: false }
  const start: GameState = { score: 50, life: 3, combo: 2, power: 0, speed: 3 }
  const fail = (error: PyError) => ({ ...out, good: false, bad: false, special: false, error })

  const gains = new Set<string>()
  const costs = new Set<string>()
  for (const it of items.good) {
    const r = applyCode(program, start, 'good', it.code)
    if (r.error) return fail(r.error)
    gains.add(String(r.state.score - start.score))
  }
  for (const it of items.bad) {
    const r = applyCode(program, start, 'bad', it.code)
    if (r.error) return fail(r.error)
    costs.add(`${r.state.life - start.life}/${r.state.score - start.score}`)
  }
  out.good = [...gains].every((g) => Number(g) > 0)
  out.bad = [...costs].every((c) => c.split('/').some((n) => Number(n) < 0))
  out.special = gains.size > 1 || costs.size > 1

  // a long run without a mistake, where combo and score rules show themselves
  let s: GameState = { score: 0, life: 3, combo: 0, power: 0, speed: 3 }
  let step: number | null = null
  for (let i = 0; i < 120; i++) {
    const r = applyCode(program, s, 'good', items.good[i % 3].code)
    if (r.error) return fail(r.error)
    const gain = r.state.score - s.score
    step ??= gain
    if (r.state.power > 0 || r.state.speed !== 3 || r.state.life !== 3 || (gain !== step && Math.abs(r.state.score) < 99999)) out.special = true
    s = { ...r.state, power: 0, speed: 3, life: 3 }
  }
  // and one mistake after it, so every branch has run
  const r = applyCode(program, s, 'bad', items.bad[0].code)
  return r.error ? fail(r.error) : out
}
