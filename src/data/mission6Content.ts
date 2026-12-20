import { runPython, type PyResult } from '../lib/miniPython'

export type BlockKind = 'var' | 'loop' | 'if' | 'add' | 'print'

export interface BlockDef {
  id: string
  kind: BlockKind
  code: string
}

/** A block placed in the program, with its indentation level (1 level = 4 spaces) */
export interface PlacedBlock extends BlockDef {
  indent: number
}

export interface CodeChallenge {
  id: string
  title: string
  storySetup: string
  /** what the program has to print, in words */
  task: string
  /** the kind of waste being counted */
  target: string
  dataset: string[]
  /** a second list, so print(3) or a wrong condition that happens to fit does not pass */
  secondDataset: string[]
  pool: BlockDef[]
}

export const CODE_CHALLENGES: CodeChallenge[] = [
  {
    id: 'cb1',
    title: 'นับขยะรีไซเคิล',
    storySetup: 'วันนี้เก็บขยะมาได้ 6 ชิ้น อยู่ในรายการ waste_list ช่วยเขียนโปรแกรมนับว่ามีขยะรีไซเคิล (recycle) กี่ชิ้น',
    task: 'แสดงจำนวนขยะรีไซเคิลออกมาเป็นตัวเลข 1 ครั้ง',
    target: 'recycle',
    dataset: ['recycle', 'organic', 'recycle', 'general', 'recycle', 'hazardous'],
    secondDataset: ['organic', 'recycle', 'recycle', 'recycle', 'general', 'recycle', 'recycle'],
    pool: [
      { id: 'b1', kind: 'var', code: 'count = 0' },
      { id: 'b2', kind: 'loop', code: 'for item in waste_list:' },
      { id: 'b3', kind: 'if', code: 'if item == "recycle":' },
      { id: 'b4', kind: 'add', code: 'count = count + 1' },
      { id: 'b5', kind: 'print', code: 'print(count)' },
      // distractors
      { id: 'b6', kind: 'var', code: 'count = 1' },
      { id: 'b7', kind: 'add', code: 'count = count + 0' },
    ],
  },
  {
    id: 'cb2',
    title: 'นับขยะอันตราย',
    storySetup: 'ขยะอันตราย (hazardous) ต้องแยกทิ้งเป็นพิเศษ ช่วยเขียนโปรแกรมนับว่าใน waste_list มีขยะอันตรายกี่ชิ้น จะได้แจ้งเตือนถูก',
    task: 'แสดงจำนวนขยะอันตรายออกมาเป็นตัวเลข 1 ครั้ง',
    target: 'hazardous',
    dataset: ['hazardous', 'organic', 'recycle', 'hazardous', 'general', 'hazardous', 'hazardous'],
    secondDataset: ['recycle', 'hazardous', 'organic', 'hazardous', 'recycle', 'recycle'],
    pool: [
      { id: 'c1', kind: 'var', code: 'danger = 0' },
      { id: 'c2', kind: 'loop', code: 'for item in waste_list:' },
      { id: 'c3', kind: 'if', code: 'if item == "hazardous":' },
      { id: 'c4', kind: 'add', code: 'danger = danger + 1' },
      { id: 'c5', kind: 'print', code: 'print(danger)' },
      // distractors
      { id: 'c6', kind: 'if', code: 'if item == "recycle":' },
      { id: 'c7', kind: 'var', code: 'danger = 1' },
    ],
  },
]

export function toSource(blocks: PlacedBlock[]): string {
  return blocks.map((b) => '    '.repeat(b.indent) + b.code).join('\n')
}

/** Like a code editor: one level deeper after a line ending in ":", otherwise the same as the line above */
export function nextIndent(above: PlacedBlock | undefined): number {
  return above ? above.indent + (above.code.endsWith(':') ? 1 : 0) : 0
}

export interface CheckResult extends PyResult {
  passed: boolean
  /** what to tell the student when the program ran but is not right yet */
  hint?: string
}

const countOf = (data: string[], target: string) => data.filter((d) => d === target).length
// print(count) and print("มี", count, "ชิ้น") are both fine
const shows = (line: string, n: number) => {
  const nums = line.match(/-?\d+/g)
  return nums?.length === 1 && Number(nums[0]) === n
}

export function checkProgram(source: string, c: CodeChallenge): CheckResult {
  const run = runPython(source, { waste_list: c.dataset })
  if (run.error) return { ...run, passed: false }
  const fail = (hint: string) => ({ ...run, passed: false, hint })
  if (run.prints.length === 0) return fail('โปรแกรมรันจบแล้ว แต่ไม่ได้แสดงอะไรเลย ลองใช้ print( ) แสดงค่าที่นับได้ และเช็กว่า print ไม่ได้อยู่ในเงื่อนไขที่ไม่เคยเป็นจริง')
  if (run.prints.length > 1)
    return fail(`print ทำงานไป ${run.prints.length} ครั้ง เพราะอยู่ในลูป for ลองเลื่อน print ให้ชิดซ้าย จะได้แสดงครั้งเดียวตอนนับเสร็จ`)
  if (!shows(run.prints[0], countOf(c.dataset, c.target)))
    return fail(`แสดงผล ${run.prints[0] || 'ว่างเปล่า'} แต่ยังไม่ใช่จำนวน ${c.target} ใน waste_list ลองดูตารางทีละรอบว่าค่าเริ่มผิดตรงไหน`)
  const again = runPython(source, { waste_list: c.secondDataset })
  if (again.error || again.prints.length !== 1 || !shows(again.prints[0], countOf(c.secondDataset, c.target)))
    return fail('ตัวเลขถูกสำหรับวันนี้ แต่พอลองกับขยะของวันพรุ่งนี้แล้วนับผิด โปรแกรมต้องนับจาก waste_list จริง ๆ ไม่ใช่ใส่คำตอบไว้เลย')
  return { ...run, passed: true }
}
