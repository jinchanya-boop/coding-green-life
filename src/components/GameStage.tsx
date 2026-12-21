import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type Phaser from 'phaser'
import { isPhone, refreshStage } from '../lib/phaserStage'

interface Props {
  hostRef: RefObject<HTMLDivElement | null>
  gameRef: RefObject<Phaser.Game | null>
  /** colour around the game when it fills the screen */
  background: string
  /** false = the round is over, so the game goes back to its place in the page */
  playing?: boolean
  /** phones only: leave the round (there is nothing else to press on a full screen) */
  onQuit: () => void
  /** the question asked before leaving */
  quitText?: string
  /** drawn over the game, also in full screen (a quiz, a loading text) */
  children?: ReactNode
}

/**
 * The 16:9 box a Phaser game is drawn in.
 * Computer / tablet: part of the page, with a full-screen button.
 * Phone: fills the screen at once. Held upright, the game is turned sideways,
 * so it is just as big when the phone's screen rotation is locked.
 */
export function GameStage({ hostRef, gameRef, background, playing = true, onQuit, quitText = 'ออกจากรอบนี้? คะแนนรอบนี้จะไม่ถูกบันทึก', children }: Props) {
  const outer = useRef<HTMLDivElement>(null)
  const [phone] = useState(isPhone)
  const [isFs, setIsFs] = useState(false)
  const [view, setView] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }))
  const big = phone && playing
  const turned = big && view.h > view.w

  useEffect(() => {
    const measure = () => {
      setView({ w: window.innerWidth, h: window.innerHeight })
      setIsFs(!!outer.current && document.fullscreenElement === outer.current)
    }
    window.addEventListener('resize', measure)
    document.addEventListener('fullscreenchange', measure)
    return () => {
      window.removeEventListener('resize', measure)
      document.removeEventListener('fullscreenchange', measure)
    }
  }, [])
  // Phaser follows the box after React has resized it
  useEffect(() => {
    const t = setTimeout(() => refreshStage(gameRef.current), 60)
    return () => clearTimeout(t)
  }, [view, isFs, big, gameRef])

  useEffect(() => {
    if (!big) return
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    // hides the browser's bars where the phone allows it (iPhone does not)
    if (document.fullscreenEnabled) document.documentElement.requestFullscreen().catch(() => {})
    return () => {
      document.body.style.overflow = before
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    }
  }, [big])

  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    else void outer.current?.requestFullscreen().catch(() => {})
  }
  const long = Math.max(view.w, view.h)
  const short = Math.min(view.w, view.h)
  const unit = Math.min(long / 16, short / 9)
  const centre: CSSProperties = { position: 'absolute', left: '50%', top: '50%' }
  const look: { outer?: CSSProperties; frame?: CSSProperties; host?: CSSProperties } = big
    ? {
        outer: { background, touchAction: 'none' },
        frame: { ...centre, width: long, height: short, transform: `translate(-50%, -50%)${turned ? ' rotate(90deg)' : ''}` },
        host: { ...centre, width: unit * 16, height: unit * 9, transform: 'translate(-50%, -50%)' },
      }
    : isFs
      ? { outer: { background, width: '100vw', height: '100vh' }, frame: { height: '100%' }, host: { height: '100%' } }
      : { host: { aspectRatio: '16 / 9' } }

  // one tree for every look: the game's canvas lives in `host` and must not be rebuilt
  return (
    <div className="space-y-3">
      <div ref={outer} data-turned={turned ? '' : undefined} className={big ? 'fixed inset-0 z-50 overflow-hidden' : 'relative'} style={look.outer}>
        <div style={look.frame}>
          <div ref={hostRef} className={big ? '[&>canvas]:!m-0' : isFs ? 'w-full' : 'rounded-2xl overflow-hidden border border-[var(--color-surface-3)] w-full'} style={look.host} />
          {children}
          {(big || isFs) && (
            <button
              onClick={() => {
                if (!big) toggle()
                else if (window.confirm(quitText)) onQuit()
              }}
              className="absolute right-1 top-1 rounded-lg w-9 h-9 font-bold"
              style={{ background: 'rgba(0,0,0,0.45)', color: '#fff', border: '1px solid rgba(255,255,255,0.4)' }}
              aria-label={big ? 'ออกจากรอบนี้' : 'ออกจากเต็มจอ'}
            >
              ✕
            </button>
          )}
        </div>
      </div>
      {!phone && playing && document.fullscreenEnabled && (
        <div className="flex justify-center">
          <button
            onClick={(e) => {
              // otherwise the space bar (jump) would press this button again
              e.currentTarget.blur()
              toggle()
            }}
            className="btn-gold rounded-xl px-5 py-2.5 font-display font-semibold"
          >
            ⛶ เล่นแบบเต็มจอ
          </button>
        </div>
      )}
    </div>
  )
}

/** Shown before a game starts, on phones only. */
export function PhoneTip() {
  const [phone] = useState(isPhone)
  if (!phone) return null
  return (
    <p className="rounded-xl px-4 py-2.5 mb-3 text-sm text-center" style={{ background: 'rgba(94,234,212,0.12)' }}>
      📱 เกมจะขยายเต็มจอ หมุนมือถือเป็นแนวนอนแล้วเล่นได้เลย
    </p>
  )
}
