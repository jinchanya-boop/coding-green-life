import Phaser from 'phaser'
import { sfx } from '../../lib/sfx'
import { BIN_INFO, CONDITIONS, H, LEVELS, PROCESSES, W, type FactoryItem, type Flow, type LevelNo, type ProcId } from './factoryContent'
import type { WasteCategory } from '../../data/mission1Content'

const FLUENT = import.meta.glob('../../assets/games/fluent/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const FONT = '"Kanit", "Sarabun", sans-serif'

const BELT_Y = 178
const SCAN_X = 330
const DIA_X = 640
const DIA_Y = 178
const BTN_Y = 330
const BIN_Y = 462
const START_MS = 5200
const END_MS = 2300

export interface RushResult {
  correct: number
  wrong: number
  bestCombo: number
  score: number
}

interface RushInit {
  level: LevelNo
  flow: Flow
  onEnd: (r: RushResult) => void
}

const hex = (s: string) => Phaser.Display.Color.HexStringToColor(s).color

/** "Rush hour": the student *is* the IF diamond — answer ใช่/ไม่ใช่ before the item jams. */
export class RushScene extends Phaser.Scene {
  private cfg!: RushInit
  private flow!: Flow
  private items: FactoryItem[] = []
  private queue: FactoryItem[] = []
  private cur: FactoryItem | null = null
  private curImg: Phaser.GameObjects.Image | null = null
  private queueImgs: Phaser.GameObjects.Image[] = []
  private ptr = 0
  private running = false
  private busy = false
  private startedAt = 0
  private totalMs = 40000
  private deadline = 0
  private askMs = START_MS
  private correct = 0
  private wrong = 0
  private combo = 0
  private bestCombo = 0
  private score = 0
  private binPos = new Map<WasteCategory, { x: number; y: number; box: Phaser.GameObjects.Rectangle }>()

  private belt!: Phaser.GameObjects.TileSprite
  private diaG!: Phaser.GameObjects.Graphics
  private ifLabel!: Phaser.GameObjects.Text
  private condText!: Phaser.GameObjects.Text
  private bar!: Phaser.GameObjects.Rectangle
  private hudScore!: Phaser.GameObjects.Text
  private hudCombo!: Phaser.GameObjects.Text
  private hudTime!: Phaser.GameObjects.Text
  private msg!: Phaser.GameObjects.Text
  private overlay!: Phaser.GameObjects.Container

  constructor() {
    super('rush')
  }

  init(data: RushInit) {
    this.cfg = data
    this.flow = data.flow
    this.items = LEVELS[data.level].items
    this.totalMs = LEVELS[data.level].rushSeconds * 1000
  }

  preload() {
    for (const [p, url] of Object.entries(FLUENT)) this.load.image(p.split('/').pop()!.replace('.png', ''), url)
  }

  create() {
    this.drawFactory()
    this.drawDiamond()
    this.drawButtons()
    this.drawBins()
    this.drawHud()
    this.fillQueue()
    this.showQueue()
    this.showIntro()

    const kb = this.input.keyboard!
    kb.on('keydown', (e: KeyboardEvent) => {
      if (!this.running) {
        if (this.overlay.visible) this.begin()
        return
      }
      const k = e.key.toLowerCase()
      if (k === 'arrowleft' || k === 'a' || k === 'y') this.answer(true)
      else if (k === 'arrowright' || k === 'd' || k === 'n') this.answer(false)
    })
  }

  // ------------------------------------------------------------------ drawing
  private drawFactory() {
    const g = this.add.graphics()
    g.fillGradientStyle(0x123c35, 0x123c35, 0x0b2420, 0x0b2420, 1)
    g.fillRect(0, 0, W, H)
    // wall panels
    g.lineStyle(2, 0x1d5249, 0.6)
    for (let x = 0; x < W; x += 120) g.lineBetween(x, 52, x, 260)
    g.fillStyle(0x0a1f1b, 1).fillRect(0, 0, W, 52)
    this.add.image(40, 26, 'factory').setDisplaySize(34, 34)
    this.add.text(64, 26, 'ชั่วโมงเร่งด่วน!', { fontFamily: FONT, fontSize: '20px', color: '#fde68a', fontStyle: 'bold' }).setOrigin(0, 0.5)
    // gears
    ;[
      [890, 96, 46],
      [930, 140, 30],
    ].forEach(([x, y, s], i) => {
      const gear = this.add.image(x, y, 'gear').setDisplaySize(s, s).setAlpha(0.5)
      this.tweens.add({ targets: gear, angle: i ? -360 : 360, duration: 6000, repeat: -1 })
    })

    // conveyor belt
    const t = this.make.graphics({}, false)
    t.fillStyle(0x334155).fillRect(0, 0, 40, 26)
    t.fillStyle(0x475569).fillRect(0, 0, 20, 26)
    t.generateTexture('beltStripe', 40, 26)
    t.destroy()
    this.belt = this.add.tileSprite(SCAN_X / 2 - 10, BELT_Y + 44, SCAN_X + 20, 26, 'beltStripe')
    g.fillStyle(0x1e293b).fillRect(0, BELT_Y + 57, SCAN_X + 10, 10)
    for (let x = 16; x < SCAN_X; x += 44) g.fillStyle(0x64748b).fillCircle(x, BELT_Y + 62, 6)

    // scanner pad
    g.fillStyle(0x0f766e).fillRoundedRect(SCAN_X - 56, BELT_Y + 30, 112, 30, 8)
    g.lineStyle(3, 0x5eead4).strokeRoundedRect(SCAN_X - 56, BELT_Y + 30, 112, 30, 8)
    this.add.text(SCAN_X, BELT_Y + 45, 'INPUT', { fontFamily: FONT, fontSize: '13px', color: '#ccfbf1', fontStyle: 'bold' }).setOrigin(0.5)
    const beam = this.add.rectangle(SCAN_X, BELT_Y - 10, 100, 4, 0x5eead4, 0.6)
    this.tweens.add({ targets: beam, y: BELT_Y + 26, duration: 700, yoyo: true, repeat: -1 })

    // arrow scanner → diamond
    g.lineStyle(4, 0x5eead4, 0.8).lineBetween(SCAN_X + 66, DIA_Y, DIA_X - 175, DIA_Y)
    g.fillStyle(0x5eead4).fillTriangle(DIA_X - 175, DIA_Y - 9, DIA_X - 175, DIA_Y + 9, DIA_X - 162, DIA_Y)

    this.msg = this.add
      .text(W / 2, 282, '', { fontFamily: FONT, fontSize: '17px', color: '#fecaca', fontStyle: 'bold', align: 'center', wordWrap: { width: 860 } })
      .setOrigin(0.5)
      .setDepth(20)
  }

  private drawDiamond() {
    this.diaG = this.add.graphics()
    this.paintDiamond(0x0e7490)
    this.ifLabel = this.add.text(DIA_X, DIA_Y - 44, 'IF', { fontFamily: FONT, fontSize: '15px', color: '#a5f3fc', fontStyle: 'bold' }).setOrigin(0.5)
    this.condText = this.add
      .text(DIA_X, DIA_Y + 4, '', { fontFamily: FONT, fontSize: '22px', color: '#ffffff', fontStyle: 'bold', align: 'center', wordWrap: { width: 230 } })
      .setOrigin(0.5)
    this.add.rectangle(DIA_X, DIA_Y + 92, 300, 10, 0x0f172a).setStrokeStyle(1, 0x334155)
    this.bar = this.add.rectangle(DIA_X - 150, DIA_Y + 92, 300, 10, 0x5eead4).setOrigin(0, 0.5)
  }

  private paintDiamond(fill: number) {
    const g = this.diaG
    g.clear()
    const w = 170
    const h = 78
    const pts = [new Phaser.Math.Vector2(DIA_X, DIA_Y - h), new Phaser.Math.Vector2(DIA_X + w, DIA_Y), new Phaser.Math.Vector2(DIA_X, DIA_Y + h), new Phaser.Math.Vector2(DIA_X - w, DIA_Y)]
    g.fillStyle(fill, 1).fillPoints(pts, true)
    g.lineStyle(4, 0xa5f3fc, 1).strokePoints(pts, true)
  }

  private drawButtons() {
    const mk = (x: number, label: string, sub: string, col: number, yes: boolean) => {
      const c = this.add.container(x, BTN_Y)
      const bg = this.add.rectangle(0, 0, 250, 66, col).setStrokeStyle(3, 0xffffff, 0.8)
      const t = this.add.text(0, -6, label, { fontFamily: FONT, fontSize: '26px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5)
      const s = this.add.text(0, 22, sub, { fontFamily: FONT, fontSize: '12px', color: '#e2e8f0' }).setOrigin(0.5)
      c.add([bg, t, s])
      bg.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        this.tweens.add({ targets: c, scale: 0.94, duration: 70, yoyo: true })
        if (!this.running) {
          if (this.overlay.visible) this.begin()
          return
        }
        this.answer(yes)
      })
    }
    mk(W / 2 - 150, '✓ ใช่', 'แตะ หรือกด ← / A', 0x16a34a, true)
    mk(W / 2 + 150, '✗ ไม่ใช่', 'แตะ หรือกด → / D', 0xdc2626, false)
  }

  private drawBins() {
    const bins: WasteCategory[] = []
    for (const r of this.flow.rows) if (r.bin && !bins.includes(r.bin)) bins.push(r.bin)
    if (this.flow.elseBin && !bins.includes(this.flow.elseBin)) bins.push(this.flow.elseBin)
    const gap = 190
    const x0 = W / 2 - ((bins.length - 1) * gap) / 2
    bins.forEach((cat, i) => {
      const x = x0 + i * gap
      const info = BIN_INFO[cat]
      const box = this.add.rectangle(x, BIN_Y, 150, 84, hex(info.color)).setStrokeStyle(3, hex(info.dark))
      this.add.rectangle(x, BIN_Y - 46, 162, 12, hex(info.dark))
      this.add.image(x, BIN_Y - 8, info.icon).setDisplaySize(40, 40)
      this.add.text(x, BIN_Y + 28, info.name, { fontFamily: FONT, fontSize: '14px', color: info.text, fontStyle: 'bold' }).setOrigin(0.5)
      this.binPos.set(cat, { x, y: BIN_Y, box })
    })
  }

  private drawHud() {
    this.hudScore = this.add.text(W / 2 - 60, 26, 'คะแนน 0', { fontFamily: FONT, fontSize: '20px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5)
    this.hudCombo = this.add.text(W / 2 + 110, 26, '', { fontFamily: FONT, fontSize: '18px', color: '#fbbf24', fontStyle: 'bold' }).setOrigin(0.5)
    this.hudTime = this.add.text(W - 70, 26, '', { fontFamily: FONT, fontSize: '22px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5)
    this.hudTime.setText(`⏱ ${Math.ceil(this.totalMs / 1000)}`)
  }

  private showIntro() {
    const bg = this.add.rectangle(W / 2, H / 2, W, H, 0x020617, 0.78)
    const panel = this.add.rectangle(W / 2, H / 2, 640, 280, 0x10302a).setStrokeStyle(3, 0xfbbf24)
    const t1 = this.add.text(W / 2, H / 2 - 92, '⚡ ชั่วโมงเร่งด่วน', { fontFamily: FONT, fontSize: '32px', color: '#fde68a', fontStyle: 'bold' }).setOrigin(0.5)
    const t2 = this.add
      .text(
        W / 2,
        H / 2 - 10,
        'ขยะไหลมาเร็วขึ้นเรื่อย ๆ — ตอนนี้ "เธอ" คือกล่อง IF ของเครื่อง!\nดูคำถามในข้าวหลามตัด แล้วตอบ ใช่ / ไม่ใช่ ให้ทันก่อนแถบเวลาหมด\nตอบถูกติดกันได้คอมโบ ⭐',
        { fontFamily: FONT, fontSize: '18px', color: '#ffffff', align: 'center', lineSpacing: 8 },
      )
      .setOrigin(0.5)
    const t3 = this.add.text(W / 2, H / 2 + 92, 'แตะปุ่ม หรือกดแป้นใดก็ได้เพื่อเริ่ม ▶', { fontFamily: FONT, fontSize: '18px', color: '#5eead4', fontStyle: 'bold' }).setOrigin(0.5)
    this.tweens.add({ targets: t3, alpha: 0.4, duration: 600, yoyo: true, repeat: -1 })
    this.overlay = this.add.container(0, 0, [bg, panel, t1, t2, t3]).setDepth(50)
    bg.setInteractive().on('pointerdown', () => this.begin())
  }

  private begin() {
    if (this.running || !this.overlay.visible) return
    this.overlay.setVisible(false)
    this.running = true
    this.startedAt = this.time.now
    sfx.levelUp()
    this.nextItem()
  }

  // ------------------------------------------------------------------ flow
  private fillQueue() {
    while (this.queue.length < 6) this.queue.push(...Phaser.Utils.Array.Shuffle([...this.items]))
  }

  private showQueue() {
    this.queueImgs.forEach((i) => i.destroy())
    this.queueImgs = this.queue.slice(0, 3).map((it, i) => this.add.image(SCAN_X - 100 - i * 88, BELT_Y + 6, it.key).setDisplaySize(52, 52).setAlpha(1 - i * 0.2))
  }

  private nextItem() {
    if (!this.running) return
    this.fillQueue()
    this.cur = this.queue.shift()!
    this.showQueue()
    this.ptr = 0
    this.curImg = this.add.image(SCAN_X - 100, BELT_Y + 6, this.cur.key).setDisplaySize(52, 52).setDepth(10)
    this.busy = true
    this.tweens.add({
      targets: this.curImg,
      x: SCAN_X,
      y: BELT_Y - 8,
      displayWidth: 84,
      displayHeight: 84,
      duration: 220,
      ease: 'Quad.out',
      onComplete: () => {
        this.busy = false
        this.ask()
      },
    })
    this.add
      .text(SCAN_X, BELT_Y - 70, this.cur.name, { fontFamily: FONT, fontSize: '16px', color: '#ffffff', fontStyle: 'bold', backgroundColor: '#0f172acc', padding: { x: 8, y: 3 } })
      .setOrigin(0.5)
      .setDepth(11)
      .setName('curName')
  }

  private ask() {
    const row = this.flow.rows[this.ptr]
    this.ifLabel.setText(this.ptr === 0 ? `IF ข้อ 1/${this.flow.rows.length}` : `ELSE IF ข้อ ${this.ptr + 1}/${this.flow.rows.length}`)
    this.condText.setText(CONDITIONS[row.cond!].label)
    this.paintDiamond(0x0e7490)
    this.condText.setScale(0.7)
    this.tweens.add({ targets: this.condText, scale: 1, duration: 160, ease: 'Back.out' })
    const p = Math.min(1, (this.time.now - this.startedAt) / this.totalMs)
    this.askMs = START_MS + (END_MS - START_MS) * p
    this.deadline = this.time.now + this.askMs
  }

  private answer(yes: boolean) {
    if (!this.running || this.busy || !this.cur) return
    const row = this.flow.rows[this.ptr]
    const cond = CONDITIONS[row.cond!]
    const truth = cond.test(this.cur)
    if (yes !== truth) {
      this.fail(`"${this.cur.name}" — ${cond.short} ต้องตอบ "${truth ? 'ใช่' : 'ไม่ใช่'}"`)
      return
    }
    sfx.pop()
    if (yes) {
      this.paintDiamond(0x15803d)
      this.sendTo(row.bin!, row.procs.filter((p): p is ProcId => p !== null))
      return
    }
    this.paintDiamond(0x9f1239)
    this.ptr++
    if (this.ptr >= this.flow.rows.length) {
      this.ifLabel.setText('ELSE')
      this.condText.setText('ไม่ใช่ทุกข้อ')
      this.sendTo(this.flow.elseBin!, [])
    } else {
      this.busy = true
      this.time.delayedCall(140, () => {
        this.busy = false
        this.ask()
      })
    }
  }

  private sendTo(bin: WasteCategory, procs: ProcId[]) {
    const img = this.curImg!
    const target = this.binPos.get(bin)!
    this.busy = true
    this.combo++
    this.bestCombo = Math.max(this.bestCombo, this.combo)
    this.correct++
    const gain = 10 + Math.min(this.combo - 1, 5) * 2
    this.score += gain
    if (this.combo >= 3) sfx.combo(this.combo)
    else sfx.good()
    // PROCESS icons pop above the item
    procs.forEach((p, i) => {
      const ic = this.add.image(img.x - 20 + i * 40, img.y - 60, PROCESSES[p].icon).setDisplaySize(34, 34).setDepth(12).setScale(0)
      this.tweens.add({ targets: ic, scale: 34 / ic.width, duration: 140, delay: i * 90, yoyo: true, hold: 220, onComplete: () => ic.destroy() })
    })
    if (procs.includes('flatten')) this.tweens.add({ targets: img, displayHeight: 44, duration: 160, delay: 200 })
    this.removeName()
    this.tweens.add({
      targets: img,
      x: target.x,
      y: target.y - 20,
      displayWidth: 46,
      displayHeight: procs.includes('flatten') ? 26 : 46,
      duration: 380,
      delay: procs.length ? 320 : 40,
      ease: 'Quad.in',
      onComplete: () => {
        img.destroy()
        this.tweens.add({ targets: target.box, scaleY: 1.08, duration: 80, yoyo: true })
        this.floatText(target.x, target.y - 60, `+${gain}`, '#bbf7d0')
        this.refreshHud()
        this.nextItem()
      },
    })
    this.refreshHud()
  }

  private fail(text: string) {
    this.wrong++
    this.combo = 0
    this.score -= 5
    this.busy = true
    sfx.bad()
    this.cameras.main.shake(160, 0.006)
    this.paintDiamond(0x7f1d1d)
    this.msg.setText(`✗ ${text}`).setAlpha(1)
    this.tweens.killTweensOf(this.msg)
    this.tweens.add({ targets: this.msg, alpha: 0, delay: 1800, duration: 400 })
    const img = this.curImg!
    img.setTint(0xff8a8a)
    this.removeName()
    this.tweens.add({
      targets: img,
      y: img.y + 70,
      angle: 160,
      alpha: 0,
      duration: 650,
      onComplete: () => {
        img.destroy()
        this.nextItem()
      },
    })
    this.refreshHud()
  }

  private removeName() {
    this.children.getByName('curName')?.destroy()
  }

  private floatText(x: number, y: number, s: string, color: string) {
    const t = this.add.text(x, y, s, { fontFamily: FONT, fontSize: '22px', color, fontStyle: 'bold' }).setOrigin(0.5).setDepth(30)
    this.tweens.add({ targets: t, y: y - 30, alpha: 0, duration: 800, onComplete: () => t.destroy() })
  }

  private refreshHud() {
    this.hudScore.setText(`คะแนน ${Math.max(0, this.score)}`)
    this.hudCombo.setText(this.combo >= 2 ? `⭐ คอมโบ x${this.combo}` : '')
  }

  update(_t: number, dt: number) {
    if (!this.running) return
    this.belt.tilePositionX -= dt * 0.08
    const left = Math.max(0, this.totalMs - (this.time.now - this.startedAt))
    this.hudTime.setText(`⏱ ${Math.ceil(left / 1000)}`)
    if (left <= 0) {
      this.finish()
      return
    }
    if (!this.busy && this.cur) {
      const remain = this.deadline - this.time.now
      const frac = Phaser.Math.Clamp(remain / this.askMs, 0, 1)
      this.bar.width = 300 * frac
      this.bar.fillColor = frac > 0.5 ? 0x5eead4 : frac > 0.25 ? 0xfbbf24 : 0xef4444
      if (remain <= 0) this.fail(`ช้าไป! เครื่องติด — ${CONDITIONS[this.flow.rows[this.ptr].cond!].short} ต้องตอบ "${CONDITIONS[this.flow.rows[this.ptr].cond!].test(this.cur) ? 'ใช่' : 'ไม่ใช่'}"`)
    }
  }

  private finish() {
    if (!this.running) return
    this.running = false
    sfx.end()
    const t = this.add
      .text(W / 2, H / 2 - 30, 'หมดเวลา! โรงงานปิดกะแล้ว', { fontFamily: FONT, fontSize: '36px', color: '#fde68a', fontStyle: 'bold', stroke: '#0f172a', strokeThickness: 6 })
      .setOrigin(0.5)
      .setDepth(60)
      .setScale(0.6)
    this.tweens.add({ targets: t, scale: 1, duration: 300, ease: 'Back.out' })
    this.time.delayedCall(1300, () =>
      this.cfg.onEnd({ correct: this.correct, wrong: this.wrong, bestCombo: this.bestCombo, score: Math.max(0, this.score) }),
    )
  }
}
