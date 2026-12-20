import { describe, expect, it } from 'vitest'
import type { Player } from './classBoard'
import { STAGES, classTree, reviewKeys } from './classTree'

const mates = (n: number, passed: (i: number) => number, className = 'ม.2/1'): Player[] =>
  Array.from({ length: n }, (_, i) => ({ id: className + i, nick: 'x', className, avatar: 'fern', xp: 0, passed: passed(i), score: 0, at: 0, joined: true, lastSeen: 0 }))

describe('class tree', () => {
  it('counts only this class, and everyone in it', () => {
    const t = classTree([...mates(40, (i) => (i < 12 ? 1 : 0)), ...mates(40, () => 7, 'ม.2/2')], 'ม.2/1')
    expect(t).toMatchObject({ water: 12, stage: 1, helpers: 12, left: t.goals[2] - 12 })
  })
  it('starts as a seed and ends only when everybody has passed everything', () => {
    expect(classTree(mates(40, () => 0), 'ม.2/1')).toMatchObject({ stage: 0, left: 12 })
    expect(classTree(mates(40, (i) => (i ? 7 : 6)), 'ม.2/1')).toMatchObject({ stage: STAGES.length - 2, left: 1 })
    expect(classTree(mates(40, () => 7), 'ม.2/1')).toMatchObject({ stage: STAGES.length - 1, left: 0 })
  })
  it('works for tiny and empty classes', () => {
    for (const n of [0, 1, 2]) {
      const t = classTree(mates(n, () => 0), 'ม.2/1')
      expect(t.stage).toBe(0)
      expect(t.left).toBeGreaterThan(0)
    }
    expect(classTree(mates(1, () => 7), 'ม.2/1').stage).toBe(STAGES.length - 1)
  })
  it('review tickets', () => {
    expect([0, 2, 3, 8, 50].map((n) => reviewKeys(n).length)).toEqual([0, 0, 1, 2, 3])
    expect(reviewKeys(6)).toEqual(['review:3', 'review:6'])
  })
})
