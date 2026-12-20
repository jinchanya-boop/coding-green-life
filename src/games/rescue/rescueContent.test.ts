import { describe, expect, it } from 'vitest'
import { CASES, caseScore, codeWith, simulate } from './rescueContent'

describe('Green City rescue cases', () => {
  for (const c of CASES) {
    it(`${c.id}: buggy code fails, only the right fix works`, () => {
      expect(simulate(c, null).ok).toBe(false)
      const working = c.fixes.filter((f) => simulate(c, f.id).ok).map((f) => f.id)
      expect(working).toEqual([c.correct])
    })
    it(`${c.id}: every run ends, highlights real lines and fails visibly`, () => {
      for (const fix of [null, ...c.fixes.map((f) => f.id)]) {
        const r = simulate(c, fix)
        expect(r.steps.length).toBeLessThan(30)
        for (const s of r.steps) expect(c.lines[s.line]).toBeDefined()
        expect(r.steps.some((s) => s.verdict === 'bad')).toBe(!r.ok)
      }
    })
    it(`${c.id}: innocent lines explain themselves and no fix equals the bug`, () => {
      c.lines.forEach((l, i) => i !== c.bugLine && expect(l.ok).not.toBe(''))
      expect(c.fixes.some((f) => f.text === c.lines[c.bugLine].text)).toBe(false)
      expect(codeWith(c, c.correct)[c.bugLine]).toBe(c.fixes.find((f) => f.id === c.correct)!.text)
    })
  }
  it('scores a clean solve 100 and never drops below 20', () => {
    expect([caseScore(0), caseScore(1), caseScore(20)]).toEqual([100, 85, 20])
  })
})
