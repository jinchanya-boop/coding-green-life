import { describe, expect, it } from 'vitest'
import { mulberry32 } from '../rally/rallyContent'
import { addCatches, cardsFound, nextQuestion, readAlbum, shuffledFamilies, type BossQuestion } from './bossContent'

// Runs the numeric part of a question with its buggy or repaired line.
function loopVisits(q: BossQuestion, fixed: boolean): string {
  const t = q.lines.map((l, i) => (fixed && i === q.bugLine ? q.fixed : l.text))
  let i = Number(t[0].match(/SET i = (\d+)/)![1])
  const [, op, n] = t[1].match(/WHILE i (<=|<) (\d+)/)!
  const seen: number[] = []
  for (let k = 0; k < 40; k++) {
    if (!(op === '<=' ? i <= +n : i < +n)) return seen.join()
    for (const b of t.slice(2, 4)) {
      if (b === 'i = i + 1') i++
      else if (b === 'i = 1') i = 1
      else seen.push(i)
    }
  }
  return 'endless'
}

describe('boss questions', () => {
  const rng = mulberry32(7)
  const order = shuffledFamilies(rng)
  const qs: BossQuestion[] = []
  for (let t = 0; t < 600; t++) qs.push(nextQuestion(t, order, qs.slice(-2).map((q) => q.key), rng))

  it('families take turns and stories do not repeat back to back', () => {
    qs.slice(1).forEach((q, i) => expect(q.key).not.toBe(qs[i].key))
    for (let t = 0; t < 6; t++) expect(qs[t].family).toBe(order[t % 3])
  })
  it('the marked line really is the broken one, and every line is different', () => {
    for (const q of qs) {
      const bad = q.lines[q.bugLine].text
      expect(bad).not.toBe(q.fixed)
      expect(new Set(q.lines.map((l) => l.text)).size).toBe(q.lines.length)
      if (q.family === 'zero') expect(bad).toMatch(/ \+ 0$/)
      if (q.family === 'edge') expect(bad.replace(/ ([<>]) /, ' $1= ')).toBe(q.fixed)
    }
  })
  it('loop programs are wrong before the repair and visit 1..n after it', () => {
    const loops = qs.filter((q) => q.lines[1].text.startsWith('WHILE'))
    expect(loops.length).toBeGreaterThan(50)
    for (const q of loops) {
      const n = Number(q.goal.match(/ถึง (\d+)/)![1])
      const want = Array.from({ length: n }, (_, k) => k + 1).join()
      expect(loopVisits(q, false)).not.toBe(want)
      expect(loopVisits(q, true)).toBe(want)
    }
  })
  it('album keeps the best stars and adds up catches', () => {
    const a = addCatches(readAlbum(undefined), { zero: 1 }, { zero: 3 })
    const b = addCatches(a, { zero: 2, king: 1, loop: 0 }, { zero: 1 })
    expect(b.caught).toEqual({ zero: 3, king: 1 })
    expect(b.stars.zero).toBe(3)
    expect(cardsFound(b)).toBe(2)
  })
})
