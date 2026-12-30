import { fluent } from '../../lib/fluent'
import { dollPic } from './plush'
import { JACKPOT_AT, topicOf, type Ball } from './clawContent'

/** The machine itself: claw movement, and one draw function. No React, no questions. */
export const CW = 640
export const CH = 430
const R = 40
const RAIL_Y = 58
const IDLE_Y = 128
const MIN_X = 58
const MAX_X = CW - 58
/** nine places; odd ones sit in the back row, so each ball has its own x */
export const SLOTS = Array.from({ length: 9 }, (_, i) => ({ x: 64 + i * 64, y: i % 2 ? 308 : 366 }))

/** The ball the claw would take at x, or -1. */
export function ballUnder(balls: Ball[], x: number): number {
  const i = Math.max(0, Math.min(SLOTS.length - 1, Math.round((x - SLOTS[0].x) / 64)))
  return balls[i] && !balls[i].gone ? i : -1
}
export const grabSpots = (balls: Ball[]) => balls.map((_, i) => SLOTS[i].x)

export type ClawPhase = 'aim' | 'drop' | 'lift' | 'hold' | 'return'
export class Claw {
  x = CW / 2
  y = IDLE_Y
  target = CW / 2
  /** -1, 0 or 1 while an arrow is held */
  push = 0
  phase: ClawPhase = 'aim'
  /** 0 = closed, 1 = open */
  grip = 1
  held = -1
  t = 0
  private dropTo = 0
  private fall = 0
  /** this grab will lose the ball on the way up */
  private slip = false
  private from = { x: 0, y: 0 }

  /** Returns what just happened, if anything. */
  step(dt: number, balls: Ball[]): 'caught' | 'missed' | 'touch' | 'slipped' | 'back' | null {
    this.t += dt
    if (this.phase === 'aim') {
      if (this.push) this.target = this.x + this.push * 400 * dt
      this.target = Math.max(MIN_X, Math.min(MAX_X, this.target))
      const d = this.target - this.x
      this.x += this.push ? d : Math.sign(d) * Math.min(Math.abs(d), 900 * dt)
      this.grip = Math.min(1, this.grip + dt * 4)
    } else if (this.phase === 'drop') {
      const slot = this.held >= 0 ? SLOTS[this.held].x : this.x
      this.x += (slot - this.x) * Math.min(1, dt * 10)
      this.y = Math.min(this.dropTo, this.y + 420 * dt)
      if (this.y >= this.dropTo) {
        this.grip -= dt * 4
        if (this.grip <= 0.15) {
          this.grip = 0.15
          this.phase = 'lift'
          return 'touch'
        }
      }
    } else if (this.phase === 'lift') {
      this.y = Math.max(IDLE_Y, this.y - 260 * dt)
      if (this.slip && this.held >= 0 && this.y <= IDLE_Y + 45) {
        this.letGo()
        return 'slipped'
      }
      if (this.y <= IDLE_Y) {
        if (this.held >= 0 && balls[this.held]) {
          this.phase = 'hold'
          return 'caught'
        }
        this.ready()
        return 'missed'
      }
    } else if (this.phase === 'return') {
      this.grip = Math.min(1, this.grip + dt * 5)
      this.y = Math.max(IDLE_Y, this.y - 260 * dt)
      this.fall = Math.min(1, this.fall + dt * 1.9)
      if (this.fall >= 1 && this.y <= IDLE_Y) {
        this.ready()
        return 'back'
      }
    }
    return null
  }
  grab(balls: Ball[], slip = false) {
    if (this.phase !== 'aim') return
    this.held = ballUnder(balls, this.x)
    this.dropTo = (this.held >= 0 ? SLOTS[this.held].y : 350) - R - 24
    this.push = 0
    this.slip = slip
    this.phase = 'drop'
  }
  /** after the question: the ball is won, or falls back for another try */
  settle(won: boolean) {
    if (won) return this.ready()
    this.letGo()
  }
  private letGo() {
    this.from = this.inClaw()
    this.phase = 'return'
    this.fall = 0
  }
  /** the ball swings on the way up, every time, so nobody can tell if it will hold */
  private inClaw() {
    const swing = this.phase === 'lift' ? Math.sin(this.t * 17) * 5 : 0
    return { x: this.x + swing, y: this.y + R + 24 }
  }
  private ready() {
    this.held = -1
    this.phase = 'aim'
    this.target = this.x
  }
  /** where a ball is drawn now */
  ballAt(i: number) {
    const s = SLOTS[i]
    if (i !== this.held || this.phase === 'drop') return s
    if (this.phase !== 'return') return this.inClaw()
    const up = this.from
    // falls, then one small bounce
    const f = this.fall / 0.72
    const k = f < 1 ? f * f : 1 - 0.16 * Math.sin(((f - 1) / 0.39) * Math.PI)
    return { x: up.x + (s.x - up.x) * this.fall, y: up.y + (s.y - up.y) * k }
  }
}

const cache = new Map<string, HTMLImageElement>()
function img(key: string, doll = false) {
  const id = doll ? `doll:${key}` : key
  let i = cache.get(id)
  if (!i) {
    i = new Image()
    i.src = doll ? dollPic(key, fluent) : fluent(key)
    cache.set(id, i)
  }
  return i
}

const GOLD_BALL = { color: '#f59e0b', dark: '#b45309' }
/** The jackpot: a shining gold capsule with a star inside. */
function drawGold(g: CanvasRenderingContext2D, x: number, y: number) {
  g.save()
  g.shadowColor = '#fde047'
  g.shadowBlur = 26
  g.beginPath()
  g.arc(x, y, R, 0, 7)
  g.fillStyle = '#fde047'
  g.fill()
  g.fill() // twice: a stronger glow
  g.restore()
  g.beginPath()
  g.arc(x, y, R, 0, Math.PI)
  g.fillStyle = GOLD_BALL.color
  g.fill()
  const i = img('star_face')
  if (i.complete && i.naturalWidth) g.drawImage(i, x - 29, y - 30, 58, 58)
  g.beginPath()
  g.arc(x, y, R, 0, 7)
  g.lineWidth = 3
  g.strokeStyle = GOLD_BALL.dark
  g.stroke()
}

/** A soft-toy doll standing on the floor, with the topic badge on a small tag at its feet. */
function drawBall(g: CanvasRenderingContext2D, b: Ball, x: number, y: number, glow: boolean) {
  if (b.gold || !b.doll) return drawGold(g, x, y)
  const t = topicOf(b.q.topic)
  // soft shadow on the floor
  g.beginPath()
  g.ellipse(x, y + R + 2, R * 0.8, 7, 0, 0, 7)
  g.fillStyle = 'rgba(120,20,50,0.18)'
  g.fill()
  // the drawing is 260 x 300 with the feet at about y = 232 of 300
  const d = img(b.doll, true)
  const w = R * 2.5
  const h = (w * 300) / 260
  if (d.complete && d.naturalWidth) {
    g.save()
    if (glow) {
      g.shadowColor = '#ffffff'
      g.shadowBlur = 24
      g.drawImage(d, x - w / 2, y + R + 4 - h * 0.94, w, h)
    }
    g.drawImage(d, x - w / 2, y + R + 4 - h * 0.94, w, h)
    g.restore()
  }
  // topic badge
  const bx = x + R * 0.78
  const by = y + R * 0.55
  g.beginPath()
  g.arc(bx, by, 13, 0, 7)
  g.fillStyle = '#fff'
  g.fill()
  g.lineWidth = 3
  g.strokeStyle = t.color
  g.stroke()
  const p = img(t.pic)
  if (p.complete && p.naturalWidth) g.drawImage(p, bx - 10, by - 10, 20, 20)
}

/** sparkles around the jackpot ball */
function drawSparkles(g: CanvasRenderingContext2D, x: number, y: number, t: number) {
  g.fillStyle = '#fef9c3'
  for (let k = 0; k < 6; k++) {
    const a = t * 1.3 + (k * Math.PI) / 3
    const r = 4 + 4 * Math.abs(Math.sin(t * 4 + k))
    const px = x + Math.cos(a) * (R + 9)
    const py = y + Math.sin(a) * (R + 9)
    g.beginPath()
    for (let n = 0; n < 8; n++) {
      const q = n % 2 ? r * 0.35 : r
      g.lineTo(px + Math.cos((n * Math.PI) / 4) * q, py + Math.sin((n * Math.PI) / 4) * q)
    }
    g.fill()
  }
}

/** jack = lamps lit for the jackpot */
export function drawMachine(g: CanvasRenderingContext2D, claw: Claw, balls: Ball[], jack: number) {
  // pink curtain stripes behind the glass
  g.fillStyle = '#ffd6e0'
  g.fillRect(0, 0, CW, CH)
  g.fillStyle = '#ffc4d3'
  for (let x = 0; x < CW; x += 64) g.fillRect(x, 0, 32, CH)
  const light = g.createLinearGradient(0, 40, 0, CH)
  light.addColorStop(0, 'rgba(255,255,255,0.35)')
  light.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = light
  g.fillRect(0, 0, CW, CH)
  // little hearts and stars twinkling
  for (let k = 0; k < 14; k++) {
    g.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(claw.t * 1.2 + k))
    g.fillStyle = k % 2 ? '#fff' : '#ff8fab'
    const px = (k * 137 + 40) % CW
    const py = 90 + ((k * 61) % 150) + Math.sin(claw.t + k) * 5
    g.beginPath()
    for (let n = 0; n < 8; n++) {
      const q = n % 2 ? 2 : 6
      g.lineTo(px + Math.cos((n * Math.PI) / 4) * q, py + Math.sin((n * Math.PI) / 4) * q)
    }
    g.fill()
  }
  g.globalAlpha = 1

  // cream floor with a mint edge
  g.fillStyle = '#fff7ed'
  g.beginPath()
  g.moveTo(0, CH - 30)
  for (let x = 0; x <= CW; x += 40) g.quadraticCurveTo(x + 20, CH - 40, x + 40, CH - 30)
  g.lineTo(CW, CH)
  g.lineTo(0, CH)
  g.fill()
  g.fillStyle = '#2dd4bf'
  g.fillRect(0, CH - 8, CW, 8)

  // light bulbs on the top edge
  g.fillStyle = '#e5263f'
  g.fillRect(0, 0, CW, 42)
  g.fillStyle = '#b5152d'
  g.fillRect(0, 38, CW, 4)
  const full = jack >= JACKPOT_AT
  const blink = Math.floor(claw.t * (full ? 6 : 3))
  for (const k of [0, 1, 2, 13, 14, 15]) {
    g.beginPath()
    g.arc(20 + k * 40, 21, 8, 0, 7)
    g.fillStyle = (k + blink) % 2 ? '#ffc928' : '#fff'
    g.fill()
  }
  // jackpot sign: one lamp for each right answer
  g.fillStyle = '#4a1420'
  g.beginPath()
  g.roundRect(126, 3, 388, 36, 12)
  g.fill()
  g.font = '800 25px system-ui, sans-serif'
  g.textAlign = 'left'
  g.textBaseline = 'middle'
  g.fillStyle = full && blink % 2 ? '#fff' : '#fde047'
  g.fillText('JACKPOT', 144, 22)
  for (let k = 0; k < JACKPOT_AT; k++) {
    g.beginPath()
    g.arc(310 + k * 42, 21, 12, 0, 7)
    g.fillStyle = k < jack ? (full && blink % 2 ? '#fff' : '#fde047') : '#7f1d1d'
    g.fill()
    g.lineWidth = 3
    g.strokeStyle = k < jack ? '#f59e0b' : '#991b1b'
    g.stroke()
  }

  const aim = claw.phase === 'aim' ? ballUnder(balls, claw.x) : -1
  if (claw.phase === 'aim') {
    g.setLineDash([9, 9])
    g.lineWidth = 4
    g.strokeStyle = aim >= 0 ? 'rgba(229,38,63,0.7)' : 'rgba(229,38,63,0.25)'
    g.beginPath()
    g.moveTo(claw.x, claw.y + 40)
    g.lineTo(claw.x, aim >= 0 ? SLOTS[aim].y - R - 6 : CH - 40)
    g.stroke()
    g.setLineDash([])
  }
  // back row first, the ball in the claw last
  const order = [1, 3, 5, 7, 0, 2, 4, 6, 8].filter((i) => balls[i] && !balls[i].gone && i !== claw.held)
  for (const i of order) {
    drawBall(g, balls[i], SLOTS[i].x, SLOTS[i].y, i === aim)
    if (balls[i].gold) drawSparkles(g, SLOTS[i].x, SLOTS[i].y, claw.t)
  }
  if (claw.held >= 0 && balls[claw.held] && !balls[claw.held].gone) {
    const p = claw.ballAt(claw.held)
    drawBall(g, balls[claw.held], p.x, p.y, true)
    if (balls[claw.held].gold) drawSparkles(g, p.x, p.y, claw.t)
  }

  // rail, cable and claw
  g.fillStyle = '#7c8a99'
  g.fillRect(0, RAIL_Y - 6, CW, 12)
  g.fillStyle = '#e2e8f0'
  g.fillRect(0, RAIL_Y - 6, CW, 4)
  g.fillStyle = '#ffc928'
  g.beginPath()
  g.roundRect(claw.x - 34, RAIL_Y - 14, 68, 28, 8)
  g.fill()
  g.fillStyle = '#9aa7b4'
  g.fillRect(claw.x - 4, RAIL_Y + 14, 8, claw.y - RAIL_Y - 32)
  const spread = 12 + claw.grip * 24
  g.lineWidth = 9
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.strokeStyle = '#a7b4c2'
  for (const s of [-1, 1]) {
    g.beginPath()
    g.moveTo(claw.x + s * 14, claw.y + 4)
    g.lineTo(claw.x + s * (30 + spread * 0.6), claw.y + 26)
    g.lineTo(claw.x + s * (20 + spread * 0.75), claw.y + 62)
    g.stroke()
  }
  g.lineCap = 'butt'
  g.fillStyle = '#10b981'
  g.beginPath()
  g.arc(claw.x, claw.y - 2, 25, 0, 7)
  g.fill()
  g.lineWidth = 4
  g.strokeStyle = '#064e3b'
  g.stroke()
  const face = img('frog')
  if (face.complete && face.naturalWidth) g.drawImage(face, claw.x - 21, claw.y - 23, 42, 42)

  // glass shine
  g.fillStyle = 'rgba(255,255,255,0.22)'
  g.beginPath()
  g.moveTo(40, 36)
  g.lineTo(130, 36)
  g.lineTo(40, 330)
  g.lineTo(0, 330)
  g.lineTo(0, 170)
  g.fill()
}
