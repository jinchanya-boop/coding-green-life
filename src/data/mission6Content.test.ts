import { describe, expect, it } from 'vitest'
import { runPython } from '../lib/miniPython'
import { CODE_CHALLENGES, checkProgram, nextIndent, toSource, type PlacedBlock } from './mission6Content'

const [c1, c2] = CODE_CHALLENGES
const good = ['count = 0', 'for item in waste_list:', '    if item == "recycle":', '        count = count + 1', 'print(count)']
const src = (...lines: string[]) => lines.join('\n')
const err = (source: string) => runPython(source, { waste_list: c1.dataset }).error

// blocks from the pool as [id, indent]
const place = (c: typeof c1, list: [string, number][]): PlacedBlock[] => list.map(([id, indent]) => ({ ...c.pool.find((b) => b.id === id)!, indent }))

describe('Mission 6: programs that must pass', () => {
  it('both challenges can be solved with the blocks', () => {
    expect(checkProgram(toSource(place(c1, [['b1', 0], ['b2', 0], ['b3', 1], ['b4', 2], ['b5', 0]])), c1).passed).toBe(true)
    expect(checkProgram(toSource(place(c2, [['c1', 0], ['c2', 0], ['c3', 1], ['c4', 2], ['c5', 0]])), c2).passed).toBe(true)
  })
  it('other correct ways to write it', () => {
    const ways = [
      src('n=0', "for w in waste_list:", "  if w=='recycle':", '    n += 1', 'print(n)'),
      src('# นับ', 'count = 0', '', 'for i in range(len(waste_list)):', '\tif waste_list[i] == "recycle":', '\t\tcount += 1', 'print("มี", count, "ชิ้น")'),
      src('count = 0', 'for item in waste_list:', '    if item != "recycle":', '        continue', '    count = count + 1', 'print(count)'),
      src('count = 0', 'for item in waste_list:', '    if item == “recycle”: count += 1', 'print(count)'),
    ]
    for (const w of ways) expect(checkProgram(w, c1)).toMatchObject({ passed: true })
  })
})

describe('Mission 6: programs that must NOT pass', () => {
  it('wrong start, +0, wrong kind, no if', () => {
    const swap = (i: number, line: string) => src(...good.map((l, j) => (j === i ? line : l)))
    for (const s of [swap(0, 'count = 1'), swap(3, '        count = count + 0'), swap(2, '    if item == "organic":'), swap(2, '    if True:')]) {
      const r = checkProgram(s, c1)
      expect(r.error).toBeUndefined()
      expect(r.passed).toBe(false)
      expect(r.hint).toBeTruthy()
    }
  })
  it('print left inside the loop or the if', () => {
    expect(checkProgram(src(...good.slice(0, 4), '    print(count)'), c1).hint).toMatch(/6 ครั้ง/)
    expect(checkProgram(src(...good.slice(0, 4), '        print(count)'), c1).hint).toMatch(/3 ครั้ง/)
  })
  it('no print, empty program', () => {
    expect(checkProgram(src(...good.slice(0, 4)), c1).hint).toMatch(/print/)
    expect(checkProgram('', c1).passed).toBe(false)
  })
  it('answer typed in directly', () => {
    expect(checkProgram('print(3)', c1).hint).toMatch(/waste_list/)
  })
})

describe('Python errors are named and explained', () => {
  it.each([
    ['count = count + 1', 'NameError', /count = 0/],
    ['if item == "recycle":\n    count = 1', 'NameError', /for item in waste_list/],
    ['for x in Waste_list:\n    pass', 'NameError', /waste_list/],
    ['Print(1)', 'NameError', /print/],
    ['for x in waste_list\n    pass', 'SyntaxError', /:/],
    ['for x in waste_list:\n    if x = "a":\n        pass', 'SyntaxError', /==/],
    ['for x in waste_list:\nprint(x)', 'IndentationError', /ย่อหน้า/],
    ['x = 1\n    y = 2', 'IndentationError', /ลึกเกินไป/],
    ['if True:\n        x = 1\n    y = 2', 'IndentationError', /ไม่ตรง/],
    ['SET count = 0', 'SyntaxError', /SET/],
    ['OUTPUT count', 'SyntaxError', /print/],
    ['END IF', 'SyntaxError', /END/],
    ['FOR item in waste_list:', 'SyntaxError', /for/],
    ['x = 1\nx++', 'SyntaxError', /\+=/],
    ['print("a', 'SyntaxError', /คำพูด/],
    ['print(1', 'SyntaxError', /วงเล็บ/],
    ['print("a" + 1)', 'TypeError', /str/],
    ['print(1)\nbreak', 'SyntaxError', /ลูป/],
    ['นับ = 0', 'SyntaxError', /ไทย/],
  ])('%s', (source, kind, message) => {
    const e = err(source)
    expect(e?.kind).toBe(kind)
    expect(e?.message).toMatch(message)
  })
  it('reports the right line', () => {
    expect(err(src(...good.slice(0, 4), '', 'print(cont)'))?.line).toBe(6)
  })
  it('an endless loop stops', () => {
    expect(err('while True:\n    pass')?.kind).toBe('วนไม่รู้จบ')
    expect(err('for i in range(999999999):\n    pass')?.kind).toBe('วนไม่รู้จบ')
  })
})

it('keeps the variables of every round', () => {
  const r = runPython(src(...good), { waste_list: c1.dataset })
  expect(r.rounds.map((x) => x.vars.count)).toEqual(['1', '1', '2', '2', '3', '3'])
})

it('new lines are indented like in an editor', () => {
  const [loop, add] = place(c1, [['b2', 0], ['b4', 2]])
  expect(nextIndent(undefined)).toBe(0)
  expect(nextIndent(loop)).toBe(1)
  expect(nextIndent(add)).toBe(2)
})
