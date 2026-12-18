// Bin colours follow the Thai standard: green organic · yellow recycle · blue general · red hazardous.
// Content for the M1 reward game "Green Runner". Pure data — no Phaser here,
// so it can be unit-tested and edited by the teacher without touching game code.

export type RunnerCategory = 'recycle' | 'organic' | 'hazardous'

export const CATEGORY_INFO: Record<RunnerCategory, { label: string; color: number; css: string; icon: string }> = {
  recycle: { label: 'ขยะรีไซเคิล', color: 0xeab308, css: '#EAB308', icon: 'recycling_symbol' },
  organic: { label: 'ขยะอินทรีย์', color: 0x22c55e, css: '#22C55E', icon: 'fallen_leaf' },
  hazardous: { label: 'ขยะอันตราย', color: 0xef4444, css: '#EF4444', icon: 'biohazard' },
}

export interface RunnerItem {
  /** texture key = file name in src/assets/games/fluent (without .png) */
  key: string
  name: string
  category: RunnerCategory
}

export const RUNNER_ITEMS: RunnerItem[] = [
  { key: 'cup_with_straw', name: 'แก้วพลาสติก', category: 'recycle' },
  { key: 'canned_food', name: 'กระป๋อง', category: 'recycle' },
  { key: 'beverage_box', name: 'กล่องนม/น้ำผลไม้', category: 'recycle' },
  { key: 'newspaper', name: 'หนังสือพิมพ์', category: 'recycle' },
  { key: 'package', name: 'กล่องกระดาษ', category: 'recycle' },
  { key: 'bottle_with_popping_cork', name: 'ขวดแก้ว', category: 'recycle' },
  { key: 'banana', name: 'เปลือกกล้วย', category: 'organic' },
  { key: 'red_apple', name: 'แกนแอปเปิล', category: 'organic' },
  { key: 'leafy_green', name: 'เศษผัก', category: 'organic' },
  { key: 'tangerine', name: 'เปลือกส้ม', category: 'organic' },
  { key: 'watermelon', name: 'เปลือกแตงโม', category: 'organic' },
  { key: 'battery', name: 'ถ่านไฟฉาย', category: 'hazardous' },
  { key: 'light_bulb', name: 'หลอดไฟ', category: 'hazardous' },
]

/** Asked by Coach Code when the runner falls — answer right to keep running (once per run). */
export interface RunnerQuiz {
  q: string
  options: string[]
  answer: number
  explain: string
}

export const RUNNER_QUIZ: RunnerQuiz[] = [
  {
    q: 'ถ่านไฟฉายที่ใช้หมดแล้ว ควรทิ้งลงถังสีอะไร?',
    options: ['ถังสีเขียว (อินทรีย์)', 'ถังสีแดง (อันตราย)', 'ถังสีน้ำเงิน (ทั่วไป)'],
    answer: 1,
    explain: 'ถ่านไฟฉายมีโลหะหนักและสารเคมี ต้องทิ้งถังขยะอันตราย (สีแดง) เพื่อไม่ให้ปนเปื้อนดินและน้ำ',
  },
  {
    q: 'ก่อนทิ้งขวดพลาสติกลงถังรีไซเคิล ควรทำอย่างไร?',
    options: ['เทน้ำออกให้หมดและบีบให้แบน', 'ทิ้งทั้งที่มีน้ำเหลืออยู่', 'ใส่ถุงรวมกับเศษอาหาร'],
    answer: 0,
    explain: 'ขวดที่สะอาดและแห้งนำไปรีไซเคิลได้ดีกว่า การบีบให้แบนช่วยประหยัดพื้นที่ในถังด้วย',
  },
  {
    q: 'เปลือกผลไม้และเศษผัก นำไปทำอะไรได้ดีที่สุด?',
    options: ['เผาทิ้ง', 'ทำปุ๋ยหมัก', 'ทิ้งรวมกับขวดพลาสติก'],
    answer: 1,
    explain: 'ขยะอินทรีย์ย่อยสลายได้ นำไปหมักเป็นปุ๋ยบำรุงต้นไม้ ช่วยลดขยะที่ต้องนำไปฝังกลบ',
  },
  {
    q: 'ข้อใดเป็นขยะรีไซเคิลทั้งหมด?',
    options: ['กระป๋อง กล่องกระดาษ ขวดแก้ว', 'เปลือกกล้วย ถ่านไฟฉาย กระดาษ', 'หลอดไฟ เศษอาหาร กระป๋อง'],
    answer: 0,
    explain: 'โลหะ กระดาษ และแก้ว นำกลับไปผลิตใหม่ได้ จึงเป็นขยะรีไซเคิล',
  },
  {
    q: 'ในเกมนี้ ระบบตัดสินว่าเก็บ "ถูก" หรือ "ผิด" ด้วยหลักการใดในการเขียนโปรแกรม?',
    options: ['การวนซ้ำ (Loop)', 'เงื่อนไข IF: ถ้าประเภทตรงภารกิจ → ได้คะแนน', 'การสุ่มตัวเลข'],
    answer: 1,
    explain: 'IF ประเภทขยะ == ภารกิจตอนนี้ THEN +คะแนน ELSE เสียคอมโบ — นี่คือเงื่อนไขแบบเดียวกับที่เราจะเขียนใน M3 และ M6',
  },
  {
    q: 'นักสืบอยากรู้ว่าโรงเรียนมีขยะประเภทไหนมากที่สุด ควรทำอะไรก่อน?',
    options: ['เดาเอาเองจากความรู้สึก', 'เก็บข้อมูลจริงแล้วนับแยกประเภท', 'ถามเพื่อนแค่คนเดียว'],
    answer: 1,
    explain: 'ข้อมูล (Data) คือหลักฐาน — เก็บและนับก่อน แล้วค่อยสรุป นี่คือขั้น Gathering ของภารกิจ M1',
  },
]

/** Shown between rounds and on the result screen. */
export const RUNNER_TIPS: string[] = [
  'ขวดพลาสติก 1 ใบใช้เวลาย่อยสลายนานกว่า 450 ปี — รีไซเคิลได้ อย่าทิ้งปน',
  'กระป๋องอะลูมิเนียมรีไซเคิลแล้วกลับมาเป็นกระป๋องใหม่ได้ภายในเวลาราว 2 เดือน',
  'ขยะในประเทศไทยกว่าครึ่งเป็นขยะอินทรีย์ — ถ้าแยกไปทำปุ๋ย ขยะจะลดลงมาก',
  'ถ่านไฟฉาย 1 ก้อน ถ้าทิ้งปนดิน อาจทำให้ดินและน้ำใต้ดินปนเปื้อนสารพิษ',
  'การแยกขยะคือการเขียนโปรแกรมในชีวิตจริง: IF ประเภท == รีไซเคิล THEN ถังสีเหลือง',
  'ฮีโร่มีวินัย: แยกขยะทุกวัน แม้ไม่มีใครเห็น',
]
