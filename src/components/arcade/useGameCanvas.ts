import { useEffect, useRef } from 'react'

/**
 * Fixed logical resolution (W×H) scaled to the canvas' CSS size and device
 * pixel ratio, plus a requestAnimationFrame loop that pauses when the tab is
 * hidden. `step(ctx, dt, t)` draws one frame in logical coordinates.
 */
export function useGameCanvas(
  W: number,
  H: number,
  step: (ctx: CanvasRenderingContext2D, dt: number, t: number) => void,
  running: boolean
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const stepRef = useRef(step)
  stepRef.current = step

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const cssW = canvas.clientWidth
      canvas.width = Math.round(cssW * dpr)
      canvas.height = Math.round(((cssW * H) / W) * dpr)
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)
    }
    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    let raf = 0
    let last = performance.now()
    let t = 0
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      if (running && document.visibilityState === 'visible') {
        t += dt
        stepRef.current(ctx, dt, t)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [W, H, running])

  /** Convert a pointer event to logical coordinates */
  const toLogical = (clientX: number, clientY: number) => {
    const c = canvasRef.current
    if (!c) return { x: 0, y: 0 }
    const r = c.getBoundingClientRect()
    return { x: ((clientX - r.left) / r.width) * W, y: ((clientY - r.top) / r.height) * H }
  }

  return { canvasRef, toLogical }
}

export interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  color: string
  size: number
}

export function burst(list: Particle[], x: number, y: number, color: string, n = 14, speed = 160) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2
    const s = speed * (0.4 + Math.random() * 0.8)
    list.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, max: 0.5 + Math.random() * 0.4, color, size: 2 + Math.random() * 3 })
  }
}

export function stepParticles(ctx: CanvasRenderingContext2D, list: Particle[], dt: number, gravity = 0) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]
    p.life += dt
    if (p.life >= p.max) {
      list.splice(i, 1)
      continue
    }
    p.vy += gravity * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    ctx.globalAlpha = 1 - p.life / p.max
    ctx.fillStyle = p.color
    ctx.beginPath()
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

export interface FloatText {
  x: number
  y: number
  text: string
  color: string
  life: number
}

export function stepFloatTexts(ctx: CanvasRenderingContext2D, list: FloatText[], dt: number) {
  ctx.textAlign = 'center'
  ctx.font = 'bold 18px Kanit, sans-serif'
  for (let i = list.length - 1; i >= 0; i--) {
    const f = list[i]
    f.life += dt
    if (f.life > 0.9) {
      list.splice(i, 1)
      continue
    }
    ctx.globalAlpha = 1 - f.life / 0.9
    ctx.fillStyle = f.color
    ctx.fillText(f.text, f.x, f.y - f.life * 40)
  }
  ctx.globalAlpha = 1
}

export function emoji(ctx: CanvasRenderingContext2D, ch: string, x: number, y: number, size: number) {
  ctx.font = `${size}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(ch, x, y)
  ctx.textBaseline = 'alphabetic'
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
