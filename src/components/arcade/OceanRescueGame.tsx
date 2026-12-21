import { useEffect, useRef } from 'react'
import { burst, emoji, roundRect, stepFloatTexts, stepParticles, useGameCanvas, type FloatText, type Particle } from './useGameCanvas'
import { sfx } from '../../lib/sfx'
import { FullBox, FullButton, useFullScreen } from '../FullBox'

// Gold-miner-style claw: the hook swings like a pendulum under the boat; tap
// to fire. Trash = points (heavier = more points but slower to reel in).
// Sea animals swim by — hooking one costs a heart. Consecutive trash = combo.

const W = 400
const H = 600
const ANCHOR = { x: 200, y: 92 }
const SEA_TOP = 110
const ROUND = 60

interface Thing {
  id: number
  kind: 'trash' | 'animal' | 'bonus'
  ch: string
  x: number
  y: number
  r: number
  points: number
  weight: number // reel speed divisor
  vx: number
  phase: number
}

const TRASH: { ch: string; points: number; weight: number; r: number }[] = [
  { ch: '🥤', points: 10, weight: 1, r: 16 },
  { ch: '🛍️', points: 12, weight: 1, r: 17 },
  { ch: '🧴', points: 15, weight: 1.3, r: 17 },
  { ch: '🥫', points: 15, weight: 1.4, r: 16 },
  { ch: '🔋', points: 25, weight: 1.6, r: 15 },
  { ch: '🪣', points: 25, weight: 2, r: 20 },
  { ch: '🛞', points: 40, weight: 3, r: 24 },
]
const ANIMALS = ['🐢', '🐟', '🐠', '🐡', '🐙', '🦀']

type Hook = { state: 'swing' | 'out' | 'back'; angle: number; len: number; dir: number; caught: Thing | null }

export function OceanRescueGame({ onEnd }: { onEnd: (score: number) => void }) {
  const s = useRef({
    things: [] as Thing[],
    hook: { state: 'swing', angle: 0, len: 30, dir: 1, caught: null } as Hook,
    score: 0,
    combo: 0,
    hearts: 3,
    time: ROUND,
    nextId: 1,
    particles: [] as Particle[],
    texts: [] as FloatText[],
    bubbles: Array.from({ length: 18 }, () => ({ x: Math.random() * W, y: SEA_TOP + Math.random() * (H - SEA_TOP), r: 1 + Math.random() * 3, v: 10 + Math.random() * 25 })),
    shake: 0,
    over: false,
    swingT: 0,
  })
  const endedRef = useRef(false)
  const onEndRef = useRef(onEnd)
  onEndRef.current = onEnd

  const spawn = (kind: Thing['kind']) => {
    const st = s.current
    const id = st.nextId++
    if (kind === 'animal') {
      const fromLeft = Math.random() < 0.5
      st.things.push({
        id,
        kind,
        ch: ANIMALS[Math.floor(Math.random() * ANIMALS.length)],
        x: fromLeft ? -30 : W + 30,
        y: 200 + Math.random() * 300,
        r: 18,
        points: 0,
        weight: 1,
        vx: (fromLeft ? 1 : -1) * (35 + Math.random() * 45),
        phase: Math.random() * 6,
      })
    } else if (kind === 'bonus') {
      st.things.push({ id, kind, ch: '🍾', x: 40 + Math.random() * 320, y: 470 + Math.random() * 80, r: 16, points: 50, weight: 1.2, vx: 0, phase: 0 })
    } else {
      // deeper = heavier & more valuable
      const depth = Math.random()
      const pool = depth > 0.6 ? TRASH.slice(3) : TRASH.slice(0, 5)
      const t = pool[Math.floor(Math.random() * pool.length)]
      st.things.push({ id, kind, ch: t.ch, x: 30 + Math.random() * 340, y: 190 + depth * 360, r: t.r, points: t.points, weight: t.weight, vx: (Math.random() - 0.5) * 8, phase: Math.random() * 6 })
    }
  }

  const seeded = useRef(false)
  useEffect(() => {
    if (seeded.current) return
    seeded.current = true
    for (let i = 0; i < 9; i++) spawn('trash')
    for (let i = 0; i < 3; i++) spawn('animal')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fire = () => {
    const h = s.current.hook
    if (h.state === 'swing' && !s.current.over) {
      h.state = 'out'
      sfx.pop()
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowDown') {
        e.preventDefault()
        fire()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const fs = useFullScreen({ autoOnPhone: true })
  const { canvasRef } = useGameCanvas(
    W,
    H,
    (ctx, dt, t) => {
      const st = s.current
      if (!st.over) {
        st.time -= dt
        if (st.time <= 0 || st.hearts <= 0) {
          st.time = Math.max(0, st.time)
          st.over = true
          sfx.end()
          if (!endedRef.current) {
            endedRef.current = true
            setTimeout(() => onEndRef.current(st.score), 900)
          }
        }
      }

      // ---- update hook
      const h = st.hook
      if (h.state === 'swing') {
        st.swingT += dt
        h.angle = Math.sin(st.swingT * 1.9) * 1.2 // ±69°
        h.len = 30
      } else if (h.state === 'out') {
        h.len += 430 * dt
        const hx = ANCHOR.x + Math.sin(h.angle) * h.len
        const hy = ANCHOR.y + Math.cos(h.angle) * h.len
        for (const th of st.things) {
          if (Math.hypot(th.x - hx, th.y - hy) < th.r + 8) {
            h.caught = th
            h.state = 'back'
            break
          }
        }
        if (hx < 0 || hx > W || hy > H - 10 || h.len > 620) h.state = 'back'
      } else {
        const speed = h.caught ? 360 / h.caught.weight : 520
        h.len -= speed * dt
        if (h.caught) {
          h.caught.x = ANCHOR.x + Math.sin(h.angle) * (h.len + h.caught.r * 0.6)
          h.caught.y = ANCHOR.y + Math.cos(h.angle) * (h.len + h.caught.r * 0.6)
        }
        if (h.len <= 30) {
          const c = h.caught
          h.len = 30
          h.state = 'swing'
          h.caught = null
          if (c) {
            st.things = st.things.filter((x) => x.id !== c.id)
            if (c.kind === 'animal') {
              st.hearts--
              st.combo = 0
              st.shake = 0.35
              sfx.bad()
              st.texts.push({ x: ANCHOR.x, y: ANCHOR.y + 40, text: 'ปล่อยสัตว์กลับทะเล 💔', color: '#F2765C', life: 0 })
              burst(st.particles, ANCHOR.x, ANCHOR.y + 30, '#F2765C', 12)
              spawn('animal')
            } else {
              st.combo++
              const mult = Math.min(5, 1 + Math.floor(st.combo / 3))
              const pts = c.points * mult
              st.score += pts
              if (c.kind === 'bonus') st.time += 5
              st.texts.push({ x: ANCHOR.x, y: ANCHOR.y + 30, text: `+${pts}${mult > 1 ? ` x${mult}` : ''}${c.kind === 'bonus' ? ' +5วิ' : ''}`, color: '#F4B942', life: 0 })
              burst(st.particles, ANCHOR.x, ANCHOR.y + 20, '#5EEAD4', 16)
              if (mult > 1) sfx.combo(st.combo)
              else sfx.good()
              spawn('trash')
              if (Math.random() < 0.15 && !st.things.some((x) => x.kind === 'bonus')) spawn('bonus')
            }
          } else {
            st.combo = 0
          }
        }
      }

      // ---- update things
      for (const th of st.things) {
        if (th === h.caught) continue
        th.phase += dt
        if (th.kind === 'animal') {
          th.x += th.vx * dt
          th.y += Math.sin(th.phase * 2) * 12 * dt
          if (th.x < -40 || th.x > W + 40) {
            th.x = th.vx > 0 ? -30 : W + 30
            th.y = 200 + Math.random() * 300
          }
        } else {
          th.x += th.vx * dt
          if (th.x < 20 || th.x > W - 20) th.vx *= -1
        }
      }

      // ---- draw
      ctx.save()
      if (st.shake > 0) {
        st.shake -= dt
        ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8)
      }
      // sky
      const sky = ctx.createLinearGradient(0, 0, 0, SEA_TOP)
      sky.addColorStop(0, '#7DD3FC')
      sky.addColorStop(1, '#BAE6FD')
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, W, SEA_TOP)
      // sea
      const sea = ctx.createLinearGradient(0, SEA_TOP, 0, H)
      sea.addColorStop(0, '#0EA5E9')
      sea.addColorStop(0.5, '#0369A1')
      sea.addColorStop(1, '#0C2F4A')
      ctx.fillStyle = sea
      ctx.fillRect(0, SEA_TOP, W, H - SEA_TOP)
      // light rays
      ctx.globalAlpha = 0.07
      ctx.fillStyle = '#FFFFFF'
      for (let i = 0; i < 4; i++) {
        const x = 60 + i * 100 + Math.sin(t * 0.5 + i) * 20
        ctx.beginPath()
        ctx.moveTo(x, SEA_TOP)
        ctx.lineTo(x + 40, SEA_TOP)
        ctx.lineTo(x + 100, H)
        ctx.lineTo(x + 20, H)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      // waves
      ctx.fillStyle = '#38BDF8'
      ctx.beginPath()
      ctx.moveTo(0, SEA_TOP)
      for (let x = 0; x <= W; x += 10) ctx.lineTo(x, SEA_TOP + Math.sin(x * 0.05 + t * 2) * 4)
      ctx.lineTo(W, SEA_TOP + 12)
      ctx.lineTo(0, SEA_TOP + 12)
      ctx.fill()
      // sand + seaweed
      ctx.fillStyle = '#C8A96A'
      ctx.beginPath()
      ctx.moveTo(0, H - 30)
      for (let x = 0; x <= W; x += 20) ctx.lineTo(x, H - 30 + Math.sin(x * 0.04) * 6)
      ctx.lineTo(W, H)
      ctx.lineTo(0, H)
      ctx.fill()
      ctx.strokeStyle = '#22C55E'
      ctx.lineWidth = 4
      ctx.lineCap = 'round'
      for (const bx of [30, 110, 250, 330, 380]) {
        ctx.beginPath()
        ctx.moveTo(bx, H - 28)
        ctx.quadraticCurveTo(bx + Math.sin(t * 1.5 + bx) * 14, H - 70, bx + Math.sin(t + bx) * 6, H - 100)
        ctx.stroke()
      }
      // bubbles
      ctx.fillStyle = 'rgba(255,255,255,0.35)'
      for (const b of st.bubbles) {
        b.y -= b.v * dt
        if (b.y < SEA_TOP + 10) {
          b.y = H - 20
          b.x = Math.random() * W
        }
        ctx.beginPath()
        ctx.arc(b.x + Math.sin(t * 2 + b.y * 0.05) * 3, b.y, b.r, 0, Math.PI * 2)
        ctx.fill()
      }
      // things
      for (const th of st.things) {
        if (th.kind === 'bonus') {
          ctx.globalAlpha = 0.35 + Math.sin(t * 5) * 0.2
          ctx.fillStyle = '#FDE68A'
          ctx.beginPath()
          ctx.arc(th.x, th.y, th.r + 8, 0, Math.PI * 2)
          ctx.fill()
          ctx.globalAlpha = 1
        }
        ctx.save()
        if (th.kind === 'animal' && th.vx > 0) {
          ctx.translate(th.x, th.y)
          ctx.scale(-1, 1)
          emoji(ctx, th.ch, 0, 0, th.r * 2)
        } else {
          emoji(ctx, th.ch, th.x, th.y + (th.kind === 'trash' ? Math.sin(th.phase * 1.5) * 2 : 0), th.r * 2)
        }
        ctx.restore()
      }
      // boat
      emoji(ctx, '🚤', ANCHOR.x, 70, 54)
      // rope + hook
      const hx = ANCHOR.x + Math.sin(h.angle) * h.len
      const hy = ANCHOR.y + Math.cos(h.angle) * h.len
      ctx.strokeStyle = '#E5E7EB'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(ANCHOR.x, ANCHOR.y)
      ctx.lineTo(hx, hy)
      ctx.stroke()
      if (h.state === 'swing') {
        // aim guide
        ctx.setLineDash([4, 8])
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'
        ctx.beginPath()
        ctx.moveTo(hx, hy)
        ctx.lineTo(ANCHOR.x + Math.sin(h.angle) * 600, ANCHOR.y + Math.cos(h.angle) * 600)
        ctx.stroke()
        ctx.setLineDash([])
      }
      ctx.save()
      ctx.translate(hx, hy)
      ctx.rotate(-h.angle)
      ctx.strokeStyle = '#F4B942'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(0, 6, 8, 0, Math.PI)
      ctx.moveTo(0, -2)
      ctx.lineTo(0, 6)
      ctx.stroke()
      ctx.restore()

      stepParticles(ctx, st.particles, dt)
      stepFloatTexts(ctx, st.texts, dt)
      ctx.restore()

      // HUD
      ctx.fillStyle = 'rgba(8,21,18,0.55)'
      roundRect(ctx, 8, 8, W - 16, 34, 10)
      ctx.fill()
      ctx.font = 'bold 16px Kanit, sans-serif'
      ctx.textAlign = 'left'
      ctx.fillStyle = '#F4B942'
      ctx.fillText(`⭐ ${st.score}`, 18, 31)
      ctx.textAlign = 'center'
      ctx.fillStyle = st.time < 10 ? '#F2765C' : '#EAF4EF'
      ctx.fillText(`⏱ ${Math.ceil(st.time)}`, W / 2, 31)
      ctx.textAlign = 'right'
      ctx.fillStyle = '#F2765C'
      ctx.fillText('❤'.repeat(Math.max(0, st.hearts)) + '♡'.repeat(Math.max(0, 3 - st.hearts)), W - 18, 31)
      if (st.combo >= 3) {
        ctx.textAlign = 'left'
        ctx.fillStyle = '#5EEAD4'
        ctx.font = 'bold 13px Kanit, sans-serif'
        ctx.fillText(`COMBO x${Math.min(5, 1 + Math.floor(st.combo / 3))}`, 18, 60)
      }
      if (st.over) {
        ctx.fillStyle = 'rgba(8,21,18,0.6)'
        ctx.fillRect(0, 0, W, H)
        ctx.textAlign = 'center'
        ctx.fillStyle = '#fff'
        ctx.font = 'bold 30px Kanit, sans-serif'
        ctx.fillText(st.hearts <= 0 ? 'ระวังสัตว์ทะเลด้วยนะ!' : 'หมดเวลา!', W / 2, H / 2)
      }
    },
    true
  )

  return (
    <div className="space-y-2">
      <FullBox fs={fs} ratio={W / H} background="#0c2f4a" inlineStyle={{ width: `min(100%, ${((72 * W) / H).toFixed(1)}vh)`, margin: '0 auto' }}>
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            e.preventDefault()
            fire()
          }}
          className="block w-full rounded-2xl touch-none select-none cursor-pointer"
          style={{ aspectRatio: `${W} / ${H}` }}
          aria-label="เกมกู้ทะเล: แตะหน้าจอหรือกด Space เพื่อปล่อยตะขอ"
        />
      </FullBox>
      <FullButton fs={fs} />
      <p className="text-center text-xs text-[var(--color-ink-dim)]">แตะจอ / กด Space เพื่อปล่อยตะขอ · เก็บขยะ ♻️ อย่าเกี่ยวสัตว์ทะเล 🐢 · ขยะหนักได้แต้มมากแต่ดึงช้า</p>
    </div>
  )
}
