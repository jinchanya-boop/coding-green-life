import type { WasteCategory } from '../../data/mission1Content'

/** Smart Sorting Factory — Mission 3 bonus game (IF-ELSE / nested IF / PROCESS). */

export const W = 960
export const H = 540

export type LevelNo = 1 | 2 | 3

export interface FactoryItem {
  key: string // Fluent image key
  name: string
  cat: WasteCategory
  green?: boolean
  big?: boolean
}

export type CondId = 'recyclable' | 'organic' | 'hazard' | 'green' | 'big'
export type ProcId = 'wash' | 'flatten' | 'burn' | 'bag'

export const CONDITIONS: Record<CondId, { label: string; short: string; test: (it: FactoryItem) => boolean }> = {
  recyclable: { label: 'รีไซเคิลได้ไหม?', short: 'รีไซเคิลได้?', test: (it) => it.cat === 'recycle' },
  organic: { label: 'ย่อยสลายได้ไหม? (เศษอาหาร/พืช)', short: 'ย่อยสลายได้?', test: (it) => it.cat === 'organic' },
  hazard: { label: 'มีสารอันตรายไหม?', short: 'มีสารอันตราย?', test: (it) => it.cat === 'hazardous' },
  green: { label: 'เป็นสีเขียวไหม?', short: 'สีเขียว?', test: (it) => !!it.green },
  big: { label: 'ชิ้นใหญ่ไหม?', short: 'ชิ้นใหญ่?', test: (it) => !!it.big },
}

export const PROCESSES: Record<ProcId, { label: string; icon: string }> = {
  wash: { label: 'ล้าง/เทให้สะอาด', icon: 'sponge' },
  flatten: { label: 'บีบ/พับให้แบน', icon: 'clamp' },
  burn: { label: 'เผาให้เล็กลง', icon: 'oil_drum' },
  bag: { label: 'ใส่ถุงพลาสติกมัดรวม', icon: 'shopping_bags' },
}

/** The recycle branch must do exactly these steps, in this order (level 3). */
export const RECYCLE_STEPS: ProcId[] = ['wash', 'flatten']

export const BIN_INFO: Record<WasteCategory, { name: string; color: string; dark: string; text: string; icon: string }> = {
  organic: { name: 'ถังเขียว · อินทรีย์', color: '#22C55E', dark: '#15803D', text: '#FFFFFF', icon: 'fallen_leaf' },
  recycle: { name: 'ถังเหลือง · รีไซเคิล', color: '#EAB308', dark: '#A16207', text: '#1F2937', icon: 'recycling_symbol' },
  general: { name: 'ถังน้ำเงิน · ทั่วไป', color: '#2563EB', dark: '#1E40AF', text: '#FFFFFF', icon: 'wastebasket' },
  hazardous: { name: 'ถังแดง · อันตราย', color: '#EF4444', dark: '#B91C1C', text: '#FFFFFF', icon: 'biohazard' },
}

const I = {
  pet: { key: 'lotion_bottle', name: 'ขวดพลาสติก PET', cat: 'recycle' },
  can: { key: 'canned_food', name: 'กระป๋องอลูมิเนียม', cat: 'recycle' },
  glass: { key: 'bottle_with_popping_cork', name: 'ขวดแก้วสีเขียว', cat: 'recycle', green: true },
  box: { key: 'package', name: 'กล่องกระดาษลัง', cat: 'recycle', big: true },
  paper: { key: 'newspaper', name: 'หนังสือพิมพ์', cat: 'recycle', big: true },
  a4: { key: 'page_facing_up', name: 'กระดาษ A4', cat: 'recycle' },
  snack: { key: 'candy', name: 'ซองขนมเคลือบฟอยล์', cat: 'general' },
  cup: { key: 'cup_with_straw', name: 'แก้วชานมเปื้อน + หลอด', cat: 'general' },
  rice: { key: 'cooked_rice', name: 'ข้าวเหลือ', cat: 'organic' },
  peel: { key: 'banana', name: 'เปลือกกล้วย', cat: 'organic' },
  veg: { key: 'leafy_green', name: 'เศษผัก', cat: 'organic', green: true },
  melon: { key: 'watermelon', name: 'เปลือกแตงโม', cat: 'organic', green: true, big: true },
  battery: { key: 'battery', name: 'ถ่านไฟฉาย', cat: 'hazardous' },
  bulb: { key: 'light_bulb', name: 'หลอดไฟเก่า', cat: 'hazardous' },
  pill: { key: 'pill', name: 'ยาหมดอายุ', cat: 'hazardous' },
} satisfies Record<string, FactoryItem>

export interface LevelDef {
  level: LevelNo
  concept: string
  title: string
  story: string
  /** what the finished machine must do, one line per bin (the “spec” the student turns into a flowchart) */
  spec: { bin: WasteCategory; what: string; how: string }[]
  /** number of IF diamonds before the final ELSE */
  ifs: number
  /** level 3: each YES branch has process slots */
  procSlots: number
  conds: CondId[]
  bins: WasteCategory[]
  procs: ProcId[]
  /** items that go through the machine in the test run (order kept) */
  items: FactoryItem[]
  /** a correct flowchart, used for “ดูเฉลย” after 3 failed runs */
  answer: { rows: { cond: CondId; bin: WasteCategory; procs: (ProcId | null)[] }[]; elseBin: WasteCategory }
  rushSeconds: number
  wrap: { title: string; lines: string[] }
}

export const LEVELS: Record<LevelNo, LevelDef> = {
  1: {
    level: 1,
    concept: 'IF-ELSE',
    title: 'เครื่องคัดแยก 2 ทาง',
    story: 'เครื่องรุ่นแรกมีแค่ 2 ถัง ช่วยเลือกคำถาม 1 ข้อให้เครื่องใช้แยกขยะ',
    spec: [
      { bin: 'recycle', what: 'ขยะรีไซเคิล', how: 'ลงถังเหลือง' },
      { bin: 'general', what: 'ขยะที่เหลือทั้งหมด', how: 'ลงถังน้ำเงิน' },
    ],
    ifs: 1,
    procSlots: 0,
    conds: ['green', 'recyclable', 'big'],
    bins: ['recycle', 'general'],
    procs: [],
    items: [I.pet, I.snack, I.glass, I.box, I.cup, I.can, I.paper, I.snack],
    answer: { rows: [{ cond: 'recyclable', bin: 'recycle', procs: [] }], elseBin: 'general' },
    rushSeconds: 40,
    wrap: {
      title: 'นี่แหละ IF-ELSE!',
      lines: [
        'เครื่องถามคำถามเดียว: "รีไซเคิลได้ไหม?" ถ้าใช่ → ถังเหลือง ถ้าไม่ใช่ (ELSE) → ถังน้ำเงิน',
        'สังเกตไหม: "สีเขียว" หรือ "ชิ้นใหญ่" เป็นเงื่อนไขที่ผิด เพราะไม่ได้บอกเลยว่าขยะชิ้นนั้นรีไซเคิลได้หรือไม่',
      ],
    },
  },
  2: {
    level: 2,
    concept: 'IF ซ้อน IF (ELSE IF)',
    title: 'เครื่องคัดแยก 4 ถัง',
    story: 'เครื่องใหม่มี 4 ถัง คำถามข้อเดียวไม่พอแล้ว ถ้าข้อแรกตอบ "ไม่ใช่" ให้ถามข้อถัดไปเรื่อย ๆ',
    spec: [
      { bin: 'organic', what: 'เศษอาหารและพืช', how: 'ลงถังเขียว' },
      { bin: 'recycle', what: 'ขยะรีไซเคิล', how: 'ลงถังเหลือง' },
      { bin: 'hazardous', what: 'ขยะมีสารอันตราย', how: 'ลงถังแดง' },
      { bin: 'general', what: 'ขยะที่เหลือทั้งหมด', how: 'ลงถังน้ำเงิน' },
    ],
    ifs: 3,
    procSlots: 0,
    conds: ['organic', 'green', 'recyclable', 'big', 'hazard'],
    bins: ['organic', 'recycle', 'general', 'hazardous'],
    procs: [],
    items: [I.peel, I.battery, I.glass, I.snack, I.veg, I.can, I.bulb, I.cup, I.melon, I.paper],
    answer: {
      rows: [
        { cond: 'hazard', bin: 'hazardous', procs: [] },
        { cond: 'organic', bin: 'organic', procs: [] },
        { cond: 'recyclable', bin: 'recycle', procs: [] },
      ],
      elseBin: 'general',
    },
    rushSeconds: 45,
    wrap: {
      title: 'นี่แหละ IF ซ้อน IF!',
      lines: [
        'ขยะแต่ละชิ้นจะถูกถามทีละข้อจากบนลงล่าง เจอข้อที่ตอบ "ใช่" ก็ไปถังนั้นเลย ไม่ต้องถามข้อที่เหลือ',
        'ถ้าไม่ใช่ทุกข้อ ก็ตกไปที่ ELSE (ขยะทั่วไป) — ลำดับของ IF สลับกันได้ ขอแค่เงื่อนไขกับถังคู่กันถูก',
      ],
    },
  },
  3: {
    level: 3,
    concept: 'PROCESS (Re-form)',
    title: 'เตรียมขยะก่อนรีไซเคิล',
    story: 'ขยะรีไซเคิลยังเปื้อนและกินที่ ต้องเตรียมให้พร้อมก่อนลงถัง ขั้นตอนเตรียมนี้ใส่ในช่อง PROCESS',
    spec: [
      { bin: 'recycle', what: 'ขยะรีไซเคิล', how: 'ต้องสะอาดและแบนก่อน (ทำอะไรก่อนดีนะ?) แล้วลงถังเหลือง' },
      { bin: 'hazardous', what: 'ขยะมีสารอันตราย', how: 'ลงถังแดงทันที ปล่อยช่อง PROCESS ว่างไว้' },
      { bin: 'general', what: 'ขยะที่เหลือทั้งหมด', how: 'ลงถังน้ำเงินทันที' },
    ],
    ifs: 2,
    procSlots: 2,
    conds: ['recyclable', 'big', 'hazard', 'green'],
    bins: ['recycle', 'general', 'hazardous'],
    procs: ['burn', 'wash', 'bag', 'flatten'],
    items: [I.pet, I.battery, I.can, I.snack, I.glass, I.pill, I.box, I.cup, I.bulb],
    answer: {
      rows: [
        { cond: 'hazard', bin: 'hazardous', procs: [null, null] },
        { cond: 'recyclable', bin: 'recycle', procs: ['wash', 'flatten'] },
      ],
      elseBin: 'general',
    },
    rushSeconds: 45,
    wrap: {
      title: 'นี่แหละ PROCESS!',
      lines: [
        'ขวดและกระป๋องต้องถูก "ประมวลผล" ก่อน: ล้างให้สะอาด → บีบให้แบน ลำดับสำคัญ (บีบก่อนจะล้างข้างในไม่ได้)',
        'Re-form: ขวด PET ที่สะอาดจะถูกหลอมเป็นเส้นใยทำเสื้อ กระป๋องหลอมเป็นกระป๋องใหม่ ส่วนการเผาขยะสร้างมลพิษ ห้ามทำ!',
      ],
    },
  },
}

// ------------------------------------------------------------- flowchart
export interface FlowRow {
  cond: CondId | null
  bin: WasteCategory | null
  procs: (ProcId | null)[]
}
export interface Flow {
  rows: FlowRow[]
  elseBin: WasteCategory | null
}

export function emptyFlow(def: LevelDef): Flow {
  return {
    rows: Array.from({ length: def.ifs }, () => ({ cond: null, bin: null, procs: Array.from({ length: def.procSlots }, () => null) })),
    elseBin: null,
  }
}

export function flowComplete(f: Flow): boolean {
  return f.elseBin !== null && f.rows.every((r) => r.cond !== null && r.bin !== null)
}

export type TraceStep =
  | { at: 'input' }
  | { at: 'cond'; row: number; yes: boolean }
  | { at: 'proc'; row: number; slot: number }
  | { at: 'bin'; row: number | 'else' }

export interface ItemRun {
  item: FactoryItem
  steps: TraceStep[]
  bin: WasteCategory
  ok: boolean
  /** Thai explanation of what went wrong */
  why?: string
}

/** Runs one item through the student's flowchart, exactly like a computer would. */
export function runItem(f: Flow, item: FactoryItem, def: LevelDef): ItemRun {
  const steps: TraceStep[] = [{ at: 'input' }]
  for (let i = 0; i < f.rows.length; i++) {
    const row = f.rows[i]
    const cond = CONDITIONS[row.cond!]
    const yes = cond.test(item)
    steps.push({ at: 'cond', row: i, yes })
    if (!yes) continue
    const procs = row.procs.filter((p): p is ProcId => p !== null)
    row.procs.forEach((p, s) => p && steps.push({ at: 'proc', row: i, slot: s }))
    steps.push({ at: 'bin', row: i })
    const bin = row.bin!
    let why: string | undefined
    if (bin !== item.cat) {
      why = `"${item.name}" ตอบ "ใช่" ที่ IF ข้อ ${i + 1} (${cond.short}) เลยไปลง${BIN_INFO[bin].name} แต่ต้องลง${BIN_INFO[item.cat].name}`
    } else if (def.procSlots > 0) {
      if (procs.includes('burn')) why = 'การเผาขยะทำให้เกิดควันพิษและ PM2.5 — โรงงานรักษ์โลกห้ามเผานะ'
      else if (procs.includes('bag')) why = 'มัดรวมในถุงพลาสติกทำให้คัดแยกยาก และเพิ่มขยะถุงอีก 1 ใบ'
      else if (bin === 'recycle' && procs.join() !== RECYCLE_STEPS.join())
        why =
          procs.length === 0
            ? `"${item.name}" ยังสกปรกและเกะกะ — ทางรีไซเคิลต้องมี PROCESS: ล้าง → บีบให้แบน`
            : `ลำดับ PROCESS ยังไม่ถูก — ต้อง "ล้าง" ก่อน แล้วค่อย "บีบให้แบน" (บีบก่อนจะล้างข้างในไม่ได้)`
      else if (bin !== 'recycle' && procs.length > 0) why = `${BIN_INFO[bin].name} ไม่ต้องมี PROCESS — ขั้นตอนเกินจำเป็นทำให้เครื่องช้าลง`
    }
    return { item, steps, bin, ok: !why, why }
  }
  steps.push({ at: 'bin', row: 'else' })
  const bin = f.elseBin!
  const ok = bin === item.cat
  return {
    item,
    steps,
    bin,
    ok,
    why: ok ? undefined : `"${item.name}" ตอบ "ไม่ใช่" ทุกข้อ เลยตกไปที่ ELSE → ${BIN_INFO[bin].name} แต่ต้องลง${BIN_INFO[item.cat].name}`,
  }
}
