import { expect, it } from 'vitest'
import { runPython } from '../lib/miniPython'
import { LAB_LEVELS } from './codingLab'

const questions = LAB_LEVELS.flatMap((l) => l.challenges).filter((c) => c.type === 'mc')

it('the code in "what does it print" questions really prints the right answer', () => {
  const asks = questions.filter((q) => q.prompt.startsWith('โค้ดนี้แสดงผล'))
  expect(asks).toHaveLength(4)
  for (const q of asks) {
    const r = runPython(q.code!)
    expect(r.error).toBeUndefined()
    expect(r.prints.join(' ')).toBe(q.options[q.correctIndex])
  }
})
it('the buggy code has the bug the question describes', () => {
  const out = (id: string) => runPython(questions.find((q) => q.id === id)!.code!).prints.join(' ')
  expect(out('lab6-1')).toBe('1 2 3 4')
  expect(out('lab6-3')).toBe('0')
})
