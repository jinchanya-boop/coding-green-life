/**
 * Green Game Lab (Mission 5) — a tiny game engine whose RULES are chosen by the
 * student. Pure logic, no drawing: the same simulation runs the student's own
 * play, the demo autopilot and the three play-testers.
 */

import { preparePython, type PyError } from '../../lib/miniPython'
import { applyCode, type ItemSet } from '../creator/gameCode'

export const GW = 640
export const GH = 560
export const PLAYER_Y = GH - 62
const CATCH_R = 46

export type ThemeId = 'water' | 'power' | 'morning'
export type RuleId = 'good' | 'bad' | 'combo' | 'level'
export type Rules = Record<RuleId, string | null>
export const NO_RULES: Rules = { good: null, bad: null, combo: null, level: null }
export const RIGHT_RULES: Rules = { good: 'plus', bad: 'hurt', combo: 'five', level: 'steps' }

export interface GameConfig {
  theme: ThemeId
  rules: Rules
  speed: number // 1–5
  lives: number // 1–5
  seconds: number
  /** Mission 7: the student's own Python, run on every touch instead of `rules` */
  code?: string
  /** Mission 7: the student's own things, 3 good and 3 bad */
  items?: ItemSet
}

/** 3×3 rooms of the "power" theme */
export const ROOM = { cols: 3, rows: 3, x0: 92, y0: 92, w: 152, h: 142 }
export const roomCentre = (cell: number) => ({
  x: ROOM.x0 + ROOM.w * ((cell % ROOM.cols) + 0.5),
  y: ROOM.y0 + ROOM.h * (Math.floor(cell / ROOM.cols) + 0.5),
})
export function roomAt(x: number, y: number): number | null {
  const c = Math.floor((x - ROOM.x0) / ROOM.w)
  const r = Math.floor((y - ROOM.y0) / ROOM.h)
  return c >= 0 && c < ROOM.cols && r >= 0 && r < ROOM.rows ? r * ROOM.cols + c : null
}

export interface Thing {
  id: number
  good: boolean
  /** which picture of the theme to use */
  pic: number
  x: number
  y: number
  /** rooms only */
  cell: number
  born: number
  ttl: number
  /** a tester's decision for this thing: true = they get it wrong */
  fumble?: boolean
}
export interface GameEvent {
  t: number
  kind: 'good' | 'bad' | 'power' | 'level' | 'over' | 'blast'
  x: number
  y: number
  /** what the student's rule did, e.g. "score 10 → 20"; null = no rule, nothing happened */
  did: string | null
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
export const fallSpeed = (speed: number) => 105 + 36 * speed
export const roomTime = (speed: number) => Math.max(0.85, 3.1 - 0.24 * speed)
export const spawnGap = (speed: number) => Math.max(0.36, 1.12 - 0.08 * speed)
export const MAX_SPEED = 10
const POWER_SECONDS = 5
/** finished games: the player may shoot the bad things that fall */
export const SHOT_SPEED = 760
export const SHOT_GAP = 0.28
export const SHOT_POINTS = 5
export interface Shot {
  x: number
  y: number
}

export class GameSim {
  t = 0
  score = 0
  life: number
  combo = 0
  power = 0
  speed: number
  level = 1
  px = GW / 2
  hits = 0
  /** how many times a life was lost */
  lost = 0
  /** the student's code stopped with this error */
  codeError: PyError | null = null
  catches = 0
  things: Thing[] = []
  shots: Shot[] = []
  /** bad things destroyed by a shot */
  blasted = 0
  private shotWait = 0
  over = false
  /** events since the last drain() */
  events: GameEvent[] = []
  private nextSpawn = 0.3
  private ids = 0
  private sinceGood = 0
  private lastLane = -1
  readonly cfg: GameConfig
  private readonly rng: () => number
  private readonly program: ReturnType<typeof preparePython> | null

  constructor(cfg: GameConfig, rng: () => number = Math.random) {
    this.cfg = cfg
    this.rng = rng
    this.life = cfg.lives
    this.speed = cfg.speed
    this.program = cfg.code === undefined ? null : preparePython(cfg.code)
  }
  get tapping() {
    return this.cfg.theme === 'power'
  }
  get left() {
    return Math.max(0, this.cfg.seconds - this.t)
  }
  drain(): GameEvent[] {
    const e = this.events
    this.events = []
    return e
  }

  moveTo(x: number, dt: number, maxSpeed = 1500) {
    const d = clamp(x, 34, GW - 34) - this.px
    this.px += clamp(d, -maxSpeed * dt, maxSpeed * dt)
  }
  /** Fires one shot up from the player, if the last one was long enough ago. */
  shoot(): boolean {
    if (this.over || this.tapping || this.shotWait > 0) return false
    this.shots.push({ x: this.px, y: PLAYER_Y - 44 })
    this.shotWait = SHOT_GAP
    return true
  }
  /** power theme: switch a room's light off */
  tap(cell: number) {
    if (this.over) return
    const i = this.things.findIndex((o) => o.cell === cell)
    if (i < 0) return
    const [o] = this.things.splice(i, 1)
    this.touch(o)
  }

  step(dt: number) {
    if (this.over) return
    this.t += dt
    this.power = Math.max(0, this.power - dt)
    if (this.t >= this.cfg.seconds) return this.end()
    this.nextSpawn -= dt
    if (this.nextSpawn <= 0) {
      this.spawn()
      this.nextSpawn += spawnGap(this.speed)
    }
    if (this.tapping) {
      this.things = this.things.filter((o) => this.t - o.born < o.ttl)
      return
    }
    this.shotWait = Math.max(0, this.shotWait - dt)
    this.moveShots(dt)
    const v = fallSpeed(this.speed)
    const keep: Thing[] = []
    const got: Thing[] = []
    for (const o of this.things) {
      o.y += v * dt
      if (Math.abs(o.y - PLAYER_Y) < 34 && Math.abs(o.x - this.px) < CATCH_R) got.push(o)
      else if (o.y < GH + 30) keep.push(o)
    }
    this.things = keep
    for (const o of got) if (!this.over) this.touch(o)
  }

  /** Shots fly up; one that meets a bad thing destroys it. Good things let shots pass. */
  private moveShots(dt: number) {
    if (!this.shots.length) return
    const left: Shot[] = []
    for (const s of this.shots) {
      s.y -= SHOT_SPEED * dt
      const i = this.things.findIndex((o) => !o.good && Math.abs(o.x - s.x) < 32 && Math.abs(o.y - s.y) < 36)
      if (i >= 0) {
        const [o] = this.things.splice(i, 1)
        const before = this.score
        this.score += SHOT_POINTS
        this.blasted++
        this.emit('blast', o.x, o.y, `💥 score ${before} → ${this.score}`)
      } else if (s.y > -30) left.push(s)
    }
    this.shots = left
  }

  private spawn() {
    // never more than two bad things in a row
    const good = this.sinceGood >= 2 || this.rng() < 0.6
    this.sinceGood = good ? 0 : this.sinceGood + 1
    const base = { id: ++this.ids, good, pic: Math.floor(this.rng() * 3), born: this.t }
    if (this.tapping) {
      const free = Array.from({ length: ROOM.cols * ROOM.rows }, (_, k) => k).filter((k) => !this.things.some((o) => o.cell === k))
      if (!free.length) return
      const cell = free[Math.floor(this.rng() * free.length)]
      this.things.push({ ...base, cell, ...roomCentre(cell), ttl: roomTime(this.speed) })
      return
    }
    let lane = Math.floor(this.rng() * 5)
    if (lane === this.lastLane) lane = (lane + 1 + Math.floor(this.rng() * 4)) % 5
    this.lastLane = lane
    this.things.push({ ...base, cell: -1, x: 72 + lane * 124, y: -30, ttl: 99 })
  }

  private emit(kind: GameEvent['kind'], x: number, y: number, did: string | null) {
    this.events.push({ t: this.t, kind, x, y, did })
  }

  private touchByCode(o: Thing) {
    const kind = o.good ? 'good' : 'bad'
    if (o.good) this.catches++
    else this.hits++
    if (!o.good && this.power > 0) return this.emit('bad', o.x, o.y, 'มีพลังเขียวป้องกันอยู่')
    const was = { score: this.score, life: this.life, combo: this.combo, power: Math.ceil(this.power), speed: this.speed }
    const r = applyCode(this.program!, was, kind, this.cfg.items![kind][o.pic].code)
    if (r.error) {
      this.codeError = r.error
      return this.emit(kind, o.x, o.y, `โค้ดหยุดที่บรรทัด ${r.error.line}`)
    }
    const now = r.state
    this.score = now.score
    this.combo = now.combo
    this.life = now.life
    this.speed = now.speed
    if (now.power !== was.power) this.power = now.power
    if (now.life < was.life) this.lost++
    const diff = (['life', 'score'] as const).filter((k) => now[k] !== was[k]).map((k) => `${k} ${was[k]} → ${now[k]}`)
    this.emit(kind, o.x, o.y, r.say ?? (diff.join('  ') || null))
    if (now.power > was.power && !was.power) this.emit('power', o.x, o.y, 'power → ON')
    if (now.speed !== was.speed) this.emit('level', o.x, o.y, `speed ${was.speed} → ${now.speed}`)
    if (this.life <= 0) this.end()
  }

  private touch(o: Thing) {
    if (this.program) return this.touchByCode(o)
    const r = this.cfg.rules
    if (o.good) {
      this.catches++
      this.combo++
      const before = this.score
      const gain = this.power > 0 ? 20 : 10
      if (r.good === 'plus') this.score += gain
      else if (r.good === 'minus') this.score -= gain
      else if (r.good === 'set') this.score = 10
      this.emit('good', o.x, o.y, r.good ? `score ${before} → ${this.score}` : null)
      this.checkLevel(o)
    } else {
      this.hits++
      this.combo = 0
      if (this.power > 0) this.emit('bad', o.x, o.y, 'มีพลังเขียวป้องกันอยู่')
      else if (r.bad === 'hurt') {
        this.life--
        this.lost++
        this.emit('bad', o.x, o.y, `life ${this.life + 1} → ${this.life}`)
        if (this.life <= 0) return this.end()
      } else if (r.bad === 'heal') {
        this.life++
        this.emit('bad', o.x, o.y, `life ${this.life - 1} → ${this.life}`)
      } else if (r.bad === 'bonus') {
        this.score += 10
        this.emit('bad', o.x, o.y, `score ${this.score - 10} → ${this.score}`)
      } else this.emit('bad', o.x, o.y, null)
    }
    this.checkPower(o)
  }
  private checkPower(o: Thing) {
    const r = this.cfg.rules.combo
    const on = r === 'five' ? this.combo >= 5 : r === 'less' ? this.combo <= 5 : r === 'score' ? this.score >= 5 : false
    if (!on) return
    if (this.power <= 0) this.emit('power', o.x, o.y, 'power → ON')
    this.power = POWER_SECONDS
    if (r === 'five') this.combo = 0
  }
  private checkLevel(o: Thing) {
    const r = this.cfg.rules.level
    const before = this.speed
    if (r === 'every') this.speed++
    else if (r && this.score >= this.level * 100) {
      this.level = Math.floor(this.score / 100) + 1
      this.speed += r === 'steps' ? 1 : -1
    }
    this.speed = clamp(this.speed, r === 'slow' ? -2 : 1, r === 'every' ? 24 : MAX_SPEED)
    if (this.speed !== before) this.emit('level', o.x, o.y, `speed ${before} → ${this.speed}`)
  }
  private end() {
    this.over = true
    this.emit('over', this.px, PLAYER_Y, null)
  }
}

// ------------------------------------------------------------- autopilot
export interface Pilot {
  /** the fastest speed this player is comfortable with */
  skill: number
  /** how quickly they can run / react */
  move: number
  react: number
  /** demo only: what the autopilot goes for */
  want?: 'good' | 'bad'
}

/** Lets a computer player act for one frame. */
export function drive(sim: GameSim, p: Pilot, dt: number, rng: () => number) {
  for (const o of sim.things) {
    if (o.fumble !== undefined) continue
    // the further the game runs beyond their skill, the more mistakes they make
    // (Mission 7 rooms: nobody is perfect, or a game without a speed rule would bore the expert at any setting)
    const least = sim.cfg.code !== undefined && sim.tapping ? 0.085 : 0.005
    const slip = clamp(0.015 + 0.13 * (sim.speed - p.skill), least, 0.75)
    o.fumble = p.want ? false : rng() < slip
  }
  // the thing each player believes is worth touching
  const worth = (o: Thing) => (p.want ? o.good === (p.want === 'good') : o.good !== o.fumble)
  if (sim.tapping) {
    const o = sim.things.find((x) => worth(x) && sim.t - x.born > p.react)
    if (o) sim.tap(o.cell)
    return
  }
  const ahead = sim.things.filter((o) => o.y < PLAYER_Y + 20 && o.y > 40).sort((a, b) => b.y - a.y)
  const target = ahead.find(worth)
  const danger = ahead.find((o) => !worth(o) && o.y > PLAYER_Y - 130 && Math.abs(o.x - sim.px) < CATCH_R + 22)
  let x = target ? target.x : sim.px
  // step round something unwanted that is about to land on us
  if (danger && (!target || target.y < danger.y)) x = danger.x + (danger.x < GW / 2 ? 1 : -1) * 90
  // a demo must show its rule clearly, so it waits rather than running into the wrong thing
  if (p.want && sim.things.some((o) => !worth(o) && Math.abs(o.y - PLAYER_Y) < 70 && Math.abs(o.x - sim.px) >= CATCH_R && Math.abs(o.x - sim.px) < CATCH_R + 16 && (o.x - sim.px) * (x - sim.px) > 0)) return
  sim.moveTo(x, dt, p.move)
}

// ---------------------------------------------------------- play-testers
export type Feeling = 'easy' | 'fun' | 'hard'
export interface Tester {
  id: string
  name: string
  who: string
  pic: string
  pilot: Pilot
  seed: number
}
export const TESTERS: Tester[] = [
  { id: 'kid', name: 'น้องป่าน', who: 'ป.4 เพิ่งหัดเล่น', pic: 'child', pilot: { skill: 2, move: 420, react: 0.7 }, seed: 11 },
  { id: 'mate', name: 'ภูมิ', who: 'ม.2 เล่นเป็น', pic: 'student', pilot: { skill: 4, move: 560, react: 0.5 }, seed: 23 },
  { id: 'pro', name: 'พี่ฝน', who: 'เซียนเกม', pic: 'cat_face', pilot: { skill: 5.5, move: 760, react: 0.3 }, seed: 37 },
]
/** Bored if never in trouble; frustrated if out of lives long before the end. */
export function feelingOf(sim: GameSim): Feeling {
  if (sim.life <= 0 && sim.t < sim.cfg.seconds * 0.65) return 'hard'
  return sim.lost === 0 ? 'easy' : 'fun'
}
export function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const TICK = 1 / 60
export interface TestRun {
  tester: Tester
  sim: GameSim
  /** advance the recorded-style play by n ticks */
  advance: (ticks: number) => void
}
function playOnce(cfg: GameConfig, tester: Tester, n: number): TestRun {
  const sim = new GameSim(cfg, mulberry(tester.seed + n * 101))
  const rng = mulberry(tester.seed * 7 + n * 53)
  return {
    tester,
    sim,
    advance: (ticks) => {
      for (let k = 0; k < ticks && !sim.over; k++) {
        drive(sim, tester.pilot, TICK, rng)
        sim.step(TICK)
      }
    },
  }
}

/**
 * One round can be lucky, so each tester quietly plays 15 rounds. We return a
 * fresh, replayable run of a round that ended the way most of them did.
 */
export function startTest(cfg: GameConfig, tester: Tester): TestRun {
  const ends: Feeling[] = []
  for (let n = 0; n < 15; n++) {
    const r = playOnce(cfg, tester, n)
    r.advance(99999)
    ends.push(feelingOf(r.sim))
  }
  const count = (f: Feeling) => ends.filter((e) => e === f).length
  const usual = (['fun', 'easy', 'hard'] as Feeling[]).sort((a, b) => count(b) - count(a))[0]
  return playOnce(cfg, tester, ends.indexOf(usual))
}
