import { describe, expect, it } from 'vitest'
import { GameSim, feelingOf, startTest, TESTERS, type GameConfig } from '../lab/labEngine'
import { checkCode } from './gameCode'
import { EMPTY_ANSWERS, ITEMS, SPECIALS, START_PLAN, TOPICS, configOf, insertSnippet, scoreOf, snippet, starterCode, upgradeDraft, type CreatorAnswers, type Plan } from './creatorContent'

const items = TOPICS[0].items
const fill = (s: string) => s.replace('___', '1').replace(/___/g, '5')
const full = (plan: Plan, its = items) => {
  const bad = insertSnippet(starterCode(plan, its), 'bad', snippet('bad', plan, its))
  return fill(insertSnippet(bad, 'special', snippet('special', plan, its)))
}

describe('Mission 7: the student\'s Python runs the game', () => {
  it('every plan can be finished with the help buttons, in every topic', () => {
    for (const t of TOPICS)
      for (const s of SPECIALS)
        for (const cost of ['life', 'score'] as const) {
          const code = full({ gain: 10, cost, special: s.id }, t.items)
          expect(checkCode(code, t.items), code).toEqual({ good: true, bad: true, special: true })
        }
  })
  it('says what is still missing', () => {
    expect(checkCode(starterCode(START_PLAN, items), items)).toEqual({ good: true, bad: false, special: false })
    expect(checkCode('', items)).toEqual({ good: false, bad: false, special: false })
    expect(checkCode('score = score + 10', items)).toMatchObject({ good: true, bad: false })
    const blank = checkCode(insertSnippet(starterCode(START_PLAN, items), 'bad', snippet('bad', START_PLAN, items)), items)
    expect(blank.error?.kind).toBe('ยังไม่ได้เติม')
    expect(blank.error?.line).toBe(8)
    expect(checkCode('score = "ten"', items).error?.message).toMatch(/score/)
    // an error that only shows up after a long streak is found too
    expect(checkCode('combo = combo + 1\nif combo > 50:\n    score = oops', items).error?.line).toBe(3)
  })
  it('touching things changes the game as the code says', () => {
    const cfg: GameConfig = { ...configOf({ ...EMPTY_ANSWERS, topic: 'power', code: full(START_PLAN) }), lives: 2, speed: 3 }
    const sim = new GameSim(cfg, () => 0.5)
    const touch = (good: boolean) => {
      sim.things = [{ id: 1, good, pic: 0, x: 0, y: 0, cell: 4, born: 0, ttl: 9 }]
      sim.tap(4)
    }
    for (let i = 0; i < 5; i++) touch(true)
    expect([sim.score, sim.combo, sim.power]).toEqual([50, 0, 5])
    touch(false)
    expect(sim.life).toBe(2) // shielded
    sim.power = 0
    touch(false)
    expect([sim.life, sim.lost, sim.over]).toEqual([1, 1, false])
    touch(false)
    expect(sim.over).toBe(true)
  })
  it('testers can be made happy with the student\'s game, in every topic', () => {
    for (const t of TOPICS) {
      // tapping rooms is quick, so 5 in a row would keep the shield on all the time
      const code = full(START_PLAN, t.items).replace('combo >= 5', t.theme === 'power' ? 'combo >= 10' : 'combo >= 5')
      const base = configOf({ ...EMPTY_ANSWERS, topic: t.id, code })
      const feel = (speed: number, lives: number, seconds: number) =>
        TESTERS.map((x) => {
          const r = startTest({ ...base, speed, lives, seconds }, x)
          r.advance(99999)
          return feelingOf(r.sim)
        })
      let happy = 0
      for (const sp of [1, 2, 3, 4]) for (const l of [3, 4, 5]) if (feel(sp, l, 60).every((f) => f === 'fun')) happy++
      expect(happy, t.id).toBeGreaterThan(0)
    }
  }, 30_000)
})

it('content is complete', () => {
  expect(new Set(ITEMS.map((i) => i.code)).size).toBe(ITEMS.length)
  expect(new Set(ITEMS.map((i) => i.pic)).size).toBe(ITEMS.length)
  for (const t of TOPICS) expect([...t.items.good, ...t.items.bad].every(Boolean)).toBe(true)
})

it('keeps old drafts, and scores work that was really done', () => {
  const old = upgradeDraft(9, { problem: 'ขยะ', goal: 'ลด' } as Partial<CreatorAnswers>)
  expect([old.stepIndex, old.answers.problem, old.answers.code]).toEqual([4, 'ขยะ', ''])
  expect(upgradeDraft(9, { topic: 'waste' }).stepIndex).toBe(9)
  const total = (a: Partial<CreatorAnswers>, special: boolean) => scoreOf({ ...EMPTY_ANSWERS, ...a }, special).reduce((s, p) => s + p.got, 0)
  const round = (f: 'fun' | 'hard') => ({ speed: 3, lives: 3, seconds: 45, feel: [f, f, f] })
  expect(total({ code: 'a', codeBefore: 'b', rounds: [round('hard'), round('fun')] }, true)).toBe(100)
  expect(total({ code: 'a # x', codeBefore: 'a', rounds: [round('hard')] }, false)).toBe(65)
})
