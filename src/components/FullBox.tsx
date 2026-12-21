import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { isPhone } from '../lib/phaserStage'

export interface FullScreen {
  full: boolean
  enter: () => void
  exit: () => void
}

/**
 * Full screen for games drawn by React or on a plain canvas (Phaser games use GameStage).
 * The box covers the page by CSS, so it also works on an iPhone, and the browser's own
 * bars are hidden where possible. The whole page goes full screen, not only the box, so
 * dialogs on top of the game stay visible.
 */
export function useFullScreen({ autoOnPhone = false } = {}): FullScreen {
  const [full, setFull] = useState(() => autoOnPhone && isPhone())
  useEffect(() => {
    if (!full) return
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    if (document.fullscreenEnabled) document.documentElement.requestFullscreen().catch(() => {})
    // Esc, or the phone's back gesture
    const left = () => {
      if (!document.fullscreenElement) setFull(false)
    }
    document.addEventListener('fullscreenchange', left)
    return () => {
      document.removeEventListener('fullscreenchange', left)
      document.body.style.overflow = before
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    }
  }, [full])
  const enter = useCallback(() => setFull(true), [])
  const exit = useCallback(() => setFull(false), [])
  return { full, enter, exit }
}

/**
 * Shows its children in the page, or as large as the screen allows.
 * One tree for both, so a running canvas is never rebuilt.
 * No parent may be animated with a transform: that would hold the box inside it.
 */
export function FullBox({ fs, ratio, background, inlineStyle, top, bottom, className = '', children }: {
  fs: FullScreen
  /** width / height of the game; leave out when the children fit themselves (cqw / cqh) */
  ratio?: number
  background: string
  /** size of the game when it is part of the page */
  inlineStyle?: CSSProperties
  top?: ReactNode
  bottom?: ReactNode
  /** look of the box when it is part of the page */
  className?: string
  children: ReactNode
}) {
  const { full, exit } = fs
  return (
    <div data-full={full ? '' : undefined} className={full ? `fixed inset-0 z-50 !m-0 flex flex-col gap-2 overflow-hidden p-1.5 ${top || bottom ? 'full-sides' : ''}` : className} style={{ background: full ? background : undefined }}>
      {top && <div className={full ? 'full-top w-full max-w-xl mx-auto pr-11 min-h-9 flex flex-col justify-center' : undefined}>{top}</div>}
      <div className={full ? 'full-game w-full flex-1 min-h-0 flex items-center justify-center' : undefined} style={full ? { containerType: 'size' } : undefined}>
        <div className={full && !ratio ? 'w-full h-full' : undefined} style={full ? (ratio ? { width: `min(100cqw, calc(100cqh * ${ratio}))` } : undefined) : inlineStyle}>
          {children}
        </div>
      </div>
      {bottom && <div className={full ? 'full-bottom w-full max-w-xl mx-auto' : undefined}>{bottom}</div>}
      {full && (
        <button onClick={exit} aria-label="ออกจากเต็มจอ" className="absolute right-1.5 top-1.5 z-10 rounded-lg w-9 h-9 font-bold" style={{ background: 'rgba(0,0,0,0.55)', color: '#fff', border: '1px solid rgba(255,255,255,0.4)' }}>
          ✕
        </button>
      )}
    </div>
  )
}

export function FullButton({ fs }: { fs: FullScreen }) {
  if (fs.full) return null
  return (
    <div className="flex justify-center">
      <button
        onClick={(e) => {
          // otherwise the space bar would press this button again during the game
          e.currentTarget.blur()
          fs.enter()
        }}
        className="btn-gold rounded-xl px-5 min-h-11 font-display font-semibold"
      >
        ⛶ เล่นแบบเต็มจอ
      </button>
    </div>
  )
}
