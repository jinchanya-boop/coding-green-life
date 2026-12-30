import { describe, expect, it } from 'vitest'
import { BALLS, DOLLS, JACKPOT_AT, QUESTIONS, SECRETS, TOPICS, answer, fillMachine, openQuestions, readClaw, withGold, type ClawSave } from './clawContent'
import { Claw, SLOTS, ballUnder, grabSpots } from './clawMachine'

const passed = (...ids: string[]) => Object.fromEntries(ids.map((id) => [id, { status: 'completed' as const, bestScore: 80, attempts: 1 }]))
const empty: ClawSave = { dolls: {}, right: [], wrong: [], jack: 0, fixed: [], days: [], total: 0 }
const ok = { ok: true, streak: 0, today: '2026-12-20' }
const noLuck = () => 0.99

describe('claw machine', () => {
  it('has 10 complete questions per topic', () => {
    expect(new Set(QUESTIONS.map((q) => q.id)).size).toBe(30)
    for (const t of TOPICS) expect(QUESTIONS.filter((q) => q.topic === t.id)).toHaveLength(10)
    for (const q of QUESTIONS) {
      expect(new Set(q.options).size).toBe(4)
      expect(q.explain.length).toBeGreaterThan(20)
    }
  })
  it('asks only about passed missions, and is full after the first one', () => {
    expect(openQuestions(passed())).toEqual([])
    const open = openQuestions(passed('m1'))
    expect(open.every((q) => q.after === 'm1')).toBe(true)
    const balls = fillMachine(open, empty)
    expect(balls).toHaveLength(BALLS)
    for (const t of TOPICS) expect(balls.filter((b) => b.q.topic === t.id)).toHaveLength(3)
  })
  it('brings mistakes back first, then new questions', () => {
    const save = { ...empty, right: QUESTIONS.filter((q) => !['e9', 'e7'].includes(q.id)).map((q) => q.id), wrong: ['e3'] }
    const ids = fillMachine(QUESTIONS, save).map((b) => b.q.id)
    expect(ids).toEqual(expect.arrayContaining(['e3', 'e7', 'e9']))
  })
  it('gives new dolls first, a rare one for 3 in a row, and remembers mistakes', () => {
    let s = empty
    let streak = 0
    const won: string[] = []
    for (const q of QUESTIONS) {
      const r = answer(s, q, { ...ok, streak }, noLuck)
      s = r.save
      streak = r.streak
      won.push(r.dolls[0].set)
    }
    expect(won.slice(0, 3)).toEqual(['code', 'code', 'rare'])
    expect(DOLLS.every((d) => s.dolls[d.pic])).toBe(true)
    const bad = answer(s, QUESTIONS[0], { ...ok, ok: false, streak: 2 })
    expect([bad.dolls.length, bad.streak, bad.save.wrong]).toEqual([0, 0, ['c1']])
    expect(answer(bad.save, QUESTIONS[0], ok).save.wrong).toEqual([])
  })
  it('can reach every ball, and misses when the ball is gone', () => {
    const balls = fillMachine(QUESTIONS, empty)
    expect(SLOTS).toHaveLength(BALLS)
    grabSpots(balls).forEach((x, i) => expect(ballUnder(balls, x)).toBe(i))
    balls[4].gone = true
    expect(ballUnder(balls, SLOTS[4].x)).toBe(-1)
  })
  it('lights the jackpot, brings one golden ball, and pays 3 dolls', () => {
    let s = empty
    for (let i = 0; i < JACKPOT_AT; i++) {
      expect(withGold(fillMachine(QUESTIONS, s), s).some((b) => b.gold)).toBe(false)
      s = answer(s, QUESTIONS[i], ok, noLuck).save
    }
    const balls = fillMachine(QUESTIONS, s)
    expect(balls.filter((b) => b.gold)).toHaveLength(1)
    expect(withGold(balls, s)).toBe(balls)
    const win = answer(s, QUESTIONS[9], { ...ok, gold: true }, noLuck)
    expect(win.dolls.map((d) => d.set)).toEqual(['code', 'eco', 'disc'])
    expect(win.save.jack).toBe(0)
    expect(answer(s, QUESTIONS[9], { ...ok, streak: 2, gold: true }, noLuck).dolls).toHaveLength(4)
    expect(answer(s, QUESTIONS[9], { ...ok, ok: false, gold: true }).save.jack).toBe(3)
  })
  it('gives each secret doll once, for what its riddle says', () => {
    const secrets = (p: { dolls: { set: string; pic: string }[] }) => p.dolls.filter((d) => d.set === 'secret').map((d) => d.pic)
    let s: ClawSave = { ...empty, wrong: ['c1', 'c2', 'c3'] }
    const got = QUESTIONS.slice(0, 3).map((q) => {
      const r = answer(s, q, ok, noLuck)
      s = r.save
      return secrets(r)
    })
    expect(got).toEqual([[], [], ['butterfly']])
    expect(secrets(answer(s, QUESTIONS[4], { ...ok, perfect: true }, noLuck))).toEqual(['t_rex'])
    const day = (n: number) => (s = answer(s, QUESTIONS[5], { ...ok, today: `2026-12-${n}` }, noLuck).save)
    day(21)
    expect(s.dolls.rooster).toBeUndefined()
    day(22)
    expect(s.dolls.rooster).toBe(1)
    const lucky = answer(s, QUESTIONS[6], ok, () => 0)
    expect(secrets(lucky)).toEqual(['ghost'])
    expect(secrets(answer(lucky.save, QUESTIONS[6], { ...ok, perfect: true }, () => 0))).toEqual(['t_rex'])
    // no luck at all: the ghost still comes by the 25th right answer
    expect(secrets(answer({ ...empty, total: 24 }, QUESTIONS[0], ok, noLuck))).toEqual(['ghost'])
    expect(SECRETS).toHaveLength(4)
  })
  it('a slipped ball goes back to its place and the claw can grab again', () => {
    const balls = fillMachine(QUESTIONS, empty)
    const c = new Claw()
    const play = (slip: boolean) => {
      c.grab(balls, slip)
      const seen: string[] = []
      for (let i = 0; i < 600 && c.phase !== 'aim' && c.phase !== 'hold'; i++) {
        const e = c.step(1 / 60, balls)
        if (e) seen.push(e)
      }
      return seen
    }
    expect(play(true)).toEqual(['touch', 'slipped', 'back'])
    expect(c.phase).toBe('aim')
    expect(play(false)).toEqual(['touch', 'caught'])
  })
  it('reads an empty or partial save', () => {
    expect(readClaw(undefined)).toEqual(empty)
    expect(readClaw({ claw: { right: ['c1'] } })).toEqual({ ...empty, right: ['c1'] })
  })
})

describe('dolls in the machine', () => {
  it('shows three different dolls of each topic, new ones first, and the one caught is the one won', () => {
    const owned = { robot: 2, octopus: 1, owl: 1 }
    const balls = fillMachine(QUESTIONS, { ...empty, dolls: owned })
    for (const t of TOPICS) {
      const mine = balls.filter((b) => b.q.topic === t.id).map((b) => b.doll)
      expect(new Set(mine).size).toBe(3)
      expect(mine.every((d) => DOLLS.find((x) => x.pic === d)?.set === t.id)).toBe(true)
    }
    expect(balls.filter((b) => b.q.topic === 'code').map((b) => b.doll)).toContain('fox')
    expect(balls.filter((b) => b.q.topic === 'code').map((b) => b.doll)).not.toContain('robot')
    const q = QUESTIONS.find((x) => x.topic === 'eco')!
    const r = answer(empty, q, { ...ok, doll: 'koala' }, noLuck)
    expect(r.dolls.map((d) => d.pic)).toEqual(['koala'])
    // a doll from another topic is not trusted
    expect(answer(empty, q, { ...ok, doll: 'robot' }, noLuck).dolls[0].set).toBe('eco')
  })
})

describe('questions that need a picture', () => {
  it('show a chart, a figure or the code they talk about', () => {
    const needs = QUESTIONS.filter((q) => /กราฟ|ผังงาน|คำสั่ง|เงื่อนไข|มิฉะนั้น/.test(q.q))
    expect(needs.map((q) => q.id)).toEqual(['c1', 'c6', 'c7', 'c8', 'c9', 'c10'])
    for (const q of needs) expect(!!(q.chart || q.figure || q.code)).toBe(true)
  })
})
