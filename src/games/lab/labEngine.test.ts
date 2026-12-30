import { describe, expect, it } from 'vitest'
import { GameSim, NO_RULES, RIGHT_RULES, TESTERS, TICK, drive, feelingOf, mulberry, startTest, type GameConfig, type Rules, type ThemeId } from './labEngine'
import { START_TUNE, THEMES, TIMES, ruleSlots, rulePoints, tunePoints } from './labContent'

const THEME_IDS = THEMES.map((t) => t.id)
function play(theme: ThemeId, rules: Partial<Rules>, want: 'good' | 'bad', secs = 12, set: { score?: number; combo?: number } = {}) {
  const cfg: GameConfig = { theme, rules: { ...NO_RULES, ...rules }, speed: 2, lives: 3, seconds: 60 }
  const s = new GameSim(cfg, mulberry(5))
  Object.assign(s, set)
  const rng = mulberry(9)
  for (let k = 0; k < secs / TICK && !s.over; k++) {
    drive(s, { skill: 99, move: 900, react: 0.2, want }, TICK, rng)
    s.step(TICK)
  }
  return s
}

describe.each(THEME_IDS)('Game Lab engine: %s', (theme) => {
  it('does nothing at all without rules', () => {
    const g = play(theme, {}, 'good')
    expect(g.catches).toBeGreaterThan(3)
    expect([g.score, g.life, g.speed, g.power]).toEqual([0, 3, 2, 0])
    const b = play(theme, {}, 'bad')
    expect(b.hits).toBeGreaterThan(1)
    expect(b.life).toBe(3)
  })
  it('score and life rules do what their text says', () => {
    const p = play(theme, { good: 'plus' }, 'good')
    expect(p.score).toBe(p.catches * 10)
    expect(play(theme, { good: 'set' }, 'good').score).toBe(10)
    expect(play(theme, { good: 'minus' }, 'good').score).toBeLessThan(0)
    expect(play(theme, { bad: 'hurt' }, 'bad', 40).over).toBe(true)
    expect(play(theme, { bad: 'heal' }, 'bad').life).toBeGreaterThan(3)
    expect(play(theme, { bad: 'bonus' }, 'bad').score).toBeGreaterThan(0)
  })
  it('power and speed rules do what their text says', () => {
    const first = (combo: string) => {
      const s = new GameSim({ theme, rules: { ...NO_RULES, good: 'plus', combo }, speed: 2, lives: 3, seconds: 60 }, mulberry(5))
      const rng = mulberry(1)
      while (s.power <= 0 && !s.over) {
        drive(s, { skill: 99, move: 900, react: 0.2, want: 'good' }, TICK, rng)
        s.step(TICK)
      }
      return s.catches
    }
    expect(first('five')).toBeGreaterThanOrEqual(5)
    expect(first('less')).toBeLessThanOrEqual(1)
    expect(first('score')).toBe(1)
    const s = play(theme, { good: 'plus', level: 'steps' }, 'good', 8, { score: 80 })
    expect(s.speed).toBe(3)
    expect(play(theme, { good: 'plus', level: 'every' }, 'good').speed).toBeGreaterThan(6)
    expect(play(theme, { good: 'plus', level: 'slow' }, 'good', 8, { score: 80 }).speed).toBe(1)
  })
  it('each rule slot has its right answer and explains every wrong one', () => {
    for (const r of ruleSlots(THEMES.find((t) => t.id === theme)!)) {
      expect(RIGHT_RULES[r.id]).toBe(r.correct)
      for (const o of r.options) expect(Boolean(o.why)).toBe(o.id !== r.correct)
    }
  })
  it('starts too hard, and several settings make every tester happy', () => {
    const feel = (speed: number, lives: number, seconds: number) =>
      TESTERS.map((t) => {
        const r = startTest({ theme, rules: RIGHT_RULES, speed, lives, seconds }, t)
        r.advance(99999)
        return feelingOf(r.sim)
      })
    expect(feel(START_TUNE.speed, START_TUNE.lives, START_TUNE.seconds)).toEqual(['hard', 'hard', 'hard'])
    let happy = 0
    for (const seconds of TIMES) for (let sp = 1; sp <= 5; sp++) for (let l = 1; l <= 5; l++) if (feel(sp, l, seconds).every((f) => f === 'fun')) happy++
    expect(happy).toBeGreaterThanOrEqual(10)
    expect(happy).toBeLessThan(40)
  }, 30_000) // plays hundreds of games; slow on a busy computer
})
it('scores add up to 100 at best', () => {
  expect(4 * rulePoints(0) + tunePoints(3, 1)).toBe(100)
  expect([rulePoints(9), tunePoints(3, 50), tunePoints(0, 3)]).toEqual([5, 30, 8])
})

describe('shooting the bad things', () => {
  const cfg: GameConfig = { theme: 'water', rules: RIGHT_RULES, speed: 2, lives: 3, seconds: 60 }
  const at = (s: GameSim, good: boolean, x: number, y: number) => s.things.push({ id: 900 + s.things.length, good, pic: 0, x, y, cell: -1, born: 0, ttl: 99 })
  it('destroys a bad thing for 5 points, lets good things through, and waits between shots', () => {
    const s = new GameSim(cfg, () => 0.99)
    s.px = 300
    at(s, true, 300, 300)
    at(s, false, 300, 200)
    expect(s.shoot()).toBe(true)
    expect(s.shoot()).toBe(false) // too soon
    for (let k = 0; k < 30; k++) s.step(TICK)
    expect(s.blasted).toBe(1)
    expect(s.score).toBe(5)
    expect(s.things.some((o) => o.id === 900)).toBe(true) // the good one is still there
    expect(s.life).toBe(3)
    expect(s.drain().some((e) => e.kind === 'blast')).toBe(true)
  })
  it('cannot shoot in the rooms game', () => {
    expect(new GameSim({ ...cfg, theme: 'power' }).shoot()).toBe(false)
  })
})
