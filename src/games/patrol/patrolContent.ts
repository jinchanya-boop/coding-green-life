import type { WasteCategory } from '../../data/mission1Content'

/*
 * Green Patrol — the maze bonus rounds of Mission 2.
 * Each round practises the thinking skill the student has just learned:
 *   1 Decomposition  — clean the school one zone at a time
 *   2 Pattern        — pollution monsters walk the same loop again and again
 *   3 Abstraction    — the waste bank only cares about the material
 * Round 4 (Algorithm) is RobotRouteGame: program a robot's route.
 *
 * Maze legend: '#' wall · '.' path · 'P' start · 'M' monster start
 *              'G' zone gate (round 1) · 'b' bin alcove · 'K' waste bank · 'T' tote-bag power-up
 */

export const CELL = 40
export const COLS = 21
export const ROWS = 12
export const W = 960
export const H = 540
export const HUD_H = 56
export const OFFSET_X = (W - COLS * CELL) / 2
export const OFFSET_Y = HUD_H + 2

export type RoundNo = 1 | 2 | 3

export interface PatrolItem {
  key: string
  name: string
  cat: WasteCategory
}

export interface RoundDef {
  round: RoundNo
  concept: string
  title: string
  task: string
  rules: string[]
  maze: string[]
  seconds: number
  /** items placed for this round (round 1: one list per zone) */
  items: PatrolItem[][]
  /** round 2: each monster walks a fixed loop of cells [col,row] */
  loops?: [number, number][][]
  monsterSpeed: number
  wrap: { title: string; lines: string[] }
}

/** Bin alcoves from left to right (Thai standard colours) */
export const BIN_CATS: WasteCategory[] = ['organic', 'recycle', 'general', 'hazardous']

/** Rectangular loop through cells (c0,r0) → (c1,r1), clockwise */
function rectLoop(c0: number, r0: number, c1: number, r1: number): [number, number][] {
  const cells: [number, number][] = []
  for (let c = c0; c < c1; c++) cells.push([c, r0])
  for (let r = r0; r < r1; r++) cells.push([c1, r])
  for (let c = c1; c > c0; c--) cells.push([c, r1])
  for (let r = r1; r > r0; r--) cells.push([c0, r])
  return cells
}

export const ROUNDS: Record<RoundNo, RoundDef> = {
  1: {
    round: 1,
    concept: 'Decomposition',
    title: 'ทีละโซน ไม่ลนลาน',
    task: 'เก็บขยะในโรงเรียนให้หมด ทีละโซน แล้วนำไปทิ้งให้ถูกถัง',
    rules: [
      'โรงเรียนแบ่งเป็น 3 โซน: โรงอาหาร → สนาม → อาคารเรียน',
      'เก็บโซนแรกครบ ประตูโซนถัดไปถึงจะเปิด',
      'กระเป๋าใส่ได้ 3 ชิ้น · เดินเข้าถังไหน จะทิ้งเฉพาะขยะประเภทของถังนั้น ที่เหลือเดินไปทิ้งถังอื่นต่อ',
      'ทิ้งถูก +10 ต่อชิ้น · เข้าถังที่ไม่มีขยะประเภทนั้นเลย −5 · ระวังสัตว์ประหลาดมลพิษ!',
    ],
    maze: [
      '#####################',
      '#.....#.......#.....#',
      '#.###.#.##.##.#.###.#',
      '#.....#.......#.....#',
      '#.#.#.#.##.##.#.#.#.#',
      '#..M..#...M...#..M..#',
      '#.###.#.##.##.#.###.#',
      '#T....#.......#....T#',
      '###G######G######G###',
      '#.........P.........#',
      '####b##b#####b##b####',
      '#####################',
    ],
    seconds: 100,
    items: [
      [
        { key: 'cooked_rice', name: 'เศษข้าว', cat: 'organic' },
        { key: 'banana', name: 'เปลือกกล้วย', cat: 'organic' },
        { key: 'canned_food', name: 'กระป๋องอลูมิเนียม', cat: 'recycle' },
        { key: 'candy', name: 'ถุงขนมเคลือบฟอยล์', cat: 'general' },
      ],
      [
        { key: 'fallen_leaf', name: 'ใบไม้แห้ง', cat: 'organic' },
        { key: 'lotion_bottle', name: 'ขวดพลาสติก PET', cat: 'recycle' },
        { key: 'newspaper', name: 'หนังสือพิมพ์', cat: 'recycle' },
        { key: 'candy', name: 'ซองขนมขบเคี้ยว', cat: 'general' },
      ],
      [
        { key: 'page_facing_up', name: 'กระดาษ A4', cat: 'recycle' },
        { key: 'light_bulb', name: 'หลอดไฟเก่า', cat: 'hazardous' },
        { key: 'battery', name: 'ถ่านไฟฉาย', cat: 'hazardous' },
        { key: 'package', name: 'กล่องกระดาษ', cat: 'recycle' },
      ],
    ],
    monsterSpeed: 3.4,
    wrap: {
      title: 'นี่แหละ Decomposition!',
      lines: [
        'งาน "เก็บขยะทั้งโรงเรียน" ดูใหญ่มาก แต่พอแบ่งเป็น 3 โซน แล้วทำทีละโซน งานก็ง่ายขึ้นทันที',
        'โปรแกรมเมอร์ก็แบ่งโปรแกรมใหญ่เป็นส่วนย่อย ๆ แล้วเขียนทีละส่วนแบบนี้เหมือนกัน',
      ],
    },
  },
  2: {
    round: 2,
    concept: 'Pattern Recognition',
    title: 'จับแพทเทิร์นสัตว์ประหลาด',
    task: 'สังเกตว่าสัตว์ประหลาดมลพิษเดินวนอย่างไร แล้วหาจังหวะเก็บขยะไปทิ้งให้ถูกถัง',
    rules: [
      'สัตว์ประหลาดแต่ละตัวเดินวนเส้นทางเดิมซ้ำ ๆ (ดูรอยทางจาง ๆ)',
      'จับแพทเทิร์นได้ = รู้ว่าจะผ่านตอนไหนได้ปลอดภัย',
      'กระเป๋าใส่ได้ 3 ชิ้น · ถังรับเฉพาะขยะประเภทของตัวเอง · ทิ้งถูก +10 · เข้าถังผิด −5',
      'เก็บถุงผ้า 🛍️ แล้วสัตว์ประหลาดจะกลายเป็นอากาศสะอาดชั่วคราว',
    ],
    maze: [
      '#####################',
      '#.........#.........#',
      '#.###.###.#.###.###.#',
      '#...................#',
      '#.###.#.#####.#.###.#',
      '#T....#...P...#....T#',
      '#.###.#.#####.#.###.#',
      '#...................#',
      '#.###.###.#.###.###.#',
      '#.........#.........#',
      '####b##b#####b##b####',
      '#####################',
    ],
    seconds: 90,
    items: [
      [
        { key: 'tangerine', name: 'เปลือกส้ม', cat: 'organic' },
        { key: 'canned_food', name: 'กระป๋องน้ำอัดลม', cat: 'recycle' },
        { key: 'battery', name: 'ถ่านไฟฉาย', cat: 'hazardous' },
        { key: 'candy', name: 'ถุงขนม', cat: 'general' },
        { key: 'newspaper', name: 'หนังสือพิมพ์', cat: 'recycle' },
        { key: 'red_apple', name: 'แกนแอปเปิล', cat: 'organic' },
        { key: 'lotion_bottle', name: 'ขวด PET', cat: 'recycle' },
        { key: 'light_bulb', name: 'หลอดไฟ', cat: 'hazardous' },
        { key: 'leafy_green', name: 'เศษผัก', cat: 'organic' },
        { key: 'package', name: 'กล่องกระดาษ', cat: 'recycle' },
      ],
    ],
    loops: [rectLoop(5, 3, 15, 7), rectLoop(1, 1, 5, 3), rectLoop(15, 7, 19, 9)],
    monsterSpeed: 3.6,
    wrap: {
      title: 'นี่แหละ Pattern Recognition!',
      lines: [
        'สัตว์ประหลาดเดินวนเส้นทางเดิมทุกครั้ง พอเธอจับแพทเทิร์นได้ ก็วางแผนหลบได้ง่ายขึ้น',
        'โปรแกรมเมอร์มองหา "สิ่งที่ซ้ำ" แล้วเขียนเป็นคำสั่งวนซ้ำ (loop) แทนการเขียนซ้ำหลายรอบ',
      ],
    },
  },
  3: {
    round: 3,
    concept: 'Abstraction',
    title: 'ธนาคารขยะสนใจอะไร?',
    task: 'ธนาคารขยะรับซื้อเฉพาะ "ขยะรีไซเคิล" — เก็บเฉพาะของที่ใช่ แล้วนำไปขายที่ธนาคารด้านล่าง',
    rules: [
      'สนใจแค่ "วัสดุ" — ไม่ต้องสนใจสี ลาย หรือยี่ห้อ',
      'ของที่ไม่ใช่ขยะรีไซเคิลคือ "รายละเอียดที่ไม่จำเป็น" ข้ามไปเลย',
      'ขายของที่ใช่ +10 · ขายของที่ธนาคารไม่รับ −5',
      'กระเป๋าใส่ได้ 3 ชิ้น · ระวังสัตว์ประหลาดมลพิษ!',
    ],
    maze: [
      '#####################',
      '#T..................#',
      '#.##.####.#.####.##.#',
      '#.#..#....#....#..#.#',
      '#.#.##.##.#.##.##.#.#',
      '#...M....P....M.....#',
      '#.#.##.##.#.##.##.#.#',
      '#.#..#....#....#..#.#',
      '#.##.####.#.####.##.#',
      '#..................T#',
      '##########K##########',
      '#####################',
    ],
    seconds: 90,
    items: [
      [
        { key: 'lotion_bottle', name: 'ขวด PET สีฟ้าลายการ์ตูน', cat: 'recycle' },
        { key: 'canned_food', name: 'กระป๋องน้ำอัดลมยี่ห้อดัง', cat: 'recycle' },
        { key: 'page_facing_up', name: 'กระดาษเขียนชื่อเพื่อน', cat: 'recycle' },
        { key: 'package', name: 'กล่องพัสดุสีน้ำตาล', cat: 'recycle' },
        { key: 'newspaper', name: 'หนังสือพิมพ์ข่าวกีฬา', cat: 'recycle' },
        { key: 'bottle_with_popping_cork', name: 'ขวดแก้วสีเขียวสวย', cat: 'recycle' },
        { key: 'banana', name: 'เปลือกกล้วยหอมทอง', cat: 'organic' },
        { key: 'fallen_leaf', name: 'ใบไม้สีแดงสวยงาม', cat: 'organic' },
        { key: 'battery', name: 'ถ่านไฟฉายยี่ห้อดัง', cat: 'hazardous' },
        { key: 'candy', name: 'ถุงขนมลายการ์ตูน', cat: 'general' },
        { key: 'cooked_rice', name: 'ข้าวกล่องราคาแพง', cat: 'organic' },
      ],
    ],
    monsterSpeed: 3.5,
    wrap: {
      title: 'นี่แหละ Abstraction!',
      lines: [
        'สี ลาย ยี่ห้อ หรือราคา ไม่ได้ทำให้ของชิ้นนั้นรีไซเคิลได้ สิ่งที่สำคัญมีแค่ "ทำจากวัสดุอะไร"',
        'Abstraction คือการตัดรายละเอียดที่ไม่จำเป็นออก แล้วโฟกัสเฉพาะข้อมูลที่ใช้แก้ปัญหาจริง ๆ',
      ],
    },
  },
}

export const ZONE_NAMES = ['โรงอาหาร', 'สนาม', 'อาคารเรียน']
/** Round-1 zones by column range (inclusive) */
export const ZONE_COLS: [number, number][] = [
  [1, 5],
  [7, 13],
  [15, 19],
]

export const MONSTERS = [
  { name: 'ควันดำ', body: '#4B5563', eye: '#FDE047' },
  { name: 'คราบน้ำมัน', body: '#312E81', eye: '#F472B6' },
  { name: 'ผีถุงพลาสติก', body: '#94A3B8', eye: '#0F172A' },
]

/** Draws a pollution monster (ghost-like blob) in a 64×64 box */
export function drawMonster(ctx: CanvasRenderingContext2D, body: string, eye: string, clean = false) {
  ctx.clearRect(0, 0, 64, 64)
  ctx.save()
  ctx.fillStyle = clean ? '#E0F2FE' : body
  ctx.beginPath()
  ctx.moveTo(8, 58)
  ctx.lineTo(8, 30)
  ctx.arc(32, 30, 24, Math.PI, 0)
  ctx.lineTo(56, 58)
  for (let i = 0; i < 4; i++) {
    const x = 56 - i * 12
    ctx.quadraticCurveTo(x - 3, 48, x - 6, 56)
    ctx.quadraticCurveTo(x - 9, 64, x - 12, 56)
  }
  ctx.closePath()
  ctx.fill()
  if (!clean) {
    // grime spots
    ctx.fillStyle = 'rgba(0,0,0,0.25)'
    ctx.beginPath()
    ctx.arc(20, 44, 4, 0, Math.PI * 2)
    ctx.arc(44, 40, 3, 0, Math.PI * 2)
    ctx.fill()
  }
  // eyes
  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath()
  ctx.ellipse(23, 28, 7, 9, 0, 0, Math.PI * 2)
  ctx.ellipse(41, 28, 7, 9, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = clean ? '#38BDF8' : eye
  ctx.beginPath()
  ctx.arc(25, 30, 4, 0, Math.PI * 2)
  ctx.arc(43, 30, 4, 0, Math.PI * 2)
  ctx.fill()
  if (clean) {
    ctx.strokeStyle = '#0EA5E9'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.arc(32, 40, 7, 0.15 * Math.PI, 0.85 * Math.PI)
    ctx.stroke()
  }
  ctx.restore()
}
