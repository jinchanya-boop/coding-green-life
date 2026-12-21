import { useEffect, useRef } from 'react'
import { burst, emoji, roundRect, stepFloatTexts, stepParticles, useGameCanvas, type FloatText, type Particle } from './useGameCanvas'
import { sfx } from '../../lib/sfx'
import { FullBox, FullButton, useFullScreen } from '../FullBox'

// Tap-to-fly through gaps between factory smoke stacks. Collect ☀️ sunlight;
// every 5 suns plants a tree, and the city below visibly turns green during
// the run. A rare 🌬️ wind shield absorbs one crash.

const W = 400
const H = 600
const GROUND = H - 70
const GAP = 185
const SUNS_PER_TREE = 5

interface Stack {
  x: number
  gapY: number
  passed: boolean
}
interface Pickup {
  x: number
  y: number
  kind: 'sun' | 'shield'
  taken: boolean
}

function lerpColor(a: [number, number, number], b: [number, number, number], t: number) {
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`
}

export function SeedDroneGame({ onEnd }: { onEnd: (score: number) => void }) {
  const s = useRef({
    started: false,
    over: false,
    y: H / 2 - 40,
    vy: 0,
    stacks: [] as Stack[],
    pickups: [] as Pickup[],
    speed: 150,
    spawnIn: 0.6,
    passes: 0,
    suns: 0,
    trees: [] as { x: number; grow: number }[],
    shield: false,
    particles: [] as Particle[],
    texts: [] as FloatText[],
    distance: 0,
    shake: 0,
  })
  const ended = useRef(false)
  const onEndRef = useRef(onEnd)
  useEffect(() => {
    onEndRef.current = onEnd
  })

  const score = () => {
    const st = s.current
    return st.passes * 10 + st.suns * 5 + st.trees.length * 20
  }

  const flap = () => {
    const st = s.current
    if (st.over) return
    st.started = true
    st.vy = -310
    sfx.flap()
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault()
        flap()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const crash = () => {
    const st = s.current
    if (st.shield) {
      st.shield = false
      st.vy = -260
      st.shake = 0.25
      burst(st.particles, 90, st.y, '#7DD3FC', 18)
      st.texts.push({ x: 90, y: st.y - 20, text: 'โล่ลมช่วยไว้! 🌬️', color: '#7DD3FC', life: 0 })
      sfx.bad()
      return false
    }
    st.over = true
    st.shake = 0.4
    burst(st.particles, 90, st.y, '#F2765C', 24)
    sfx.end()
    if (!ended.current) {
      ended.current = true
      setTimeout(() => onEndRef.current(score()), 1100)
    }
    return true
  }

  const fs = useFullScreen({ autoOnPhone: true })
  const { canvasRef } = useGameCanvas(
    W,
    H,
    (ctx, dt, t) => {
      const st = s.current
      const X = 90
      const greenT = Math.min(1, st.trees.length / 8)

      if (st.started && !st.over) {
        st.vy += 840 * dt
        st.y += st.vy * dt
        st.speed = Math.min(260, 150 + st.passes * 4)
        st.distance += st.speed * dt
        st.spawnIn -= dt
        if (st.spawnIn <= 0) {
          const gapY = 120 + Math.random() * (GROUND - 240)
          st.stacks.push({ x: W + 40, gapY, passed: false })
          st.pickups.push({ x: W + 40, y: gapY + (Math.random() - 0.5) * 60, kind: Math.random() < 0.08 && !st.shield ? 'shield' : 'sun', taken: false })
          if (Math.random() < 0.6) st.pickups.push({ x: W + 150, y: 110 + Math.random() * (GROUND - 220), kind: 'sun', taken: false })
          st.spawnIn = Math.max(1.15, 1.7 - st.passes * 0.02)
        }
        for (const k of st.stacks) {
          k.x -= st.speed * dt
          if (!k.passed && k.x + 30 < X) {
            k.passed = true
            st.passes++
            sfx.pop()
          }
          // collision with top smoke or bottom chimney
          if (X + 14 > k.x - 30 && X - 14 < k.x + 30) {
            if (st.y - 12 < k.gapY - GAP / 2 || st.y + 12 > k.gapY + GAP / 2) {
              if (crash()) break
              k.passed = true
              st.y = k.gapY
            }
          }
        }
        for (const p of st.pickups) {
          p.x -= st.speed * dt
          if (!p.taken && Math.hypot(p.x - X, p.y - st.y) < 26) {
            p.taken = true
            if (p.kind === 'shield') {
              st.shield = true
              st.texts.push({ x: p.x, y: p.y, text: '+โล่ลม', color: '#7DD3FC', life: 0 })
              sfx.good()
            } else {
              st.suns++
              burst(st.particles, p.x, p.y, '#FDE68A', 10, 120)
              st.texts.push({ x: p.x, y: p.y, text: '+☀️', color: '#FDE68A', life: 0 })
              sfx.combo(st.suns % SUNS_PER_TREE)
              if (st.suns % SUNS_PER_TREE === 0) {
                st.trees.push({ x: 40 + Math.random() * (W - 80), grow: 0 })
                st.texts.push({ x: W / 2, y: GROUND - 60, text: 'ปลูกต้นไม้ได้ 1 ต้น! 🌳', color: '#8FD694', life: 0 })
                sfx.levelUp()
              }
            }
          }
        }
        st.stacks = st.stacks.filter((k) => k.x > -60)
        st.pickups = st.pickups.filter((p) => p.x > -30 && !p.taken)
        // the sky is a soft ceiling (bump, not a loss); only the ground ends the run
        if (st.y < 16) {
          st.y = 16
          st.vy = Math.max(st.vy, 40)
        }
        if (st.y > GROUND - 12) {
          if (!crash()) st.y = GROUND - 40
        }
      } else if (!st.started) {
        st.y = H / 2 - 40 + Math.sin(t * 3) * 8
      }

      // ---- draw
      ctx.save()
      if (st.shake > 0) {
        st.shake -= dt
        ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8)
      }
      const sky = ctx.createLinearGradient(0, 0, 0, H)
      sky.addColorStop(0, lerpColor([92, 84, 76], [56, 189, 248], greenT))
      sky.addColorStop(1, lerpColor([160, 142, 110], [186, 230, 253], greenT))
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, W, H)
      // sun
      ctx.fillStyle = `rgba(253,230,138,${0.4 + greenT * 0.5})`
      ctx.beginPath()
      ctx.arc(330, 80, 30, 0, Math.PI * 2)
      ctx.fill()
      // parallax city
      ctx.fillStyle = lerpColor([70, 64, 58], [30, 90, 70], greenT)
      const off = (st.distance * 0.25) % 80
      for (let i = -1; i < 7; i++) {
        const bx = i * 80 - off
        const bh = 60 + ((i * 37 + 1000) % 50)
        ctx.fillRect(bx, GROUND - bh, 50, bh)
      }
      // ground
      ctx.fillStyle = lerpColor([110, 98, 80], [74, 222, 128], greenT)
      ctx.fillRect(0, GROUND, W, H - GROUND)
      ctx.fillStyle = lerpColor([90, 80, 64], [34, 197, 94], greenT)
      ctx.fillRect(0, GROUND, W, 8)
      // planted trees
      for (const tr of st.trees) {
        tr.grow = Math.min(1, tr.grow + dt * 2)
        emoji(ctx, '🌳', tr.x, GROUND + 4 - 18 * tr.grow, 40 * tr.grow)
      }
      // stacks
      for (const k of st.stacks) {
        const top = k.gapY - GAP / 2
        const bottom = k.gapY + GAP / 2
        // smog column (top)
        ctx.fillStyle = 'rgba(87,83,78,0.92)'
        roundRect(ctx, k.x - 30, -20, 60, top + 20, 14)
        ctx.fill()
        ctx.fillStyle = 'rgba(120,113,108,0.9)'
        for (let i = 0; i < 3; i++) {
          ctx.beginPath()
          ctx.arc(k.x - 18 + i * 18, top - 6 + Math.sin(t * 3 + i + k.x) * 2, 14, 0, Math.PI * 2)
          ctx.fill()
        }
        // chimney (bottom)
        ctx.fillStyle = '#7C2D12'
        ctx.fillRect(k.x - 26, bottom, 52, GROUND - bottom)
        ctx.fillStyle = '#9A3412'
        ctx.fillRect(k.x - 30, bottom, 60, 14)
        ctx.fillStyle = 'rgba(255,255,255,0.15)'
        for (let yy = bottom + 24; yy < GROUND; yy += 22) ctx.fillRect(k.x - 26, yy, 52, 3)
      }
      // pickups
      for (const p of st.pickups) {
        if (p.kind === 'sun') {
          ctx.fillStyle = 'rgba(253,230,138,0.35)'
          ctx.beginPath()
          ctx.arc(p.x, p.y, 16 + Math.sin(t * 6 + p.x) * 2, 0, Math.PI * 2)
          ctx.fill()
          emoji(ctx, '☀️', p.x, p.y, 24)
        } else {
          emoji(ctx, '🌬️', p.x, p.y, 28)
        }
      }
      // drone
      ctx.save()
      ctx.translate(X, st.y)
      ctx.rotate(Math.max(-0.5, Math.min(0.7, st.vy / 600)))
      if (st.shield) {
        ctx.strokeStyle = `rgba(125,211,252,${0.5 + Math.sin(t * 8) * 0.3})`
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(0, 0, 24, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.fillStyle = '#E5F4EE'
      roundRect(ctx, -16, -8, 32, 16, 8)
      ctx.fill()
      ctx.fillStyle = '#0EA5E9'
      ctx.beginPath()
      ctx.arc(4, -1, 4, 0, Math.PI * 2)
      ctx.fill()
      const spin = Math.sin(t * 40) * 10
      ctx.fillStyle = '#94A3B8'
      ctx.fillRect(-20 - spin / 2, -13, 14 + spin, 3)
      ctx.fillRect(6 - spin / 2, -13, 14 + spin, 3)
      emoji(ctx, '🌱', -2, 13, 16)
      ctx.restore()

      stepParticles(ctx, st.particles, dt, 300)
      stepFloatTexts(ctx, st.texts, dt)
      ctx.restore()

      // HUD
      ctx.fillStyle = 'rgba(8,21,18,0.55)'
      roundRect(ctx, 8, 8, W - 16, 34, 10)
      ctx.fill()
      ctx.font = 'bold 16px Kanit, sans-serif'
      ctx.textAlign = 'left'
      ctx.fillStyle = '#F4B942'
      ctx.fillText(`⭐ ${score()}`, 18, 31)
      ctx.textAlign = 'center'
      ctx.fillStyle = '#FDE68A'
      ctx.fillText(`☀️ ${st.suns % SUNS_PER_TREE}/${SUNS_PER_TREE}`, W / 2, 31)
      ctx.textAlign = 'right'
      ctx.fillStyle = '#8FD694'
      ctx.fillText(`🌳 ${st.trees.length}`, W - 18, 31)

      if (!st.started) {
        ctx.fillStyle = 'rgba(8,21,18,0.45)'
        roundRect(ctx, 60, H / 2 + 10, W - 120, 70, 16)
        ctx.fill()
        ctx.fillStyle = '#fff'
        ctx.textAlign = 'center'
        ctx.font = 'bold 20px Kanit, sans-serif'
        ctx.fillText('แตะเพื่อเริ่มบิน', W / 2, H / 2 + 42)
        ctx.font = '13px Kanit, sans-serif'
        ctx.fillText('ลอดช่องควัน · เก็บแสงอาทิตย์ปลูกต้นไม้', W / 2, H / 2 + 64)
      }
      if (st.over) {
        ctx.fillStyle = 'rgba(8,21,18,0.55)'
        ctx.fillRect(0, 0, W, H)
        ctx.fillStyle = '#fff'
        ctx.textAlign = 'center'
        ctx.font = 'bold 28px Kanit, sans-serif'
        ctx.fillText(`ปลูกต้นไม้ได้ ${st.trees.length} ต้น!`, W / 2, H / 2)
      }
    },
    true
  )

  return (
    <div className="space-y-2">
      <FullBox fs={fs} ratio={W / H} background="#26332c" inlineStyle={{ width: `min(100%, ${((72 * W) / H).toFixed(1)}vh)`, margin: '0 auto' }}>
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            e.preventDefault()
            flap()
          }}
          className="block w-full rounded-2xl touch-none select-none cursor-pointer"
          style={{ aspectRatio: `${W} / ${H}` }}
          aria-label="เกมโดรนเมล็ดพันธุ์: แตะหน้าจอหรือกด Space เพื่อบินขึ้น"
        />
      </FullBox>
      <FullButton fs={fs} />
      <p className="text-center text-xs text-[var(--color-ink-dim)]">แตะจอ / กด Space เพื่อบินขึ้น · เก็บ ☀️ ครบ 5 = ปลูกต้นไม้ 1 ต้น · 🌬️ = โล่ป้องกัน 1 ครั้ง</p>
    </div>
  )
}
