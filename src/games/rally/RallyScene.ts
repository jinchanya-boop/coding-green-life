import Phaser from 'phaser'
import { CATEGORY_LABEL, type WasteCategory } from '../../data/mission1Content'
import type { CollectedEntry } from '../../components/GreenCollectorGame'
import { sfx } from '../../lib/sfx'
import {
  ARENA_TOP,
  BIN_INFO,
  BIN_MARGIN,
  BIN_ORDER,
  BIN_TOP,
  BIN_W,
  H,
  ITEM_PICTURE,
  RACER_COLORS,
  W,
  WRONG_PENALTY,
  binRect,
  botStateAt,
  drawVehicle,
  makeRacePlan,
  mulberry32,
  planBot,
  startSpot,
  trackById,
  vehicleById,
  type BotProfile,
  type BotRun,
  type RacePlan,
  type TrackId,
  type VehicleId,
} from './rallyContent'

const FLUENT = import.meta.glob('../../assets/games/fluent/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const FONT = '"Kanit", "Sarabun", sans-serif'
const TRUCK_W = 72
const TRUCK_H = 48
const PICK_RADIUS = 42
const HAZARD_RADIUS = 30
const STUN_MS = 1000
const DROPPED_AFTER_MS = 8000

export interface RacerInfo {
  id: string
  name: string
  vehicle: VehicleId
  kind: 'me' | 'human' | 'bot'
  slot: number
  bot?: BotProfile
}

export interface NetState {
  x: number
  y: number
  r: number
  d: number
  c: boolean
  w: number
  f?: number
}

export interface LocalResult {
  log: CollectedEntry[]
  correct: number
  wrong: number
  errorTypes: string[]
  /** seconds driving */
  raceTime: number
  /** seconds incl. wrong-bin penalties: what the race is ranked on */
  finalTime: number
}

export interface Standing {
  id: string
  name: string
  slot: number
  kind: RacerInfo['kind']
  done: number
  finished: boolean
  time?: number
  dropped?: boolean
}

export interface RallyInit {
  track: TrackId
  seed: number
  /** Date.now() value at which the race starts (GO) */
  startAt: number
  racers: RacerInfo[]
  onLocal?: (s: NetState) => void
  onFinish: (r: LocalResult) => void
}

interface Truck {
  info: RacerInfo
  body: Phaser.GameObjects.Image
  tag: Phaser.GameObjects.Text
  load: Phaser.GameObjects.Image
  rot: number
}

interface Remote extends NetState {
  at: number
  shownX: number
  shownY: number
}

interface Hazard {
  img: Phaser.GameObjects.Image
  vx: number
  vy: number
}

const angleLerp = (a: number, b: number, k: number) => a + Phaser.Math.Angle.Wrap(b - a) * k

export class RallyScene extends Phaser.Scene {
  private cfg!: RallyInit
  private plan!: RacePlan
  private trucks = new Map<string, Truck>()
  private botRuns = new Map<string, BotRun>()
  private remotes = new Map<string, Remote>()
  private hazards: Hazard[] = []

  // local racer
  private me!: Truck
  private pos = { x: 0, y: 0 }
  private vel = { x: 0, y: 0 }
  private itemIndex = 0
  private carrying = false
  private stunnedUntil = 0
  private invulnUntil = 0
  private correct = 0
  private wrong = 0
  private log: CollectedEntry[] = []
  private errorTypes: string[] = []
  private finishedAt: number | null = null
  private finalTime = 0
  private started = false

  // input
  private keys!: Record<'up' | 'down' | 'left' | 'right' | 'w' | 'a' | 's' | 'd', Phaser.Input.Keyboard.Key>
  private steer: { x: number; y: number } | null = null

  // scene objects
  private item!: Phaser.GameObjects.Image
  private itemRing!: Phaser.GameObjects.Arc
  private itemLabel!: Phaser.GameObjects.Text
  private hudRank!: Phaser.GameObjects.Text
  private hudProgress!: Phaser.GameObjects.Text
  private hudTask!: Phaser.GameObjects.Text
  private hudTaskIcon!: Phaser.GameObjects.Image
  private hudTimer!: Phaser.GameObjects.Text
  private hudPenalty!: Phaser.GameObjects.Text
  private countdown!: Phaser.GameObjects.Text
  private lastCount = 99
  private burst!: Phaser.GameObjects.Particles.ParticleEmitter
  private binGlow: Phaser.GameObjects.Rectangle[] = []

  constructor() {
    super('rally')
  }

  init(data: RallyInit) {
    this.cfg = data
  }

  preload() {
    for (const [path, url] of Object.entries(FLUENT)) this.load.image(path.split('/').pop()!.replace('.png', ''), url)
  }

  create() {
    this.plan = makeRacePlan(this.cfg.seed)
    this.makeTextures()
    this.drawTrack()
    this.drawBins()
    this.makeHazards()

    for (const r of this.cfg.racers) {
      const sp = startSpot(r.slot)
      const body = this.add.image(sp.x, sp.y, `veh-${r.vehicle}-${r.slot}`).setDisplaySize(TRUCK_W, TRUCK_H).setDepth(10)
      body.setRotation(-Math.PI / 2)
      const load = this.add.image(sp.x, sp.y, 'tangerine').setDisplaySize(28, 28).setDepth(11).setVisible(false)
      const isMe = r.kind === 'me'
      const tag = this.add
        .text(sp.x, sp.y - 40, isMe ? '▼ เธอ' : r.name, {
          fontFamily: FONT,
          fontSize: isMe ? '16px' : '13px',
          color: isMe ? '#ffffff' : '#0f172a',
          backgroundColor: isMe ? RACER_COLORS[r.slot] : 'rgba(255,255,255,0.85)',
          padding: { x: 6, y: 1 },
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setDepth(12)
      const t: Truck = { info: r, body, tag, load, rot: -Math.PI / 2 }
      this.trucks.set(r.id, t)
      if (isMe) {
        this.me = t
        this.pos = { ...sp }
      }
      if (r.kind === 'bot' && r.bot) this.botRuns.set(r.id, planBot(this.plan, r.slot, r.bot, this.cfg.seed))
    }
    // you are always drawn on top
    this.me.body.setDepth(13)
    this.me.load.setDepth(14)
    this.me.tag.setDepth(15)

    // the item you must pick up
    this.itemRing = this.add.circle(0, 0, 34, 0xffffff, 0.35).setStrokeStyle(3, 0xffffff, 0.9).setDepth(6)
    this.item = this.add.image(0, 0, 'tangerine').setDisplaySize(56, 56).setDepth(7)
    this.itemLabel = this.add
      .text(0, 0, '', { fontFamily: FONT, fontSize: '15px', color: '#ffffff', fontStyle: 'bold', stroke: '#0f2a24', strokeThickness: 4 })
      .setOrigin(0.5, 0)
      .setDepth(7)
    this.tweens.add({ targets: this.itemRing, scale: 1.18, alpha: 0.15, duration: 700, yoyo: true, repeat: -1 })
    this.showItem()

    this.burst = this.add.particles(0, 0, 'dot', {
      speed: { min: 80, max: 220 },
      scale: { start: 1, end: 0 },
      lifespan: 600,
      gravityY: 300,
      emitting: false,
    })
    this.burst.setDepth(20)

    this.buildHud()

    // input: arrows / WASD, or hold the mouse / finger where you want to drive
    const kb = this.input.keyboard!
    const K = Phaser.Input.Keyboard.KeyCodes
    this.keys = kb.addKeys({ up: K.UP, down: K.DOWN, left: K.LEFT, right: K.RIGHT, w: K.W, a: K.A, s: K.S, d: K.D }) as typeof this.keys
    kb.addCapture([K.UP, K.DOWN, K.LEFT, K.RIGHT, K.SPACE])
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => (this.steer = { x: p.x, y: p.y }))
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.isDown) this.steer = { x: p.x, y: p.y }
    })
    this.input.on('pointerup', () => (this.steer = null))
    this.input.on('pointerupoutside', () => (this.steer = null))
  }

  // ------------------------------------------------------------- public api
  setRemote(id: string, s: NetState) {
    const prev = this.remotes.get(id)
    this.remotes.set(id, { ...s, at: Date.now(), shownX: prev?.shownX ?? s.x, shownY: prev?.shownY ?? s.y })
  }

  standings(): Standing[] {
    const t = this.raceTime()
    const list: Standing[] = this.cfg.racers.map((r) => {
      if (r.kind === 'me') {
        return { id: r.id, name: r.name, slot: r.slot, kind: r.kind, done: this.itemIndex, finished: this.finishedAt !== null, time: this.finishedAt !== null ? this.finalTime : undefined }
      }
      if (r.kind === 'bot') {
        const run = this.botRuns.get(r.id)!
        const last = run.segs[run.segs.length - 1]
        const done = botStateAt(run, r.slot, t).done
        const fin = t >= last.t1
        return { id: r.id, name: r.name, slot: r.slot, kind: r.kind, done: fin ? 8 : done, finished: fin, time: fin ? run.finish : undefined }
      }
      const rm = this.remotes.get(r.id)
      const dropped = !rm ? t > 10 : rm.f === undefined && Date.now() - rm.at > DROPPED_AFTER_MS
      return { id: r.id, name: r.name, slot: r.slot, kind: r.kind, done: rm?.d ?? 0, finished: rm?.f !== undefined, time: rm?.f, dropped }
    })
    return list.sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1
      if (a.finished && b.finished) return (a.time ?? 0) - (b.time ?? 0)
      if (!!a.dropped !== !!b.dropped) return a.dropped ? 1 : -1
      return b.done - a.done
    })
  }

  // --------------------------------------------------------------- textures
  private makeTextures() {
    const g = this.add.graphics()
    g.fillStyle(0xffffff, 1).fillCircle(6, 6, 6)
    g.generateTexture('dot', 12, 12)
    g.destroy()
    for (const r of this.cfg.racers) {
      const key = `veh-${r.vehicle}-${r.slot}`
      if (this.textures.exists(key)) continue
      const tex = this.textures.createCanvas(key, 96, 64)!
      drawVehicle(tex.getContext(), r.vehicle, RACER_COLORS[r.slot])
      tex.refresh()
    }
  }

  private drawTrack() {
    const track = trackById(this.cfg.track)
    const g = this.add.graphics().setDepth(0)
    const rnd = mulberry32(this.cfg.seed + 7)
    const fieldH = BIN_TOP - ARENA_TOP
    const deco = (key: string, x: number, y: number, size: number, alpha = 1) =>
      this.add.image(x, y, key).setDisplaySize(size, size).setDepth(1).setAlpha(alpha)

    if (track.id === 'school') {
      g.fillStyle(0x4fae55, 1).fillRect(0, ARENA_TOP, W, fieldH)
      g.fillStyle(0x5cbc61, 1)
      for (let x = 0; x < W; x += 120) g.fillRect(x, ARENA_TOP, 60, fieldH)
      // red running track around the field
      g.lineStyle(30, 0xc4553b, 1).strokeRoundedRect(26, ARENA_TOP + 22, W - 52, fieldH - 52, 110)
      g.lineStyle(2, 0xffffff, 0.8).strokeRoundedRect(11, ARENA_TOP + 7, W - 22, fieldH - 22, 122)
      g.lineStyle(2, 0xffffff, 0.8).strokeRoundedRect(41, ARENA_TOP + 37, W - 82, fieldH - 82, 98)
      g.lineStyle(2, 0xffffff, 0.45).strokeCircle(W / 2, ARENA_TOP + fieldH / 2, 60)
      deco('school', 74, ARENA_TOP + 52, 70)
      deco('deciduous_tree', W - 46, ARENA_TOP + 70, 64)
      deco('evergreen_tree', 34, BIN_TOP - 60, 58)
      deco('deciduous_tree', W - 36, BIN_TOP - 70, 56)
      deco('potted_plant', W / 2, ARENA_TOP + 28, 36)
    } else if (track.id === 'market') {
      for (let y = ARENA_TOP; y < BIN_TOP; y += 48)
        for (let x = 0; x < W; x += 48) {
          g.fillStyle(((x + y) / 48) % 2 ? 0xe6d3ad : 0xd8c196, 1).fillRect(x, y, 48, 48)
        }
      // striped stall awnings along the top
      for (let sx = 0; sx < W; sx += 160) {
        for (let i = 0; i < 8; i++) g.fillStyle(i % 2 ? 0xffffff : 0xdc2626, 1).fillRect(sx + 12 + i * 17, ARENA_TOP, 17, 26)
        g.fillStyle(0xdc2626, 1)
        for (let i = 0; i < 8; i += 2) g.fillCircle(sx + 20 + i * 17, ARENA_TOP + 26, 8.5)
        g.fillStyle(0xffffff, 1)
        for (let i = 1; i < 8; i += 2) g.fillCircle(sx + 20 + i * 17, ARENA_TOP + 26, 8.5)
      }
      const goods = ['basket', 'pineapple', 'ear_of_corn', 'watermelon', 'basket', 'shopping_cart']
      goods.forEach((k, i) => deco(k, 92 + i * 160, ARENA_TOP + 50, 40))
      deco('shopping_cart', 36, BIN_TOP - 44, 50)
      deco('basket', W - 36, BIN_TOP - 44, 46)
    } else {
      g.fillStyle(0xf1d9a0, 1).fillRect(0, ARENA_TOP, W, fieldH)
      g.fillStyle(0xe2c486, 1)
      for (let i = 0; i < 260; i++) g.fillCircle(rnd() * W, ARENA_TOP + 50 + rnd() * (fieldH - 50), 1 + rnd() * 2)
      // the sea along the top, with a foam line
      g.fillStyle(0x38bdf8, 1).fillRect(0, ARENA_TOP, W, 34)
      g.fillStyle(0x7dd3fc, 1).fillRect(0, ARENA_TOP + 20, W, 16)
      g.fillStyle(0xffffff, 0.9)
      for (let x = 0; x < W + 30; x += 30) g.fillCircle(x, ARENA_TOP + 38, 9)
      deco('palm_tree', 44, ARENA_TOP + 86, 80)
      deco('palm_tree', W - 44, ARENA_TOP + 96, 84)
      deco('umbrella_on_ground', 50, BIN_TOP - 56, 62)
      deco('spiral_shell', W - 60, BIN_TOP - 40, 30)
      deco('spiral_shell', W / 2 + 140, ARENA_TOP + 70, 24, 0.9)
      const waves = [0, 1, 2].map((i) => deco('water_wave', 150 + i * 330, ARENA_TOP + 14, 34, 0.9))
      this.tweens.add({ targets: waves, x: '+=40', duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
    }
  }

  private drawBins() {
    const g = this.add.graphics().setDepth(2)
    g.fillStyle(0x24302d, 1).fillRect(0, BIN_TOP - 10, W, H - BIN_TOP + 10)
    g.fillStyle(0xfacc15, 1)
    for (let x = 0; x < W; x += 40) g.fillRect(x, BIN_TOP - 10, 20, 5) // safety stripe
    BIN_ORDER.forEach((cat, i) => {
      const info = BIN_INFO[cat]
      const r = binRect(i)
      const glow = this.add.rectangle(r.x + r.w / 2, r.y + r.h / 2, r.w + 10, r.h + 10, 0xffffff, 0).setDepth(2)
      this.binGlow.push(glow)
      g.fillStyle(Phaser.Display.Color.HexStringToColor(info.color).color, 1).fillRoundedRect(r.x, r.y, r.w, r.h, 14)
      g.fillStyle(Phaser.Display.Color.HexStringToColor(info.dark).color, 1).fillRoundedRect(r.x, r.y, r.w, 14, { tl: 14, tr: 14, bl: 0, br: 0 })
      this.add.image(r.x + 46, r.y + r.h / 2 + 6, info.icon).setDisplaySize(50, 50).setDepth(3)
      this.add
        .text(r.x + 82, r.y + r.h / 2 + 6, CATEGORY_LABEL[cat], { fontFamily: FONT, fontSize: '21px', color: info.text, fontStyle: 'bold' })
        .setOrigin(0, 0.5)
        .setDepth(3)
    })
  }

  private makeHazards() {
    const track = trackById(this.cfg.track)
    const rnd = mulberry32(this.cfg.seed + 99)
    for (let i = 0; i < 3; i++) {
      const img = this.add
        .image(120 + rnd() * (W - 240), ARENA_TOP + 80 + rnd() * 220, track.hazard)
        .setDisplaySize(48, 48)
        .setDepth(9)
      const sp = 70 + rnd() * 50
      const a = rnd() * Math.PI * 2
      this.hazards.push({ img, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp })
    }
  }

  // -------------------------------------------------------------------- HUD
  private buildHud() {
    const bar = this.add.graphics().setDepth(30)
    bar.fillStyle(0x0b2a24, 0.94).fillRect(0, 0, W, ARENA_TOP)
    bar.fillStyle(0x5eead4, 1).fillRect(0, ARENA_TOP - 3, W, 3)
    this.hudRank = this.add.text(18, 8, '', { fontFamily: FONT, fontSize: '26px', color: '#fde68a', fontStyle: 'bold' }).setDepth(31)
    this.hudProgress = this.add.text(20, 40, '', { fontFamily: FONT, fontSize: '14px', color: '#a7f3d0' }).setDepth(31)
    this.hudTaskIcon = this.add.image(W / 2 - 170, ARENA_TOP / 2, 'tangerine').setDisplaySize(40, 40).setDepth(31)
    this.hudTask = this.add.text(W / 2 - 142, ARENA_TOP / 2, '', { fontFamily: FONT, fontSize: '19px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0, 0.5).setDepth(31)
    this.hudTimer = this.add.text(W - 62, 8, '', { fontFamily: FONT, fontSize: '26px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(1, 0).setDepth(31)
    this.hudPenalty = this.add.text(W - 62, 40, '', { fontFamily: FONT, fontSize: '14px', color: '#fda4af' }).setOrigin(1, 0).setDepth(31)
    this.countdown = this.add
      .text(W / 2, H / 2 - 30, '', { fontFamily: FONT, fontSize: '120px', color: '#ffffff', fontStyle: 'bold', stroke: '#0f2a24', strokeThickness: 10 })
      .setOrigin(0.5)
      .setDepth(40)
  }

  private refreshHud() {
    const st = this.standings()
    const rank = st.findIndex((s) => s.id === this.me.info.id) + 1
    this.hudRank.setText(`อันดับ ${rank}/${st.length}`)
    this.hudProgress.setText(`ส่งขยะแล้ว ${this.itemIndex}/${this.plan.order.length} ชิ้น`)
    const t = this.finishedAt !== null ? this.finishedAt : Math.max(0, this.raceTime())
    this.hudTimer.setText(`⏱ ${t.toFixed(1)} วิ`)
    this.hudPenalty.setText(this.wrong ? `ทิ้งผิดถัง ${this.wrong} ครั้ง = +${this.wrong * WRONG_PENALTY} วิ` : 'ยังไม่มีโทษ เก่งมาก!')
    const item = this.plan.order[Math.min(this.itemIndex, this.plan.order.length - 1)]
    if (this.finishedAt !== null) {
      this.hudTaskIcon.setTexture('chequered_flag').setDisplaySize(40, 40)
      this.hudTask.setText('เข้าเส้นชัยแล้ว! รอดูเพื่อน…')
    } else {
      this.hudTaskIcon.setTexture(ITEM_PICTURE[item.id]).setDisplaySize(40, 40)
      this.hudTask.setText(this.carrying ? `ขน "${item.name}" ไปทิ้งถังที่ถูก ↓` : `ไปเก็บ "${item.name}"`)
    }
  }

  // ------------------------------------------------------------------- loop
  private raceTime() {
    return (Date.now() - this.cfg.startAt) / 1000
  }

  update(_t: number, deltaMs: number) {
    const dt = Math.min(deltaMs, 50) / 1000
    const now = Date.now()
    const t = this.raceTime()

    // 3 · 2 · 1 · GO
    if (t < 0) {
      const n = Math.ceil(-t)
      if (n !== this.lastCount && n <= 3) {
        this.lastCount = n
        this.countdown.setText(String(n)).setScale(1.6).setAlpha(1)
        this.tweens.add({ targets: this.countdown, scale: 1, duration: 300, ease: 'Back.out' })
        sfx.pop()
      }
    } else if (!this.started) {
      this.started = true
      this.countdown.setText('GO!').setScale(1.5).setColor('#fde047')
      this.tweens.add({ targets: this.countdown, scale: 1, alpha: 0, duration: 900, delay: 300 })
      sfx.levelUp()
    }

    if (this.started) {
      this.moveMe(dt, now)
      this.moveHazards(dt, now)
    }
    this.moveOthers(dt, t)
    this.placeTruck(this.me, this.pos.x, this.pos.y)
    this.me.load.setVisible(this.carrying)

    this.cfg.onLocal?.({
      x: Math.round(this.pos.x),
      y: Math.round(this.pos.y),
      r: Math.round(this.me.rot * 100) / 100,
      d: this.itemIndex,
      c: this.carrying,
      w: this.wrong,
      f: this.finishedAt !== null ? this.finalTime : undefined,
    })
    if (Math.floor(now / 150) !== Math.floor((now - deltaMs) / 150)) this.refreshHud()
  }

  private moveMe(dt: number, now: number) {
    const v = vehicleById(this.me.info.vehicle)
    let dx = 0
    let dy = 0
    const stunned = now < this.stunnedUntil
    if (!stunned && this.finishedAt === null) {
      const k = this.keys
      if (k.left.isDown || k.a.isDown) dx -= 1
      if (k.right.isDown || k.d.isDown) dx += 1
      if (k.up.isDown || k.w.isDown) dy -= 1
      if (k.down.isDown || k.s.isDown) dy += 1
      if (!dx && !dy && this.steer) {
        const sx = this.steer.x - this.pos.x
        const sy = this.steer.y - this.pos.y
        const d = Math.hypot(sx, sy)
        if (d > 14) {
          dx = sx / d
          dy = sy / d
        }
      }
      const len = Math.hypot(dx, dy)
      if (len > 0) {
        dx /= len
        dy /= len
      }
    }
    const k = 1 - Math.exp(-v.grip * dt)
    this.vel.x += (dx * v.speed - this.vel.x) * k
    this.vel.y += (dy * v.speed - this.vel.y) * k
    this.pos.x = Phaser.Math.Clamp(this.pos.x + this.vel.x * dt, 30, W - 30)
    this.pos.y = Phaser.Math.Clamp(this.pos.y + this.vel.y * dt, ARENA_TOP + 26, H - 26)
    if (stunned) this.me.rot += 14 * dt
    else if (Math.hypot(this.vel.x, this.vel.y) > 30) this.me.rot = angleLerp(this.me.rot, Math.atan2(this.vel.y, this.vel.x), Math.min(1, 12 * dt))
    this.me.body.setAlpha(now < this.invulnUntil && !stunned ? (Math.floor(now / 90) % 2 ? 0.45 : 1) : 1)

    if (this.finishedAt !== null) return
    // pick up
    const spot = this.plan.spots[this.itemIndex]
    if (!this.carrying && Math.hypot(spot.x - this.pos.x, spot.y - this.pos.y) < PICK_RADIUS) {
      this.carrying = true
      const item = this.plan.order[this.itemIndex]
      this.me.load.setTexture(ITEM_PICTURE[item.id]).setDisplaySize(30, 30)
      this.item.setVisible(false)
      this.itemRing.setVisible(false)
      this.itemLabel.setVisible(false)
      this.binGlow.forEach((b) => b.setFillStyle(0xffffff, 0.12))
      sfx.pop()
      this.floatText(`เก็บ${item.name}แล้ว! ถังไหนดีนะ?`, this.pos.x, this.pos.y - 50, '#ffffff')
      this.refreshHud()
    }
    // drop into a bin
    if (this.carrying && this.pos.y > BIN_TOP + 8) {
      const i = Phaser.Math.Clamp(Math.floor((this.pos.x - BIN_MARGIN / 2) / (BIN_W + BIN_MARGIN)), 0, 3)
      this.resolveDrop(BIN_ORDER[i], i)
    }
  }

  private resolveDrop(bin: WasteCategory, binIndex: number) {
    const item = this.plan.order[this.itemIndex]
    const ok = bin === item.correct
    this.carrying = false
    this.binGlow.forEach((b) => b.setFillStyle(0xffffff, 0))
    this.log.push({ name: item.name, emoji: item.emoji, correct: item.correct, chosen: bin })
    const r = binRect(binIndex)
    if (ok) {
      this.correct++
      sfx.good()
      this.burst.setParticleTint(Phaser.Display.Color.HexStringToColor(BIN_INFO[bin].color).color)
      this.burst.explode(26, r.x + r.w / 2, r.y + 20)
      this.floatText(`ถูกต้อง! ${item.name} = ${CATEGORY_LABEL[bin]}`, this.pos.x, BIN_TOP - 40, '#bbf7d0')
    } else {
      this.wrong++
      this.errorTypes.push(`${item.name}: ทิ้งลง "${CATEGORY_LABEL[bin]}" ที่ถูกคือ "${CATEGORY_LABEL[item.correct]}"`)
      sfx.bad()
      this.cameras.main.shake(220, 0.008)
      this.floatText(`ผิดถัง! +${WRONG_PENALTY} วิ · ${item.name} ต้องทิ้ง${CATEGORY_LABEL[item.correct]}`, this.pos.x, BIN_TOP - 40, '#fecaca')
    }
    // bounce back out of the bin so one drop counts once
    this.pos.y = BIN_TOP - 34
    this.vel.y = -160
    this.itemIndex++
    if (this.itemIndex >= this.plan.order.length) this.finish()
    else this.showItem()
    this.refreshHud()
  }

  private finish() {
    const t = this.raceTime()
    this.finishedAt = t
    this.finalTime = Math.round((t + this.wrong * WRONG_PENALTY) * 10) / 10
    this.vel = { x: 0, y: 0 }
    sfx.levelUp()
    this.countdown.setText('เข้าเส้นชัย!').setFontSize(72).setColor('#fde047').setAlpha(1).setScale(0.6)
    this.tweens.add({ targets: this.countdown, scale: 1, duration: 400, ease: 'Back.out' })
    const flag = this.add.image(W / 2, H / 2 - 120, 'chequered_flag').setDisplaySize(80, 80).setDepth(40)
    // fade out so you can keep watching the friends who are still racing
    this.tweens.add({ targets: [this.countdown, flag], alpha: 0, duration: 600, delay: 2200 })
    this.time.delayedCall(1300, () =>
      this.cfg.onFinish({
        log: this.log,
        correct: this.correct,
        wrong: this.wrong,
        errorTypes: this.errorTypes,
        raceTime: Math.round(t),
        finalTime: this.finalTime,
      }),
    )
  }

  private showItem() {
    const item = this.plan.order[this.itemIndex]
    const s = this.plan.spots[this.itemIndex]
    this.item.setTexture(ITEM_PICTURE[item.id]).setDisplaySize(56, 56).setPosition(s.x, s.y).setVisible(true).setScale(0)
    this.tweens.add({ targets: this.item, scaleX: 56 / this.item.width, scaleY: 56 / this.item.height, duration: 280, ease: 'Back.out' })
    this.itemRing.setPosition(s.x, s.y).setVisible(true)
    this.itemLabel.setText(item.name).setPosition(s.x, s.y + 32).setVisible(true)
  }

  private moveHazards(dt: number, now: number) {
    const speedUp = 1 + Math.min(0.6, this.raceTime() / 120)
    for (const h of this.hazards) {
      h.img.x += h.vx * dt * speedUp
      h.img.y += h.vy * dt * speedUp
      if (h.img.x < 40 || h.img.x > W - 40) h.vx *= -1
      if (h.img.y < ARENA_TOP + 50 || h.img.y > BIN_TOP - 40) h.vy *= -1
      h.img.x = Phaser.Math.Clamp(h.img.x, 40, W - 40)
      h.img.y = Phaser.Math.Clamp(h.img.y, ARENA_TOP + 50, BIN_TOP - 40)
      h.img.setFlipX(h.vx > 0)
      h.img.setAngle(Math.sin(now / 120 + h.vx) * 8)
      if (this.finishedAt === null && now > this.invulnUntil && Math.hypot(h.img.x - this.pos.x, h.img.y - this.pos.y) < HAZARD_RADIUS) {
        this.stunnedUntil = now + STUN_MS
        this.invulnUntil = now + STUN_MS + 1200
        this.vel.x *= 0.2
        this.vel.y *= 0.2
        sfx.bad()
        this.cameras.main.shake(160, 0.006)
        this.floatText(`โดน${trackById(this.cfg.track).hazardName}! 💫`, this.pos.x, this.pos.y - 46, '#fde68a')
      }
    }
  }

  private moveOthers(dt: number, t: number) {
    const k = 1 - Math.exp(-dt * 9)
    for (const tr of this.trucks.values()) {
      const r = tr.info
      if (r.kind === 'bot') {
        const s = botStateAt(this.botRuns.get(r.id)!, r.slot, t)
        if (s.moving) tr.rot = angleLerp(tr.rot, s.rot, Math.min(1, 10 * dt))
        this.placeTruck(tr, s.x, s.y)
        this.setLoad(tr, s.carrying ? s.done : -1)
      } else if (r.kind === 'human') {
        const rm = this.remotes.get(r.id)
        if (!rm) continue
        rm.shownX += (rm.x - rm.shownX) * k
        rm.shownY += (rm.y - rm.shownY) * k
        tr.rot = angleLerp(tr.rot, rm.r, k)
        this.placeTruck(tr, rm.shownX, rm.shownY)
        this.setLoad(tr, rm.c ? rm.d : -1)
        const gone = rm.f === undefined && Date.now() - rm.at > DROPPED_AFTER_MS
        tr.body.setAlpha(gone ? 0.35 : 1)
        tr.tag.setText(gone ? `${r.name} (หลุด)` : r.name)
      }
    }
  }

  private setLoad(tr: Truck, itemIndex: number) {
    if (itemIndex < 0 || itemIndex >= this.plan.order.length) {
      tr.load.setVisible(false)
      return
    }
    const key = ITEM_PICTURE[this.plan.order[itemIndex].id]
    if (tr.load.texture.key !== key) tr.load.setTexture(key).setDisplaySize(26, 26)
    tr.load.setVisible(true)
  }

  private placeTruck(tr: Truck, x: number, y: number) {
    tr.body.setPosition(x, y).setRotation(tr.rot)
    tr.load.setPosition(x, y)
    tr.tag.setPosition(x, y - 40)
  }

  private floatText(text: string, x: number, y: number, color: string) {
    const t = this.add
      .text(Phaser.Math.Clamp(x, 170, W - 170), y, text, { fontFamily: FONT, fontSize: '19px', color, fontStyle: 'bold', stroke: '#0f2a24', strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(35)
    this.tweens.add({ targets: t, y: y - 40, alpha: 0, duration: 1500, delay: 400, onComplete: () => t.destroy() })
  }
}
