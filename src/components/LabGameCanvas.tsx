import { useEffect, useRef, useState } from 'react'
import { drawGame, type Skin } from '../games/lab/labDraw'
import { GH, GW, GameSim, SHOT_POINTS, TICK, drive, roomAt, startTest, type GameConfig, type GameEvent, type Pilot, type TestRun, type Tester } from '../games/lab/labEngine'
import { sfx } from '../lib/sfx'
import { FullBox, FullButton, useFullScreen } from './FullBox'

export interface LiveVars {
  score: number
  life: number
  combo: number
  speed: number
  power: boolean
}
interface Props {
  cfg: GameConfig
  skin: Skin
  /** computer plays until the student touches the game; what it aims for */
  demo?: 'good' | 'bad'
  start?: { score?: number; combo?: number }
  onEvent?: (e: GameEvent, v: LiveVars) => void
  onOver?: (sim: GameSim) => void
  /** start again by itself (demos) */
  loop?: boolean
  /** offer to play on the whole screen */
  canFull?: boolean
  /** the player may shoot the bad things (finished games) */
  shoot?: boolean
  label: string
}
const vars = (s: GameSim): LiveVars => ({ score: s.score, life: s.life, combo: s.combo, speed: s.speed, power: s.power > 0 })

/** The student's game, playable. Remount with a new `key` to restart or change rules. */
export function LabGameCanvas({ cfg, skin, demo, start, onEvent, onOver, loop, canFull, shoot, label }: Props) {
  const fs = useFullScreen()
  const ref = useRef<HTMLCanvasElement>(null)
  const cb = useRef({ onEvent, onOver })
  const [auto, setAuto] = useState(Boolean(demo))
  useEffect(() => {
    cb.current = { onEvent, onOver }
  })

  useEffect(() => {
    const canvas = ref.current!
    const g = canvas.getContext('2d')!
    const make = () => Object.assign(new GameSim(cfg), start)
    let sim = make()
    if (import.meta.env.DEV) (window as unknown as { __lab?: unknown }).__lab = { get sim() { return sim } } // for automated play-tests
    let fx: GameEvent[] = []
    let raf = 0
    let last = performance.now()
    let acc = 0
    let overAt = 0
    let ended = false
    let byHand = !demo
    let target = GW / 2
    const keys = new Set<string>()
    /** a finger or the mouse button is held down: keep firing */
    let firing = false
    const pilot: Pilot = { skill: 99, move: 620, react: 0.45, want: demo }

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      // a hidden tab pauses the game instead of fast-forwarding it
      acc += Math.min(0.1, (now - last) / 1000)
      last = now
      while (acc >= TICK) {
        acc -= TICK
        if (sim.over) continue
        if (!byHand) drive(sim, pilot, TICK, Math.random)
        else if (!sim.tapping) {
          if (keys.has('ArrowLeft')) target = Math.max(34, sim.px - 40)
          if (keys.has('ArrowRight')) target = Math.min(GW - 34, sim.px + 40)
          sim.moveTo(target, TICK, keys.size ? 620 : 1500)
          if (shoot && (firing || keys.has(' ') || keys.has('ArrowUp')) && sim.shoot()) sfx.zap()
        }
        sim.step(TICK)
      }
      for (const e of sim.drain()) {
        fx = [...fx.slice(-7), e]
        if (e.kind === 'good') sfx.pop()
        else if (e.kind === 'bad') sfx.bad()
        else if (e.kind === 'power') sfx.good()
        else if (e.kind === 'blast') sfx.boom()
        cb.current.onEvent?.(e, vars(sim))
      }
      drawGame(g, sim, skin, fx)
      if (!sim.over) return
      overAt ||= now
      g.fillStyle = 'rgba(2,6,23,0.55)'
      g.fillRect(0, 0, GW, GH)
      g.fillStyle = '#fff'
      g.textAlign = 'center'
      g.font = '800 52px "Kanit", sans-serif'
      g.fillText(sim.life <= 0 ? 'หัวใจหมดแล้ว!' : 'หมดเวลา!', GW / 2, GH / 2)
      if (now - overAt < 1200) return
      if (loop) {
        sim = make()
        fx = []
        overAt = 0
      } else if (!ended) {
        ended = true
        cb.current.onOver?.(sim)
      }
    }
    raf = requestAnimationFrame(frame)

    const at = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect()
      return { x: ((e.clientX - r.left) / r.width) * GW, y: ((e.clientY - r.top) / r.height) * GH }
    }
    const takeOver = () => {
      if (byHand) return
      byHand = true
      setAuto(false)
    }
    const down = (e: PointerEvent) => {
      takeOver()
      const p = at(e)
      target = p.x
      if (sim.tapping) {
        const c = roomAt(p.x, p.y)
        if (c !== null) sim.tap(c)
      } else if (shoot) firing = true
    }
    const up = () => {
      firing = false
    }
    const move = (e: PointerEvent) => {
      if (byHand) target = at(e).x
    }
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea')) return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (sim.tapping) return
        e.preventDefault()
        if (e.type === 'keydown') {
          takeOver()
          keys.add(e.key)
        } else {
          keys.delete(e.key)
          target = sim.px
        }
      } else if (shoot && (e.key === ' ' || e.key === 'ArrowUp')) {
        if (sim.tapping) return
        e.preventDefault()
        if (e.type === 'keydown') {
          takeOver()
          keys.add(e.key)
        } else keys.delete(e.key)
      } else if (e.type === 'keydown' && sim.tapping && /^[1-9]$/.test(e.key)) {
        takeOver()
        sim.tap(Number(e.key) - 1)
      }
    }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', key)
    return () => {
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', key)
    }
    // one mount = one game; the parent changes `key` for a new one
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="space-y-2">
      <FullBox fs={fs} ratio={GW / GH} background="#0b1715">
        <div className="relative">
          <canvas ref={ref} width={GW} height={GH} role="img" aria-label={label} className="block w-full rounded-2xl select-none" style={{ touchAction: 'none', cursor: 'pointer', border: '2px solid #5eead466' }} />
          {auto && (
            <p className="absolute left-1/2 -translate-x-1/2 bottom-2 rounded-full px-3 py-1 text-xs sm:text-sm font-semibold whitespace-nowrap pointer-events-none" style={{ background: 'rgba(2,6,23,0.8)' }}>
              🤖 เล่นให้ดูอยู่ · แตะเพื่อเล่นเอง
            </p>
          )}
        </div>
      </FullBox>
      {shoot && cfg.theme !== 'power' && <p className="text-center text-xs text-[#A7F3D0]">💥 แตะค้าง/คลิกค้างในเกม หรือกด Space เพื่อยิงของไม่ดี ยิงโดนได้ +{SHOT_POINTS} แต้ม</p>}
      {canFull && <FullButton fs={fs} />}
    </div>
  )
}

/** A tester's round, replayed fast on a small screen. */
export function TesterCanvas({ cfg, skin, tester, onDone }: { cfg: GameConfig; skin: Skin; tester: Tester; onDone: (r: TestRun) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })
  useEffect(() => {
    const g = ref.current!.getContext('2d')!
    g.setTransform(0.5, 0, 0, 0.5, 0, 0)
    const run = startTest(cfg, tester)
    // every round lasts about 5 seconds on screen, whatever the game length
    const perFrameSecond = cfg.seconds / 5
    let fx: GameEvent[] = []
    let last = performance.now()
    let raf = 0
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      run.advance(Math.max(1, Math.round((dt * perFrameSecond) / TICK)))
      fx = [...fx, ...run.sim.drain()].slice(-5)
      drawGame(g, run.sim, skin, fx)
      if (run.sim.over) done.current(run)
      else raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return <canvas ref={ref} width={GW / 2} height={GH / 2} role="img" aria-label={`${tester.name}กำลังทดสอบเกม`} className="block w-full rounded-xl" />
}
