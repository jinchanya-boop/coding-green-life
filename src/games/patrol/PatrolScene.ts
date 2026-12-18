import Phaser from 'phaser'
import { CATEGORY_LABEL, type WasteCategory } from '../../data/mission1Content'
import { sfx } from '../../lib/sfx'
import girlUrl from '../../assets/characters/green-girl.png'
import {
  BIN_CATS,
  CELL,
  COLS,
  H,
  MONSTERS,
  OFFSET_X,
  OFFSET_Y,
  ROUNDS,
  ROWS,
  W,
  ZONE_COLS,
  ZONE_NAMES,
  drawMonster,
  type PatrolItem,
  type RoundDef,
  type RoundNo,
} from './patrolContent'

const FLUENT = import.meta.glob('../../assets/games/fluent/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const KENNEY = import.meta.glob('../../assets/games/kenney/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const FONT = '"Kanit", "Sarabun", sans-serif'
const BAG_SIZE = 3
const MAX_LIVES = 3
const PLAYER_SPEED = 6.2 // cells per second
const POWER_MS = 6000

type Dir = 'up' | 'down' | 'left' | 'right'
const DIRS: Dir[] = ['up', 'down', 'left', 'right']
const DV: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const OPP: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' }

const BIN_COLOR: Record<string, number> = { organic: 0x22c55e, recycle: 0xeab308, general: 0x2563eb, hazardous: 0xef4444 }
const BIN_ICON: Record<string, string> = { organic: 'fallen_leaf', recycle: 'recycling_symbol', general: 'wastebasket', hazardous: 'biohazard' }
const BIN_SHORT: Record<string, string> = { organic: 'อินทรีย์', recycle: 'รีไซเคิล', general: 'ทั่วไป', hazardous: 'อันตราย' }

const THEME: Record<RoundNo, { floor: number; wall: number; edge: number }> = {
  1: { floor: 0xf3ead2, wall: 0x3f9b5a, edge: 0x8ee0a6 },
  2: { floor: 0xe5e9f0, wall: 0x475569, edge: 0x94a3b8 },
  3: { floor: 0xeaf7f6, wall: 0x0f766e, edge: 0x5eead4 },
}

export interface PatrolResult {
  score: number
  correct: number
  wrong: number
  totalItems: number
  cleaned: number
  livesLeft: number
  allDone: boolean
  reason: 'done' | 'time' | 'lives'
}

export interface PatrolInit {
  round: RoundNo
  onEnd: (r: PatrolResult) => void
}

interface Mover {
  c: number
  r: number
  dir: Dir | null
  prog: number
}

interface Monster extends Mover {
  img: Phaser.GameObjects.Image
  kind: number
  home: [number, number]
  loop?: [number, number][]
  loopIdx: number
  speed: number
}

interface MapItem {
  c: number
  r: number
  item: PatrolItem
  img: Phaser.GameObjects.Image
  zone: number
}

const px = (c: number) => OFFSET_X + c * CELL + CELL / 2
const py = (r: number) => OFFSET_Y + r * CELL + CELL / 2

export class PatrolScene extends Phaser.Scene {
  private cfg!: PatrolInit
  private def!: RoundDef
  private grid: string[][] = []
  private start = { c: 0, r: 0 }
  private gates: { c: number; r: number; zone: number; img: Phaser.GameObjects.Image; open: boolean }[] = []
  private bins = new Map<string, string>() // "c,r" -> category
  private bank: { c: number; r: number } | null = null
  private powers = new Map<string, Phaser.GameObjects.Image>()
  private items: MapItem[] = []
  private monsters: Monster[] = []

  private player!: Phaser.GameObjects.Image
  private me: Mover = { c: 0, r: 0, dir: null, prog: 0 }
  private wantDir: Dir | null = null
  private bag: PatrolItem[] = []
  private zone = 0
  private score = 0
  private correct = 0
  private wrong = 0
  private cleaned = 0
  private lives = MAX_LIVES
  private timeLeft = 0
  private running = false
  private ended = false
  private powerUntil = 0
  private invulnUntil = 0
  private lastFullMsg = 0
  private totalItems = 0

  // HUD
  private hearts: Phaser.GameObjects.Image[] = []
  private hudScore!: Phaser.GameObjects.Text
  private hudTimer!: Phaser.GameObjects.Text
  private hudInfo!: Phaser.GameObjects.Text
  private bagSlots: Phaser.GameObjects.Image[] = []
  private banner!: Phaser.GameObjects.Text

  constructor() {
    super('patrol')
  }

  init(data: PatrolInit) {
    this.cfg = data
    this.def = ROUNDS[data.round]
  }

  preload() {
    this.load.image('girl', girlUrl)
    for (const [p, url] of Object.entries(FLUENT)) this.load.image(p.split('/').pop()!.replace('.png', ''), url)
    for (const [p, url] of Object.entries(KENNEY)) this.load.image('k_' + p.split('/').pop()!.replace('.png', ''), url)
  }

  create() {
    this.timeLeft = this.def.seconds
    this.grid = this.def.maze.map((row) => row.split(''))
    this.makeTextures()
    this.drawMaze()
    this.placeThings()
    this.buildHud()

    const kb = this.input.keyboard!
    const map: Record<string, Dir> = {
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
      w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right',
    }
    kb.on('keydown', (e: KeyboardEvent) => {
      const d = map[e.key]
      if (d) this.steer(d)
    })
    kb.addCapture('UP,DOWN,LEFT,RIGHT,SPACE')
    // touch / mouse: tap on the side of the character you want to go to
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const dx = p.x - this.player.x
      const dy = p.y - this.player.y
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
      this.steer(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up')
    })
  }

  // ---------------------------------------------------------------- setup
  private makeTextures() {
    MONSTERS.forEach((m, i) => {
      for (const clean of [false, true]) {
        const key = `mon-${i}${clean ? '-clean' : ''}`
        if (this.textures.exists(key)) continue
        const tex = this.textures.createCanvas(key, 64, 64)!
        drawMonster(tex.getContext(), m.body, m.eye, clean)
        tex.refresh()
      }
    })
  }

  private isWall(c: number, r: number) {
    return r < 0 || r >= ROWS || c < 0 || c >= COLS || this.grid[r][c] === '#'
  }

  private drawMaze() {
    const th = THEME[this.def.round]
    const g = this.add.graphics().setDepth(0)
    g.fillStyle(0x0b2a24, 1).fillRect(0, 0, W, H)
    g.fillStyle(th.floor, 1).fillRect(OFFSET_X, OFFSET_Y, COLS * CELL, ROWS * CELL)
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        if (!this.isWall(c, r)) continue
        const x = OFFSET_X + c * CELL
        const y = OFFSET_Y + r * CELL
        g.fillStyle(th.wall, 1).fillRect(x, y, CELL, CELL)
        g.lineStyle(3, th.edge, 1)
        if (r > 0 && !this.isWall(c, r - 1)) g.lineBetween(x, y + 1.5, x + CELL, y + 1.5)
        if (r < ROWS - 1 && !this.isWall(c, r + 1)) g.lineBetween(x, y + CELL - 1.5, x + CELL, y + CELL - 1.5)
        if (c > 0 && !this.isWall(c - 1, r)) g.lineBetween(x + 1.5, y, x + 1.5, y + CELL)
        if (c < COLS - 1 && !this.isWall(c + 1, r)) g.lineBetween(x + CELL - 1.5, y, x + CELL - 1.5, y + CELL)
      }
    if (this.def.round === 1) {
      ZONE_COLS.forEach(([a, b], i) =>
        this.add
          .text(px((a + b) / 2), py(0), ZONE_NAMES[i], { fontFamily: FONT, fontSize: '15px', color: '#ffffff', fontStyle: 'bold' })
          .setOrigin(0.5)
          .setDepth(1),
      )
    }
    // pattern round: faint trails so the loops can be noticed
    if (this.def.loops) {
      this.def.loops.forEach((loop, i) => {
        const col = Phaser.Display.Color.HexStringToColor(MONSTERS[i % MONSTERS.length].body).color
        g.fillStyle(col, 0.22)
        for (const [c, r] of loop) g.fillCircle(px(c), py(r), 5)
      })
    }
  }

  private placeThings() {
    const open: { c: number; r: number }[] = []
    let monsterNo = 0
    const binCells: { c: number; r: number }[] = []
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const ch = this.grid[r][c]
        if (ch === 'P') this.start = { c, r }
        else if (ch === 'M') this.addMonster(monsterNo++, c, r)
        else if (ch === 'b') binCells.push({ c, r })
        else if (ch === 'K') this.bank = { c, r }
        else if (ch === 'T') {
          const img = this.add.image(px(c), py(r), 'shopping_bags').setDisplaySize(32, 32).setDepth(4)
          this.tweens.add({ targets: img, scale: img.scale * 1.18, duration: 500, yoyo: true, repeat: -1 })
          this.powers.set(`${c},${r}`, img)
        } else if (ch === 'G') {
          const zone = this.gates.length + 1
          const img = this.add.image(px(c), py(r), 'k_fence').setDisplaySize(CELL, CELL).setDepth(3)
          this.gates.push({ c, r, zone, img, open: false })
        } else if (ch === '.' && r >= 1 && r <= 9) open.push({ c, r })
      }
    // the first zone's gate is open from the start
    if (this.gates[0]) this.openGate(0, true)

    binCells.forEach((b, i) => {
      const cat = BIN_CATS[i]
      this.bins.set(`${b.c},${b.r}`, cat)
      const box = this.add.rectangle(px(b.c), py(b.r), CELL - 4, CELL - 4, BIN_COLOR[cat]).setDepth(2).setStrokeStyle(2, 0x0f172a)
      box.setData('cat', cat)
      this.add.image(px(b.c), py(b.r), BIN_ICON[cat]).setDisplaySize(28, 28).setDepth(3)
      this.add.text(px(b.c), py(b.r) + CELL / 2 + 9, BIN_SHORT[cat], { fontFamily: FONT, fontSize: '13px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5).setDepth(3)
    })
    if (this.bank) {
      this.add.rectangle(px(this.bank.c), py(this.bank.r), CELL - 4, CELL - 4, 0xeab308).setDepth(2).setStrokeStyle(2, 0x0f172a)
      this.add.image(px(this.bank.c), py(this.bank.r), 'bank').setDisplaySize(30, 30).setDepth(3)
      this.add.text(px(this.bank.c), py(this.bank.r) + CELL / 2 + 9, 'ธนาคารขยะ (รับเฉพาะรีไซเคิล)', { fontFamily: FONT, fontSize: '13px', color: '#fde68a', fontStyle: 'bold' }).setOrigin(0.5).setDepth(3)
    }

    // items: round 1 → inside each zone; others → anywhere open, away from the start
    const free = open.filter((p) => Math.abs(p.c - this.start.c) + Math.abs(p.r - this.start.r) > 2)
    Phaser.Utils.Array.Shuffle(free)
    const take = (pred: (p: { c: number; r: number }) => boolean) => {
      const i = free.findIndex(pred)
      return i >= 0 ? free.splice(i, 1)[0] : null
    }
    this.def.items.forEach((list, zone) => {
      for (const item of list) {
        const spot =
          this.def.round === 1
            ? take((p) => p.c >= ZONE_COLS[zone][0] && p.c <= ZONE_COLS[zone][1] && p.r <= 7)
            : take(() => true)
        if (!spot) continue
        const img = this.add.image(px(spot.c), py(spot.r), item.key).setDisplaySize(30, 30).setDepth(4)
        this.tweens.add({ targets: img, y: img.y - 3, duration: 600 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
        this.items.push({ c: spot.c, r: spot.r, item, img, zone })
      }
    })
    this.totalItems = this.def.round === 3 ? this.items.filter((i) => i.item.cat === 'recycle').length : this.items.length

    // pattern round: monsters walk fixed loops
    this.def.loops?.forEach((loop, i) => {
      const [c, r] = loop[0]
      const m = this.addMonster(i, c, r)
      m.loop = loop
      m.speed = this.def.monsterSpeed * (1 - i * 0.12)
    })

    this.me = { c: this.start.c, r: this.start.r, dir: null, prog: 0 }
    this.player = this.add.image(px(this.start.c), py(this.start.r), 'girl').setDisplaySize(32, 44).setDepth(10)
  }

  private addMonster(kind: number, c: number, r: number) {
    const img = this.add.image(px(c), py(r), `mon-${kind % MONSTERS.length}`).setDisplaySize(36, 36).setDepth(9)
    const m: Monster = { c, r, dir: null, prog: 0, img, kind: kind % MONSTERS.length, home: [c, r], loopIdx: 0, speed: this.def.monsterSpeed }
    this.monsters.push(m)
    return m
  }

  // ------------------------------------------------------------------ HUD
  private buildHud() {
    for (let i = 0; i < MAX_LIVES; i++) this.hearts.push(this.add.image(22 + i * 26, 18, 'k_hudHeart_full').setDisplaySize(22, 22).setDepth(30))
    this.hudScore = this.add.text(12, 32, '', { fontFamily: FONT, fontSize: '16px', color: '#fde68a', fontStyle: 'bold' }).setDepth(30)
    this.add
      .text(W / 2 - 60, 6, `รอบ ${this.def.round} · ${this.def.concept} — ${this.def.title}`, { fontFamily: FONT, fontSize: '17px', color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(0.5, 0)
      .setDepth(30)
    this.hudInfo = this.add.text(W / 2 - 60, 30, '', { fontFamily: FONT, fontSize: '14px', color: '#a7f3d0' }).setOrigin(0.5, 0).setDepth(30)
    this.add.text(W - 250, 8, 'กระเป๋า', { fontFamily: FONT, fontSize: '12px', color: '#cbd5e1' }).setDepth(30)
    for (let i = 0; i < BAG_SIZE; i++) {
      this.add.rectangle(W - 230 + i * 40, 36, 34, 34, 0xffffff, 0.12).setStrokeStyle(2, 0xffffff, 0.35).setDepth(30)
      this.bagSlots.push(this.add.image(W - 230 + i * 40, 36, 'tangerine').setDisplaySize(28, 28).setDepth(31).setVisible(false))
    }
    this.hudTimer = this.add.text(W - 14, 14, '', { fontFamily: FONT, fontSize: '24px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(1, 0).setDepth(30)
    this.banner = this.add
      .text(W / 2, H / 2, 'กดลูกศร / W A S D หรือแตะจอ เพื่อเริ่ม', {
        fontFamily: FONT,
        fontSize: '28px',
        color: '#ffffff',
        fontStyle: 'bold',
        backgroundColor: 'rgba(11,42,36,0.88)',
        padding: { x: 18, y: 10 },
      })
      .setOrigin(0.5)
      .setDepth(40)
    this.tweens.add({ targets: this.banner, alpha: 0.55, duration: 650, yoyo: true, repeat: -1 })
    this.refreshHud()
  }

  private refreshHud() {
    this.hearts.forEach((h, i) => h.setTexture(i < this.lives ? 'k_hudHeart_full' : 'k_hudHeart_empty').setDisplaySize(22, 22))
    this.hudScore.setText(`คะแนน ${this.score}`)
    this.hudTimer.setText(`⏱ ${Math.ceil(this.timeLeft)}`)
    this.hudTimer.setColor(this.timeLeft <= 10 ? '#fca5a5' : '#ffffff')
    this.bagSlots.forEach((s, i) => {
      const it = this.bag[i]
      s.setVisible(!!it)
      if (it) s.setTexture(it.key).setDisplaySize(28, 28)
    })
    if (this.def.round === 1) {
      this.hudInfo.setText(ZONE_NAMES.map((z, i) => `${i < this.zone ? '☑' : i === this.zone ? '▶' : '☐'} ${z}`).join('   →   '))
    } else if (this.def.round === 3) {
      const left = this.items.filter((i) => i.item.cat === 'recycle').length + this.bag.filter((b) => b.cat === 'recycle').length
      this.hudInfo.setText(`ขยะรีไซเคิลที่ยังต้องขาย: ${left} ชิ้น`)
    } else {
      this.hudInfo.setText(`ขยะที่ยังเหลือ: ${this.items.length + this.bag.length} ชิ้น · ทิ้งถูก ${this.correct} · ผิด ${this.wrong}`)
    }
  }

  // -------------------------------------------------------------- movement
  private steer(d: Dir) {
    if (this.ended) return
    if (!this.running) {
      this.running = true
      this.tweens.killTweensOf(this.banner)
      this.banner.setVisible(false)
    }
    this.wantDir = d
    // reverse on the spot, like the classic maze games
    if (this.me.dir && d === OPP[this.me.dir] && this.me.prog > 0) {
      const [dx, dy] = DV[this.me.dir]
      this.me.c += dx
      this.me.r += dy
      this.me.prog = 1 - this.me.prog
      this.me.dir = d
    }
  }

  private canPlayer(c: number, r: number, d: Dir) {
    const [dx, dy] = DV[d]
    const nc = c + dx
    const nr = r + dy
    if (this.isWall(nc, nr)) return false
    const gate = this.gates.find((g) => g.c === nc && g.r === nr)
    return !gate || gate.open
  }

  private canMonster(m: Monster, d: Dir) {
    const [dx, dy] = DV[d]
    const nc = m.c + dx
    const nr = m.r + dy
    if (this.isWall(nc, nr)) return false
    const ch = this.grid[nr][nc]
    return ch !== 'G' && ch !== 'b' && ch !== 'K' && nr <= 9 && !(this.def.round === 1 && nr >= 8)
  }

  update(_t: number, deltaMs: number) {
    if (!this.running || this.ended) return
    const dt = Math.min(deltaMs, 50) / 1000
    const now = this.time.now
    this.timeLeft -= dt
    if (this.timeLeft <= 0) {
      this.timeLeft = 0
      this.end('time')
      return
    }

    // player
    const me = this.me
    if (!me.dir && this.wantDir && this.canPlayer(me.c, me.r, this.wantDir)) me.dir = this.wantDir
    if (me.dir) {
      me.prog += PLAYER_SPEED * dt
      while (me.prog >= 1 && me.dir) {
        const [dx, dy] = DV[me.dir]
        me.c += dx
        me.r += dy
        me.prog -= 1
        this.arrive(me.c, me.r)
        if (this.ended) return
        if (this.wantDir && this.canPlayer(me.c, me.r, this.wantDir)) me.dir = this.wantDir
        else if (!this.canPlayer(me.c, me.r, me.dir)) {
          me.dir = null
          me.prog = 0
        }
      }
    }
    const [mdx, mdy] = me.dir ? DV[me.dir] : [0, 0]
    this.player.setPosition(px(me.c + mdx * me.prog), py(me.r + mdy * me.prog))
    if (me.dir === 'left') this.player.setFlipX(true)
    else if (me.dir === 'right') this.player.setFlipX(false)
    this.player.setAngle(me.dir ? Math.sin(now / 70) * 6 : 0)
    this.player.setAlpha(now < this.invulnUntil ? (Math.floor(now / 100) % 2 ? 0.4 : 1) : 1)

    // monsters
    const powered = now < this.powerUntil
    for (const m of this.monsters) {
      this.moveMonster(m, dt, powered)
      const blink = powered && this.powerUntil - now < 1500 && Math.floor(now / 150) % 2
      m.img.setTexture(`mon-${m.kind}${powered && !blink ? '-clean' : ''}`).setDisplaySize(36, 36)
      if (Phaser.Math.Distance.Between(m.img.x, m.img.y, this.player.x, this.player.y) < CELL * 0.62) {
        if (powered) this.cleanMonster(m)
        else if (now >= this.invulnUntil) this.hurt()
        if (this.ended) return
      }
    }
    if (Math.floor(this.timeLeft * 4) !== Math.floor((this.timeLeft + dt) * 4)) this.refreshHud()
  }

  private moveMonster(m: Monster, dt: number, powered: boolean) {
    const speed = m.speed * (powered ? 0.6 : 1)
    if (m.loop) {
      m.prog += speed * dt
      while (m.prog >= 1) {
        m.prog -= 1
        m.loopIdx = (m.loopIdx + 1) % m.loop.length
      }
      const [c0, r0] = m.loop[m.loopIdx]
      const [c1, r1] = m.loop[(m.loopIdx + 1) % m.loop.length]
      m.c = c0
      m.r = r0
      m.img.setPosition(px(c0 + (c1 - c0) * m.prog), py(r0 + (r1 - r0) * m.prog))
      return
    }
    if (!m.dir) m.dir = this.pickDir(m, powered)
    if (!m.dir) return
    m.prog += speed * dt
    while (m.prog >= 1 && m.dir) {
      const [dx, dy] = DV[m.dir]
      m.c += dx
      m.r += dy
      m.prog -= 1
      m.dir = this.pickDir(m, powered)
    }
    const [dx, dy] = m.dir ? DV[m.dir] : [0, 0]
    m.img.setPosition(px(m.c + dx * m.prog), py(m.r + dy * m.prog))
  }

  /** At a crossing: half the time head for the player (or away when powered), otherwise wander. */
  private pickDir(m: Monster, powered: boolean): Dir | null {
    let opts = DIRS.filter((d) => this.canMonster(m, d))
    if (opts.length > 1 && m.dir) opts = opts.filter((d) => d !== OPP[m.dir!])
    if (!opts.length) return null
    const dist = (d: Dir) => {
      const [dx, dy] = DV[d]
      return Math.abs(m.c + dx - this.me.c) + Math.abs(m.r + dy - this.me.r)
    }
    if (powered) return opts.reduce((a, b) => (dist(b) > dist(a) ? b : a))
    if (Math.random() < 0.5) return opts.reduce((a, b) => (dist(b) < dist(a) ? b : a))
    return opts[Math.floor(Math.random() * opts.length)]
  }

  // ---------------------------------------------------------------- events
  private arrive(c: number, r: number) {
    const key = `${c},${r}`
    const idx = this.items.findIndex((i) => i.c === c && i.r === r)
    if (idx >= 0) {
      if (this.bag.length >= BAG_SIZE) {
        if (this.time.now - this.lastFullMsg > 1500) {
          this.lastFullMsg = this.time.now
          this.float('กระเป๋าเต็ม! ไปทิ้งก่อนนะ', '#fde68a')
          sfx.bad()
        }
      } else {
        const it = this.items.splice(idx, 1)[0]
        it.img.destroy()
        this.bag.push(it.item)
        sfx.pop()
        this.float(it.item.name, '#ffffff')
        if (this.def.round === 1) this.checkZone()
      }
    }
    const power = this.powers.get(key)
    if (power) {
      power.destroy()
      this.powers.delete(key)
      this.powerUntil = this.time.now + POWER_MS
      sfx.levelUp()
      this.float('ถุงผ้าพลังรักษ์โลก! ไล่มลพิษได้แล้ว', '#7dd3fc')
    }
    const bin = this.bins.get(key)
    if (bin) this.dropAt(bin)
    if (this.bank && this.bank.c === c && this.bank.r === r) this.sellAtBank()
    this.refreshHud()
    this.checkDone()
  }

  private dropAt(bin: string) {
    if (!this.bag.length) {
      this.float('กระเป๋าว่าง — ไปเก็บขยะก่อน', '#e2e8f0')
      return
    }
    // ถังรับเฉพาะขยะประเภทของตัวเอง ชิ้นอื่นยังอยู่ในกระเป๋า ให้เดินไปทิ้งถังที่ถูกต่อ
    const match = this.bag.filter((it) => it.cat === bin)
    const keep = this.bag.filter((it) => it.cat !== bin)
    if (!match.length) {
      // เดินเข้าถังที่ไม่ตรงกับขยะชิ้นไหนเลย = เลือกถังผิด
      this.wrong++
      this.score -= 5
      sfx.bad()
      this.cameras.main.shake(180, 0.006)
      this.float(`ผิดถัง −5 · ไม่มีขยะชิ้นไหนเป็นของ${CATEGORY_LABEL[bin as WasteCategory]}`, '#fecaca', 2200)
      return
    }
    this.correct += match.length
    this.score += match.length * 10
    this.bag = keep
    sfx.good()
    this.float(
      keep.length
        ? `ทิ้งถูก ${match.length} ชิ้น +${match.length * 10} · เหลือ ${keep.length} ชิ้น ไปถังอื่นต่อ`
        : `ทิ้งถูกถังทั้งหมด! +${match.length * 10}`,
      '#bbf7d0',
      keep.length ? 2000 : undefined,
    )
  }

  private sellAtBank() {
    if (!this.bag.length) {
      this.float('กระเป๋าว่าง — ไปเก็บขยะรีไซเคิลมาขายนะ', '#e2e8f0')
      return
    }
    const ok = this.bag.filter((b) => b.cat === 'recycle')
    const no = this.bag.filter((b) => b.cat !== 'recycle')
    this.correct += ok.length
    this.wrong += no.length
    this.score += ok.length * 10 - no.length * 5
    this.bag = []
    if (no.length) {
      sfx.bad()
      this.float(`ธนาคารไม่รับ "${no[0].name}" — มันไม่ใช่ขยะรีไซเคิล`, '#fecaca', 2400)
    } else {
      sfx.good()
      this.float(`ขายได้ ${ok.length} ชิ้น! +${ok.length * 10}`, '#bbf7d0')
    }
  }

  private checkZone() {
    const left = this.items.filter((i) => i.zone === this.zone).length
    if (left > 0 || this.zone >= ZONE_NAMES.length - 1) return
    this.zone++
    this.openGate(this.zone)
    sfx.levelUp()
    this.float(`โซน${ZONE_NAMES[this.zone - 1]}เรียบร้อย! เปิดโซน${ZONE_NAMES[this.zone]}แล้ว`, '#bbf7d0', 2200)
  }

  private openGate(i: number, silent = false) {
    const g = this.gates[i]
    if (!g || g.open) return
    g.open = true
    if (silent) g.img.setVisible(false)
    else this.tweens.add({ targets: g.img, alpha: 0, scale: g.img.scale * 1.6, duration: 500, onComplete: () => g.img.setVisible(false) })
  }

  private checkDone() {
    const done =
      this.def.round === 3
        ? !this.items.some((i) => i.item.cat === 'recycle') && !this.bag.some((b) => b.cat === 'recycle')
        : this.items.length === 0 && this.bag.length === 0
    if (done) this.end('done')
  }

  private cleanMonster(m: Monster) {
    this.cleaned++
    this.score += 15
    sfx.good()
    this.float(`${MONSTERS[m.kind].name} กลายเป็นอากาศสะอาด! +15`, '#7dd3fc')
    if (m.loop) {
      m.loopIdx = 0
      m.prog = 0
    } else {
      m.c = m.home[0]
      m.r = m.home[1]
      m.dir = null
      m.prog = 0
    }
  }

  private hurt() {
    this.lives--
    sfx.bad()
    this.cameras.main.shake(250, 0.01)
    this.refreshHud()
    if (this.lives <= 0) {
      this.end('lives')
      return
    }
    this.float('โดนมลพิษ! กลับจุดเริ่มต้น', '#fca5a5')
    this.me = { c: this.start.c, r: this.start.r, dir: null, prog: 0 }
    this.wantDir = null
    this.invulnUntil = this.time.now + 2000
  }

  private end(reason: PatrolResult['reason']) {
    if (this.ended) return
    this.ended = true
    const allDone = reason === 'done'
    if (allDone) this.score += 20
    this.refreshHud()
    const msg = allDone ? 'ภารกิจสำเร็จ! +20' : reason === 'time' ? 'หมดเวลา!' : 'หัวใจหมดแล้ว!'
    this.banner.setText(msg).setVisible(true).setAlpha(1).setScale(0.6)
    this.tweens.add({ targets: this.banner, scale: 1, duration: 350, ease: 'Back.out' })
    if (allDone) sfx.levelUp()
    else sfx.end()
    this.time.delayedCall(1400, () =>
      this.cfg.onEnd({
        score: Math.max(0, this.score),
        correct: this.correct,
        wrong: this.wrong,
        totalItems: this.totalItems,
        cleaned: this.cleaned,
        livesLeft: this.lives,
        allDone,
        reason,
      }),
    )
  }

  private float(text: string, color: string, ms = 1500) {
    const t = this.add
      .text(Phaser.Math.Clamp(this.player.x, 200, W - 200), this.player.y - 34, text, {
        fontFamily: FONT,
        fontSize: '17px',
        color,
        fontStyle: 'bold',
        stroke: '#0f2a24',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(35)
    this.tweens.add({ targets: t, y: t.y - 36, alpha: 0, duration: ms, delay: 300, onComplete: () => t.destroy() })
  }
}

