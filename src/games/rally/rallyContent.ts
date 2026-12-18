import { WASTE_ITEMS, type WasteCategory, type WasteItem } from '../../data/mission1Content'

// ---------------------------------------------------------------- vehicles
export type VehicleId = 'ev' | 'tuktuk' | 'bike'

export interface Vehicle {
  id: VehicleId
  name: string
  desc: string
  /** px per second */
  speed: number
  /** how quickly it reaches its speed (higher = snappier) */
  grip: number
}

// Stats differ only a little: choosing a vehicle is about style, never about who wins.
export const VEHICLES: Vehicle[] = [
  { id: 'ev', name: 'รถขยะไฟฟ้า', desc: 'สมดุลทุกด้าน ไม่ปล่อยควันเลย', speed: 258, grip: 6 },
  { id: 'tuktuk', name: 'ตุ๊กตุ๊กโซลาร์', desc: 'ออกตัวไว ใช้พลังแสงอาทิตย์', speed: 250, grip: 8.5 },
  { id: 'bike', name: 'จักรยานพ่วง', desc: 'เลี้ยวคล่องที่สุด รักษ์โลกสุดๆ', speed: 244, grip: 11 },
]
export const vehicleById = (id: VehicleId) => VEHICLES.find((v) => v.id === id) ?? VEHICLES[0]

/** One body colour per racer slot (0 = you) */
export const RACER_COLORS = ['#22C55E', '#3B82F6', '#F97316', '#A855F7']

// ------------------------------------------------------------------ tracks
export type TrackId = 'school' | 'market' | 'beach'

export interface Track {
  id: TrackId
  name: string
  desc: string
  /** Fluent picture key for the menu card */
  icon: string
  hazard: 'mosquito' | 'fly' | 'crab'
  hazardName: string
  tip: string
}

export const TRACKS: Track[] = [
  {
    id: 'school',
    name: 'สนามโรงเรียน',
    desc: 'ลู่วิ่งสีแดงรอบสนามหญ้า',
    icon: 'school',
    hazard: 'mosquito',
    hazardName: 'ยุงลาย',
    tip: 'ยุงลายวางไข่ในน้ำขัง เช่น กระป๋อง ขวด ยางรถ ที่ทิ้งไว้ไม่เป็นที่ การเก็บขยะจึงช่วยลดไข้เลือดออกได้',
  },
  {
    id: 'market',
    name: 'ตลาดสด',
    desc: 'ลานตลาดยามเช้า แผงผักผลไม้',
    icon: 'shopping_cart',
    hazard: 'fly',
    hazardName: 'แมลงวัน',
    tip: 'ตลาดสดมีเศษผักผลไม้มาก ถ้าแยกขยะอินทรีย์ไปทำปุ๋ยหมัก แมลงวันจะลดลงและได้ปุ๋ยไปปลูกผักด้วย',
  },
  {
    id: 'beach',
    name: 'ชายหาด',
    desc: 'หาดทรายขาว ระวังปูวิ่งตัดหน้า',
    icon: 'umbrella_on_ground',
    hazard: 'crab',
    hazardName: 'ปูลม',
    tip: 'ขยะพลาสติกบนชายหาดถูกคลื่นพัดลงทะเล เต่าทะเลกินถุงพลาสติกเพราะคิดว่าเป็นแมงกะพรุน',
  },
]
export const trackById = (id: TrackId) => TRACKS.find((t) => t.id === id) ?? TRACKS[0]

// ------------------------------------------------------------- waste items
/** Fluent 3D picture for each mission-1 waste item */
export const ITEM_PICTURE: Record<string, string> = {
  w1: 'tangerine',
  w2: 'lotion_bottle',
  w3: 'battery',
  w4: 'candy',
  w5: 'page_facing_up',
  w6: 'cooked_rice',
  w7: 'light_bulb',
  w8: 'canned_food',
}

export const BIN_ORDER: WasteCategory[] = ['organic', 'recycle', 'general', 'hazardous']
// Thai standard bin colours
export const BIN_INFO: Record<WasteCategory, { color: string; dark: string; text: string; icon: string }> = {
  organic: { color: '#22C55E', dark: '#15803D', text: '#FFFFFF', icon: 'fallen_leaf' },
  recycle: { color: '#EAB308', dark: '#A16207', text: '#1F2937', icon: 'recycling_symbol' },
  general: { color: '#2563EB', dark: '#1E40AF', text: '#FFFFFF', icon: 'wastebasket' },
  hazardous: { color: '#EF4444', dark: '#B91C1C', text: '#FFFFFF', icon: 'biohazard' },
}

// ------------------------------------------------------------------- bots
export interface BotProfile {
  name: string
  vehicle: VehicleId
  /** chance of choosing the right bin */
  skill: number
  /** fraction of the vehicle's top speed */
  pace: number
}
export const BOTS: BotProfile[] = [
  { name: 'บอทฟ้า', vehicle: 'tuktuk', skill: 0.88, pace: 0.8 },
  { name: 'บอทเมฆ', vehicle: 'bike', skill: 0.8, pace: 0.86 },
  { name: 'บอทดาว', vehicle: 'ev', skill: 0.92, pace: 0.74 },
]

/** Each wrong bin adds this many seconds to the race time: accuracy beats speed. */
export const WRONG_PENALTY = 5

// ------------------------------------------------------------ race layout
export const W = 960
export const H = 540
export const ARENA_TOP = 64
export const BIN_TOP = 428
export const BIN_MARGIN = 16
export const BIN_W = (W - BIN_MARGIN * 5) / 4
export const binRect = (i: number) => ({ x: BIN_MARGIN + i * (BIN_W + BIN_MARGIN), y: BIN_TOP, w: BIN_W, h: H - BIN_TOP - 10 })
export const startSpot = (slot: number) => ({ x: W / 2 - 150 + slot * 100, y: BIN_TOP - 40 })

/** Small deterministic RNG so every racer (and every computer) gets the same race. */
export function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface RacePlan {
  order: WasteItem[]
  spots: { x: number; y: number }[]
}

/** Same items, same order, same places for everybody in the race. */
export function makeRacePlan(seed: number): RacePlan {
  const rnd = mulberry32(seed)
  const order = [...WASTE_ITEMS]
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  const spots = order.map(() => ({ x: 90 + rnd() * (W - 180), y: ARENA_TOP + 50 + rnd() * (BIN_TOP - ARENA_TOP - 130) }))
  return { order, spots }
}

// ------------------------------------------------------------- bot timing
interface Seg {
  t0: number
  t1: number
  from: { x: number; y: number }
  to: { x: number; y: number }
  /** item index the bot is working on, and whether it is carrying it */
  item: number
  carrying: boolean
}
export interface BotRun {
  segs: Seg[]
  wrong: number
  /** race time in seconds incl. penalties */
  finish: number
}

/**
 * A bot's whole race is worked out in advance from the seed, so every
 * computer in a live race sees the bots in the same place at the same time.
 */
export function planBot(plan: RacePlan, slot: number, bot: BotProfile, seed: number): BotRun {
  const rnd = mulberry32(seed * 31 + slot * 977)
  const speed = vehicleById(bot.vehicle).speed * bot.pace
  const segs: Seg[] = []
  let pos = startSpot(slot)
  let t = 0.6 + rnd() * 0.5 // reaction time at the start
  let wrong = 0
  const go = (to: { x: number; y: number }, item: number, carrying: boolean) => {
    const d = Math.hypot(to.x - pos.x, to.y - pos.y)
    const dur = d / (speed * (0.9 + rnd() * 0.2))
    segs.push({ t0: t, t1: t + dur, from: pos, to, item, carrying })
    t += dur + 0.2 + rnd() * 0.35
    pos = to
  }
  plan.order.forEach((item, i) => {
    go(plan.spots[i], i, false)
    const right = BIN_ORDER.indexOf(item.correct)
    let bin = right
    if (rnd() > bot.skill) {
      bin = (right + 1 + Math.floor(rnd() * 3)) % 4
      wrong++
    }
    const r = binRect(bin)
    go({ x: r.x + r.w / 2 + (rnd() - 0.5) * 60, y: r.y + 24 }, i, true)
  })
  return { segs, wrong, finish: t + wrong * WRONG_PENALTY }
}

/** Where a bot is at race time t (seconds). */
export function botStateAt(run: BotRun, slot: number, t: number) {
  const segs = run.segs
  if (t <= 0 || segs.length === 0) return { ...startSpot(slot), rot: -Math.PI / 2, done: 0, carrying: false, moving: false }
  let seg = segs[segs.length - 1]
  for (const s of segs) {
    if (t < s.t1) {
      seg = s
      break
    }
  }
  const done = segs.filter((s) => s.carrying && t >= s.t1).length
  const rot = Math.atan2(seg.to.y - seg.from.y, seg.to.x - seg.from.x)
  if (t < seg.t0) return { ...seg.from, rot, done, carrying: seg.carrying, moving: false }
  if (t >= seg.t1) return { ...seg.to, rot, done, carrying: false, moving: false }
  const k = (t - seg.t0) / (seg.t1 - seg.t0)
  const e = k * k * (3 - 2 * k)
  const wob = Math.sin(k * Math.PI) * 14 * Math.sin(slot + seg.t0)
  const nx = -Math.sin(rot)
  const ny = Math.cos(rot)
  return {
    x: seg.from.x + (seg.to.x - seg.from.x) * e + nx * wob,
    y: seg.from.y + (seg.to.y - seg.from.y) * e + ny * wob,
    rot,
    done,
    carrying: seg.carrying,
    moving: true,
  }
}

// ----------------------------------------------------------- vehicle art
/**
 * Draws a top-down vehicle facing right, centred in a 96×64 box.
 * Shared by the menu preview (plain canvas) and the game (Phaser canvas texture).
 */
export function drawVehicle(ctx: CanvasRenderingContext2D, type: VehicleId, color: string) {
  ctx.save()
  ctx.clearRect(0, 0, 96, 64)
  const rr = (x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string) => {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fillStyle = fill
    ctx.fill()
    if (stroke) {
      ctx.lineWidth = 2
      ctx.strokeStyle = stroke
      ctx.stroke()
    }
  }
  const wheel = (x: number, y: number, w = 14, h = 7) => rr(x, y, w, h, 3, '#1F2937')
  // soft shadow
  ctx.fillStyle = 'rgba(0,0,0,0.22)'
  ctx.beginPath()
  ctx.ellipse(50, 36, 42, 22, 0, 0, Math.PI * 2)
  ctx.fill()

  if (type === 'ev') {
    wheel(14, 9)
    wheel(14, 48)
    wheel(62, 9)
    wheel(62, 48)
    rr(8, 13, 58, 38, 7, color, '#0F2A24') // cargo box
    ctx.fillStyle = 'rgba(255,255,255,0.22)'
    ctx.fillRect(12, 17, 50, 6)
    // recycle stripe + lightning bolt
    ctx.fillStyle = '#FDE047'
    ctx.beginPath()
    ctx.moveTo(40, 20)
    ctx.lineTo(30, 34)
    ctx.lineTo(37, 34)
    ctx.lineTo(33, 45)
    ctx.lineTo(45, 29)
    ctx.lineTo(38, 29)
    ctx.closePath()
    ctx.fill()
    rr(66, 15, 22, 34, 8, '#F8FAFC', '#0F2A24') // cab
    rr(78, 18, 8, 28, 3, '#7DD3FC') // windscreen
  } else if (type === 'tuktuk') {
    wheel(14, 8)
    wheel(14, 49)
    wheel(70, 28, 14, 8)
    rr(10, 12, 62, 40, 14, color, '#0F2A24') // body
    rr(16, 15, 44, 34, 6, '#0F172A') // solar roof
    ctx.strokeStyle = '#38BDF8'
    ctx.lineWidth = 1.5
    for (let i = 0; i < 4; i++) {
      ctx.beginPath()
      ctx.moveTo(16 + i * 11, 15)
      ctx.lineTo(16 + i * 11, 49)
      ctx.stroke()
    }
    ctx.beginPath()
    ctx.moveTo(16, 32)
    ctx.lineTo(60, 32)
    ctx.stroke()
    rr(70, 22, 18, 20, 9, color, '#0F2A24') // nose
    rr(64, 20, 6, 24, 2, '#7DD3FC')
  } else {
    // cargo bike: trailer box behind, rider in front
    rr(6, 14, 38, 36, 6, color, '#0F2A24')
    ctx.fillStyle = 'rgba(255,255,255,0.25)'
    ctx.fillRect(10, 18, 30, 5)
    wheel(16, 8, 14, 6)
    wheel(16, 50, 14, 6)
    ctx.strokeStyle = '#334155'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(44, 32)
    ctx.lineTo(86, 32)
    ctx.stroke()
    wheel(52, 29, 12, 6)
    wheel(78, 29, 12, 6)
    ctx.fillStyle = '#FDBA74'
    ctx.beginPath()
    ctx.arc(66, 32, 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(66, 32, 5, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}
