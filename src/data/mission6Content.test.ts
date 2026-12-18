import { describe, expect, it } from 'vitest'
import { CODE_CHALLENGES, runProgram, type BlockDef } from './mission6Content'

// Blocks by id from a challenge's pool, in the order given
function pick(challengeId: string, ids: string[]): BlockDef[] {
  const c = CODE_CHALLENGES.find((x) => x.id === challengeId)!
  return ids.map((id) => {
    const b = c.pool.find((p) => p.id === id)
    if (!b) throw new Error(`no block ${id}`)
    return b
  })
}
const data = (id: string) => CODE_CHALLENGES.find((x) => x.id === id)!.dataset

describe('runProgram — correct solutions', () => {
  it('cb1: counts recycle items', () => {
    const r = runProgram(pick('cb1', ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7']), data('cb1'))
    expect(r.error).toBeUndefined()
    expect(r.output).toBe(3)
  })

  it('cb2: counts hazardous items', () => {
    const r = runProgram(pick('cb2', ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7']), data('cb2'))
    expect(r.error).toBeUndefined()
    expect(r.output).toBe(4)
  })

  it('every challenge has a solution that reaches its expected output', () => {
    for (const c of CODE_CHALLENGES) {
      const solution = c.pool.slice(0, 7) // first 7 blocks are the intended program
      expect(runProgram(solution, c.dataset).output).toBe(c.expectedOutput)
    }
  })
})

describe('runProgram — wrong programs must NOT pass', () => {
  it('wrong starting value (SET count = 1) gives a wrong answer', () => {
    const r = runProgram(pick('cb1', ['b8', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7']), data('cb1'))
    expect(r.output).toBe(4)
  })

  it('wrong condition counts the wrong items', () => {
    const r = runProgram(pick('cb2', ['c1', 'c2', 'c8', 'c4', 'c5', 'c6', 'c7']), data('cb2'))
    expect(r.output).toBe(1)
  })

  it('counting without IF counts everything', () => {
    const r = runProgram(pick('cb1', ['b1', 'b2', 'b4', 'b6', 'b7']), data('cb1'))
    expect(r.output).toBe(6)
  })

  it('missing SET (variable never given a starting value) is an error', () => {
    const r = runProgram(pick('cb1', ['b2', 'b3', 'b4', 'b5', 'b6', 'b7']), data('cb1'))
    expect(r.error).toMatch(/SET/)
    expect(r.output).toBeNull()
  })

  it('OUTPUT inside the loop (prints many times) is an error', () => {
    const r = runProgram(pick('cb1', ['b1', 'b2', 'b3', 'b4', 'b5', 'b7', 'b6']), data('cb1'))
    expect(r.error).toMatch(/OUTPUT/)
    expect(r.output).toBeNull()
  })

  it('OUTPUT before the loop shows the starting value', () => {
    const r = runProgram(pick('cb1', ['b1', 'b7', 'b2', 'b3', 'b4', 'b5', 'b6']), data('cb1'))
    expect(r.output).toBe(0)
  })

  it('no OUTPUT at all gives no result', () => {
    const r = runProgram(pick('cb1', ['b1', 'b2', 'b3', 'b4', 'b5', 'b6']), data('cb1'))
    expect(r.output).toBeNull()
  })
})

describe('runProgram — structure errors', () => {
  it('END FOR without FOR EACH', () => {
    expect(runProgram(pick('cb1', ['b1', 'b6', 'b7']), data('cb1')).error).toMatch(/END FOR/)
  })
  it('END IF without IF', () => {
    expect(runProgram(pick('cb1', ['b1', 'b5', 'b7']), data('cb1')).error).toMatch(/END IF/)
  })
  it('FOR EACH that is never closed', () => {
    expect(runProgram(pick('cb1', ['b1', 'b2', 'b4', 'b7']), data('cb1')).error).toMatch(/ปิด/)
  })
  it('END IF and END FOR in the wrong order', () => {
    expect(runProgram(pick('cb1', ['b1', 'b2', 'b3', 'b4', 'b6', 'b5', 'b7']), data('cb1')).error).toBeDefined()
  })
  it('empty program', () => {
    const r = runProgram([], data('cb1'))
    expect(r.error).toBeUndefined()
    expect(r.output).toBeNull()
  })
})
