import Phaser from 'phaser'
import { CATEGORY_INFO, RUNNER_ITEMS, RUNNER_TIPS, type RunnerCategory, type RunnerItem } from './runnerContent'
import { sfx } from '../../lib/sfx'
import girlUrl from '../../assets/characters/green-girl.png'

// Every Fluent 3D emoji picture, keyed by file name (e.g. "banana")
const FLUENT = import.meta.glob('../../assets/games/fluent/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
// Kenney scenery (CC0), loaded with a "k_" prefix (e.g. "k_bush")
const KENNEY = import.meta.glob('../../assets/games/kenney/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const DECOR_KEYS = ['k_bush', 'k_bush', 'k_fence', 'k_rock', 'k_sign', 'k_mushroomRed', 'k_plantPurple', 'deciduous_tree', 'evergreen_tree']

export const W = 960
export const H = 540
const GROUND_Y = 452
const PLAYER_X = 210
const GRAVITY = 2300
const JUMP_V = -860
const DOUBLE_JUMP_V = -760
const START_SPEED = 330
const MAX_SPEED = 640
const MAX_HEARTS = 3
const TARGET_SECONDS = 18
const FONT = '"Kanit", "Sarabun", sans-serif'
const TARGET_ORDER: RunnerCategory[] = ['recycle', 'organic', 'hazardous']

export interface RunnerStats {
  /** correctly collected per category — the student's "data" for this run */
  collected: Record<RunnerCategory, number>
  wrong: { name: string; category: RunnerCategory }[]
  bestCombo: number
  seconds: number
}

/** The React wrapper listens to these. */
export interface RunnerEvents {
  onFall: (score: number) => void
  onScore?: (score: number) => void
}

type ItemSprite = Phaser.Physics.Arcade.Image & { item?: RunnerItem }

export class RunnerScene extends Phaser.Scene {
  private events_!: RunnerEvents
  private state: 'ready' | 'play' | 'paused' = 'ready'
  private player!: Phaser.Physics.Arcade.Image
  private ground!: Phaser.GameObjects.Rectangle
  private items!: Phaser.Physics.Arcade.Group
  private obstacles!: Phaser.Physics.Arcade.Group
  private layers: { sprite: Phaser.GameObjects.TileSprite; factor: number }[] = []
  private decor: Phaser.GameObjects.Image[] = []
  private dust!: Phaser.GameObjects.Particles.ParticleEmitter
  private runTween?: Phaser.Tweens.Tween
  private squashTween?: Phaser.Tweens.Tween
  private baseScaleY = 1
  private airTime = 0
  private lastAir = 0

  private speed = START_SPEED
  private elapsed = 0
  private score = 0
  private combo = 0
  private hearts = MAX_HEARTS
  private invulnUntil = 0
  private jumpsLeft = 2
  private wasOnGround = true
  private nextItemIn = 1.2
  private nextObstacleIn = 2.4
  private nextDecorIn = 0
  private target: RunnerCategory = 'recycle'
  private targetLeft = TARGET_SECONDS
  private tipIndex = 0
  stats: RunnerStats = { collected: { recycle: 0, organic: 0, hazardous: 0 }, wrong: [], bestCombo: 0, seconds: 0 }

  // HUD
  private hudScore!: Phaser.GameObjects.Text
  private hudHearts: Phaser.GameObjects.Image[] = []
  private hudCombo!: Phaser.GameObjects.Text
  private hudTargetIcon!: Phaser.GameObjects.Image
  private hudTargetText!: Phaser.GameObjects.Text
  private hudTargetBar!: Phaser.GameObjects.Rectangle
  private hudTargetBg!: Phaser.GameObjects.Graphics
  private readyLayer!: Phaser.GameObjects.Container

  constructor() {
    super('runner')
  }

  init(data: RunnerEvents) {
    this.events_ = data
  }

  preload() {
    this.load.image('girl', girlUrl)
    for (const [path, url] of Object.entries(FLUENT)) {
      const key = path.split('/').pop()!.replace('.png', '')
      this.load.image(key, url)
    }
    for (const [path, url] of Object.entries(KENNEY)) this.load.image('k_' + path.split('/').pop()!.replace('.png', ''), url)
  }

  create() {
    this.physics.world.gravity.y = GRAVITY
    this.makeTextures()
    this.buildBackground()

    // ground: grass + soil path, scrolls with the run
    const groundTile = this.add.tileSprite(0, GROUND_Y, W, H - GROUND_Y, 'k_grassMid').setOrigin(0, 0).setDepth(5)
    groundTile.setTileScale((H - GROUND_Y) / 128)
    this.layers.push({ sprite: groundTile, factor: 1 })
    this.ground = this.add.rectangle(W / 2, GROUND_Y + 40, W * 2, 80).setVisible(false)
    this.physics.add.existing(this.ground, true)

    // player: น้องกรีน
    this.player = this.physics.add.image(PLAYER_X, GROUND_Y - 60, 'girl').setDepth(10)
    this.player.setDisplaySize(84, 118)
    this.baseScaleY = this.player.scaleY
    const body = this.player.body as Phaser.Physics.Arcade.Body
    body.setSize(150, 280).setOffset(40, 30)
    this.physics.add.collider(this.player, this.ground)
    this.runTween = this.tweens.add({ targets: this.player, angle: { from: -5, to: 5 }, duration: 170, yoyo: true, repeat: -1, ease: 'Sine.inOut' })

    this.dust = this.add.particles(0, 0, 'dot', {
      speed: { min: 40, max: 120 },
      angle: { min: 200, max: 340 },
      scale: { start: 0.9, end: 0 },
      alpha: { start: 0.7, end: 0 },
      lifespan: 420,
      tint: 0xd8c3a5,
      emitting: false,
    })
    this.dust.setDepth(9)

    this.items = this.physics.add.group({ allowGravity: false, immovable: true })
    this.obstacles = this.physics.add.group({ allowGravity: false, immovable: true })
    this.physics.add.overlap(this.player, this.items, (_p, it) => this.collect(it as ItemSprite))
    this.physics.add.overlap(this.player, this.obstacles, () => this.hit())

    this.buildHud()
    this.buildReady()

    const jump = () => this.jump()
    this.input.on('pointerdown', jump)
    this.input.keyboard?.on('keydown-SPACE', jump)
    this.input.keyboard?.on('keydown-UP', jump)
    this.input.keyboard?.on('keydown-W', jump)
    this.input.keyboard?.addCapture('SPACE,UP')
  }

  // ---------------------------------------------------------------- textures
  private makeTextures() {
    const g = this.add.graphics()

    // soft round particle
    g.fillStyle(0xffffff, 1).fillCircle(8, 8, 8)
    g.generateTexture('dot', 16, 16)
    g.clear()

    // city skyline with lit windows, a wind turbine and solar roofs (Green City!)
    g.clear()
    let x = 0
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    while (x < W) {
      const bw = 50 + rnd() * 60
      const bh = 60 + rnd() * 110
      g.fillStyle(0x5aa5a0, 1).fillRoundedRect(x, 200 - bh, bw - 8, bh + 10, 4)
      g.fillStyle(0xe8fff4, 0.55)
      for (let wy = 200 - bh + 12; wy < 190; wy += 18) for (let wx = x + 8; wx < x + bw - 18; wx += 14) if (rnd() > 0.35) g.fillRect(wx, wy, 6, 9)
      if (rnd() > 0.6) g.fillStyle(0x2f6f9f, 1).fillRect(x + 4, 200 - bh - 6, bw - 16, 6) // solar panel roof
      x += bw
    }
    g.lineStyle(4, 0xeefaf4, 1).lineBetween(760, 200, 760, 40)
    g.fillStyle(0xeefaf4, 1)
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 - Math.PI / 2
      g.fillTriangle(760, 40, 760 + Math.cos(a - 0.12) * 46, 40 + Math.sin(a - 0.12) * 46, 760 + Math.cos(a + 0.12) * 46, 40 + Math.sin(a + 0.12) * 46)
    }
    g.generateTexture('city', W, 210)

    g.destroy()
  }

  private buildBackground() {
    // far: Kenney meadow with trees + clouds, scaled to fill the height
    const bg = this.add.tileSprite(0, 0, W, H, 'k_bg_grass').setOrigin(0, 0).setDepth(0)
    bg.setTileScale(H / 1024 + 0.08).setTilePosition(0, 40)
    this.add.image(W - 120, 86, 'sun').setDisplaySize(100, 100).setDepth(0.5)
    // Green City on the horizon (solar roofs + wind turbine), then two rolling hill layers
    const city = this.add.tileSprite(0, GROUND_Y - 222, W, 210, 'city').setOrigin(0, 0).setDepth(1).setAlpha(0.4)
    const far = this.add.tileSprite(0, GROUND_Y - 150, W, 200, 'k_hills_large').setOrigin(0, 0).setDepth(2).setTint(0x8fdcae)
    far.setTileScale(0.5)
    const near = this.add.tileSprite(0, GROUND_Y - 96, W, 140, 'k_hills').setOrigin(0, 0).setDepth(3).setTint(0x5fc27e)
    near.setTileScale(0.6)
    this.layers.push({ sprite: bg, factor: 0.05 }, { sprite: city, factor: 0.12 }, { sprite: far, factor: 0.25 }, { sprite: near, factor: 0.45 })
  }

  // --------------------------------------------------------------------- HUD
  private buildHud() {
    const panel = this.add.graphics().setDepth(20)
    panel.fillStyle(0x0b2a24, 0.55).fillRoundedRect(14, 12, 200, 56, 14)
    for (let i = 0; i < MAX_HEARTS; i++) this.hudHearts.push(this.add.image(40 + i * 30, 30, 'k_hudHeart_full').setDisplaySize(26, 26).setDepth(21))
    this.hudScore = this.add.text(28, 42, '', { fontFamily: FONT, fontSize: '17px', color: '#fff7d6', fontStyle: 'bold' }).setDepth(21)
    this.hudCombo = this.add.text(W - 24, 74, '', { fontFamily: FONT, fontSize: '20px', color: '#ffd166', fontStyle: 'bold' }).setOrigin(1, 0).setDepth(21)

    this.hudTargetBg = this.add.graphics().setDepth(20)
    this.hudTargetIcon = this.add.image(W / 2 - 128, 40, 'recycling_symbol').setDisplaySize(38, 38).setDepth(21)
    this.hudTargetText = this.add.text(W / 2 - 100, 24, '', { fontFamily: FONT, fontSize: '19px', color: '#ffffff', fontStyle: 'bold' }).setDepth(21)
    this.add.rectangle(W / 2 - 100, 56, 230, 6, 0xffffff, 0.25).setOrigin(0, 0.5).setDepth(21)
    this.hudTargetBar = this.add.rectangle(W / 2 - 100, 56, 230, 6, 0xffffff, 1).setOrigin(0, 0.5).setDepth(22)
    this.refreshHud()
  }

  private refreshHud() {
    const info = CATEGORY_INFO[this.target]
    this.hudHearts.forEach((h, i) => h.setTexture(i < this.hearts ? 'k_hudHeart_full' : 'k_hudHeart_empty').setDisplaySize(26, 26))
    this.hudScore.setText(`คะแนน ${this.score}`)
    this.hudCombo.setText(this.combo >= 3 ? `🔥 คอมโบ x${this.combo}` : '')
    this.hudTargetBg.clear().fillStyle(info.color, 0.92).fillRoundedRect(W / 2 - 154, 12, 308, 56, 16)
    this.hudTargetIcon.setTexture(info.icon).setDisplaySize(38, 38)
    this.hudTargetText.setText(`เก็บเฉพาะ: ${info.label}`)
    this.hudTargetBar.setFillStyle(0xffffff, 1)
  }

  private buildReady() {
    const bg = this.add.graphics()
    bg.fillStyle(0x0b2a24, 0.86).fillRoundedRect(W / 2 - 280, 120, 560, 250, 28)
    const title = this.add.text(W / 2, 160, 'Green Runner', { fontFamily: FONT, fontSize: '44px', color: '#ffffff', fontStyle: 'bold' }).setOrigin(0.5)
    const lines = this.add
      .text(W / 2, 250, 'เก็บเฉพาะขยะตาม "ภารกิจ" ที่แถบด้านบน\nกด Space หรือ แตะจอ = กระโดด · กด 2 ครั้ง = กระโดดสูง\nหลบยุงและถังน้ำมัน!', {
        fontFamily: FONT,
        fontSize: '19px',
        color: '#d9fbe9',
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5)
    const go = this.add.text(W / 2, 334, '▶ กด Space หรือแตะเพื่อเริ่ม', { fontFamily: FONT, fontSize: '22px', color: '#ffd166', fontStyle: 'bold' }).setOrigin(0.5)
    this.tweens.add({ targets: go, alpha: 0.35, duration: 600, yoyo: true, repeat: -1 })
    this.readyLayer = this.add.container(0, 0, [bg, title, lines, go]).setDepth(30)
    this.physics.pause()
  }

  // ------------------------------------------------------------------ input
  private jump() {
    if (this.state === 'ready') {
      this.state = 'play'
      this.readyLayer.destroy()
      this.physics.resume()
      this.showBanner()
      return
    }
    if (this.state !== 'play') return
    const body = this.player.body as Phaser.Physics.Arcade.Body
    if (body.blocked.down) this.jumpsLeft = 2
    if (this.jumpsLeft <= 0) return
    body.setVelocityY(this.jumpsLeft === 2 ? JUMP_V : DOUBLE_JUMP_V)
    this.jumpsLeft--
    sfx.flap()
    this.dust.explode(6, this.player.x - 10, this.player.y + 50)
  }

  // ------------------------------------------------------------------ game
  update(_t: number, deltaMs: number) {
    if (this.state !== 'play') return
    const dt = Math.min(deltaMs, 50) / 1000
    this.elapsed += dt
    this.speed = Math.min(MAX_SPEED, START_SPEED + this.elapsed * 7)

    for (const l of this.layers) l.sprite.tilePositionX += this.speed * l.factor * dt
    for (const d of this.decor) d.x -= this.speed * 0.8 * dt
    this.decor = this.decor.filter((d) => (d.x < -80 ? (d.destroy(), false) : true))

    // landing: squash + dust, and the running wobble only on the ground
    const body = this.player.body as Phaser.Physics.Arcade.Body
    const onGround = body.blocked.down
    this.airTime = onGround ? 0 : this.airTime + dt
    // a real landing (not a one-frame contact flicker): squash once, always from the base size
    if (onGround && !this.wasOnGround && this.lastAir > 0.15) {
      this.jumpsLeft = 2
      this.dust.explode(8, this.player.x, this.player.y + 56)
      this.squashTween?.stop()
      this.player.scaleY = this.baseScaleY
      this.squashTween = this.tweens.add({
        targets: this.player,
        scaleY: this.baseScaleY * 0.86,
        duration: 70,
        yoyo: true,
        onComplete: () => (this.player.scaleY = this.baseScaleY),
      })
    }
    if (!onGround) this.lastAir = this.airTime
    if (onGround !== this.wasOnGround) {
      if (onGround) this.runTween?.resume()
      else {
        this.runTween?.pause()
        this.player.setAngle(-8)
      }
    }
    this.wasOnGround = onGround

    // spawning
    this.nextItemIn -= dt
    this.nextObstacleIn -= dt
    this.nextDecorIn -= dt
    if (this.nextItemIn <= 0) this.spawnItem()
    if (this.nextObstacleIn <= 0) this.spawnObstacle()
    if (this.nextDecorIn <= 0) this.spawnDecor()

    for (const o of this.obstacles.getChildren() as Phaser.Physics.Arcade.Image[]) {
      if (o.getData('fly')) o.y = o.getData('baseY') + Math.sin((this.elapsed + o.getData('phase')) * 5) * 22
      if (o.x < -80) o.destroy()
    }
    for (const it of this.items.getChildren() as ItemSprite[]) {
      const ring = it.getData('ring') as Phaser.GameObjects.Arc | undefined
      if (ring) ring.x = it.x
      if (it.x < -80) it.destroy()
    }

    // the target category changes every TARGET_SECONDS
    this.targetLeft -= dt
    this.hudTargetBar.setSize(230 * Math.max(0, this.targetLeft / TARGET_SECONDS), 6)
    if (this.targetLeft <= 0) {
      this.target = TARGET_ORDER[(TARGET_ORDER.indexOf(this.target) + 1) % TARGET_ORDER.length]
      this.targetLeft = TARGET_SECONDS
      this.refreshHud()
      this.showBanner()
    }

    // blink while invulnerable
    this.player.setAlpha(this.time.now < this.invulnUntil ? (Math.floor(this.time.now / 90) % 2 ? 0.35 : 1) : 1)
    this.stats.seconds = Math.round(this.elapsed)
  }

  private spawnItem() {
    const wantTarget = Math.random() < 0.55
    const pool = RUNNER_ITEMS.filter((i) => (wantTarget ? i.category === this.target : i.category !== this.target))
    const item = pool[Math.floor(Math.random() * pool.length)]
    const heights = [GROUND_Y - 44, GROUND_Y - 150, GROUND_Y - 250]
    const y = heights[Math.floor(Math.random() * heights.length)]
    const s = this.items.create(W + 60, y, item.key) as ItemSprite
    s.item = item
    s.setDisplaySize(58, 58).setDepth(8)
    s.setVelocityX(-this.speed)
    ;(s.body as Phaser.Physics.Arcade.Body).setCircle(48, 16, 16)
    // soft glow ring in the item's bin colour
    const ring = this.add.circle(s.x, s.y, 36, CATEGORY_INFO[item.category].color, 0.22).setDepth(7)
    this.tweens.add({ targets: [s, ring], y: y - 8, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' })
    s.setData('ring', ring)
    s.on('destroy', () => ring.destroy())
    this.nextItemIn = Math.max(0.55, 1.25 - this.elapsed * 0.006) + Math.random() * 0.4
  }

  private spawnObstacle() {
    const fly = Math.random() < 0.5
    const key = fly ? 'mosquito' : 'oil_drum'
    const y = fly ? (Math.random() < 0.5 ? GROUND_Y - 130 : GROUND_Y - 220) : GROUND_Y - 32
    const o = this.obstacles.create(W + 80, y, key) as Phaser.Physics.Arcade.Image
    o.setDisplaySize(fly ? 62 : 64, fly ? 62 : 64).setDepth(8)
    o.setVelocityX(-(this.speed * (fly ? 1.15 : 1)))
    ;(o.body as Phaser.Physics.Arcade.Body).setCircle(40, 24, 24)
    o.setData({ fly, baseY: y, phase: Math.random() * 6 })
    this.nextObstacleIn = Math.max(1.1, 2.4 - this.elapsed * 0.012) + Math.random() * 1.0
    // never put an item right on top of an obstacle
    this.nextItemIn = Math.max(this.nextItemIn, 0.35)
  }

  private spawnDecor() {
    const key = DECOR_KEYS[Math.floor(Math.random() * DECOR_KEYS.length)]
    const size = key.startsWith('k_') ? 64 + Math.random() * 24 : 96 + Math.random() * 44
    const d = this.add.image(W + 80, GROUND_Y + 8, key).setOrigin(0.5, 1).setDisplaySize(size, size).setDepth(4)
    this.decor.push(d)
    this.nextDecorIn = 1.2 + Math.random() * 2.2
  }

  private collect(s: ItemSprite) {
    if (!s.active || !s.item) return
    const item = s.item
    const info = CATEGORY_INFO[item.category]
    s.destroy()
    if (item.category === this.target) {
      this.combo++
      this.stats.bestCombo = Math.max(this.stats.bestCombo, this.combo)
      this.stats.collected[item.category]++
      const gain = 10 + Math.min(20, this.combo * 2)
      this.score += gain
      this.floatText(`+${gain}`, s.x, s.y, info.css)
      this.dust.explode(14, s.x, s.y)
      if (this.combo >= 3) sfx.combo(this.combo)
      else sfx.good()
    } else {
      this.combo = 0
      this.score = Math.max(0, this.score - 5)
      this.stats.wrong.push({ name: item.name, category: item.category })
      this.floatText(`ผิดประเภท! ${item.name} = ${info.label}`, s.x, s.y, '#ff6b6b', 18)
      this.cameras.main.shake(120, 0.004)
      sfx.bad()
    }
    this.events_.onScore?.(this.score)
    this.refreshHud()
  }

  private hit() {
    if (this.time.now < this.invulnUntil || this.state !== 'play') return
    this.hearts--
    this.combo = 0
    this.invulnUntil = this.time.now + 1600
    this.cameras.main.shake(180, 0.01)
    sfx.bad()
    this.refreshHud()
    if (this.hearts <= 0) {
      this.state = 'paused'
      this.physics.pause()
      this.runTween?.pause()
      this.player.setAngle(80)
      this.events_.onFall(this.score)
    }
  }

  /** Called by React after a correct quiz answer. */
  revive() {
    this.hearts = 1
    this.invulnUntil = this.time.now + 2500
    this.obstacles.clear(true, true)
    this.player.setAngle(0)
    this.refreshHud()
    this.state = 'play'
    this.physics.resume()
    this.runTween?.resume()
  }

  private showBanner() {
    const info = CATEGORY_INFO[this.target]
    const tip = RUNNER_TIPS[this.tipIndex++ % RUNNER_TIPS.length]
    const bg = this.add.graphics()
    bg.fillStyle(0x0b2a24, 0.8).fillRoundedRect(W / 2 - 300, 150, 600, 132, 22)
    bg.lineStyle(3, info.color, 1).strokeRoundedRect(W / 2 - 300, 150, 600, 132, 22)
    const icon = this.add.image(W / 2 - 240, 200, info.icon).setDisplaySize(64, 64)
    const t1 = this.add.text(W / 2 - 192, 168, `ภารกิจ: เก็บ${info.label}!`, { fontFamily: FONT, fontSize: '28px', color: info.css, fontStyle: 'bold' })
    const t2 = this.add.text(W / 2 - 192, 212, `💡 ${tip}`, { fontFamily: FONT, fontSize: '16px', color: '#e7fff3', wordWrap: { width: 470 }, lineSpacing: 4 })
    const c = this.add.container(0, -20, [bg, icon, t1, t2]).setDepth(25).setAlpha(0)
    this.tweens.chain({
      targets: c,
      tweens: [
        { alpha: 1, y: 0, duration: 260, ease: 'Back.out' },
        { alpha: 1, duration: 3600 },
        { alpha: 0, y: -20, duration: 300, onComplete: () => c.destroy() },
      ],
    })
  }

  private floatText(text: string, x: number, y: number, color: string, size = 24) {
    const t = this.add
      .text(x, y - 30, text, { fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: 'bold', stroke: '#0b2a24', strokeThickness: 5 })
      .setOrigin(0.5)
      .setDepth(26)
    this.tweens.add({ targets: t, y: y - 90, alpha: 0, duration: 900, ease: 'Cubic.out', onComplete: () => t.destroy() })
  }
}
