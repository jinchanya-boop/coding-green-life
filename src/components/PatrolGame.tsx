import { useEffect, useRef, useState } from 'react'
import type Phaser from 'phaser'
import { H, ROUNDS, W, type RoundNo } from '../games/patrol/patrolContent'
import type { PatrolResult } from '../games/patrol/PatrolScene'

const PICS = import.meta.glob('../assets/games/fluent/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const pic = (key: string) => PICS[`../assets/games/fluent/${key}.png`]

type Phase = 'intro' | 'play' | 'wrap'

/**
 * Green Patrol maze rounds 1–3 of Mission 2. Each round practises the
 * computational-thinking idea the student has just learned. The bonus score
 * is only for fun — it does not change the mission score.
 */
export function PatrolGame({ round, onComplete }: { round: RoundNo; onComplete: (bonusScore: number) => void }) {
  const def = ROUNDS[round]
  const [phase, setPhase] = useState<Phase>('intro')
  const [result, setResult] = useState<PatrolResult | null>(null)
  const [isFs, setIsFs] = useState(false)
  const hostRef = useRef<HTMLDivElement>(null)
  const fsRef = useRef<HTMLDivElement>(null)
  const gameRef = useRef<Phaser.Game | null>(null)
  const canFs = typeof document !== 'undefined' && document.fullscreenEnabled

  useEffect(() => {
    if (phase !== 'play') return
    let cancelled = false
    ;(async () => {
      await Promise.all([document.fonts.load('20px Kanit'), document.fonts.load('bold 20px Kanit')]).catch(() => {})
      const [{ default: PhaserLib }, { PatrolScene }] = await Promise.all([import('phaser'), import('../games/patrol/PatrolScene')])
      if (cancelled || !hostRef.current) return
      gameRef.current = new PhaserLib.Game({
        type: PhaserLib.AUTO,
        parent: hostRef.current,
        width: W,
        height: H,
        backgroundColor: '#0b2a24',
        scale: { mode: PhaserLib.Scale.FIT, autoCenter: PhaserLib.Scale.CENTER_BOTH },
        audio: { noAudio: true },
        scene: [],
      })
      const scene = new PatrolScene()
      if (import.meta.env.DEV) (window as unknown as { __patrol?: unknown }).__patrol = scene // for automated play-tests
      gameRef.current.scene.add('patrol', scene, true, {
        round,
        onEnd: (r: PatrolResult) => {
          if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
          setResult(r)
          setPhase('wrap')
        },
      })
    })()
    return () => {
      cancelled = true
      gameRef.current?.destroy(true)
      gameRef.current = null
    }
  }, [phase, round])

  useEffect(() => {
    const onChange = () => {
      setIsFs(!!fsRef.current && document.fullscreenElement === fsRef.current)
      setTimeout(() => gameRef.current?.scale.refresh(), 60)
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFs = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    else void fsRef.current?.requestFullscreen().catch(() => {})
  }

  if (phase === 'intro') {
    return (
      <div className="space-y-4 pop-in">
        <div className="rounded-2xl p-5" style={{ background: 'linear-gradient(135deg, rgba(94,234,212,0.16), rgba(251,191,36,0.12))', border: '1px solid rgba(94,234,212,0.4)' }}>
          <p className="text-xs font-semibold tracking-widest text-[var(--color-gold)]">🎮 รอบโบนัส {round}/4 · ฝึก {def.concept}</p>
          <p className="font-display text-2xl font-bold mt-1">Green Patrol: {def.title}</p>
          <p className="text-sm mt-2">{def.task}</p>
        </div>
        <ul className="space-y-2">
          {def.rules.map((r, i) => (
            <li key={i} className="flex gap-3 items-start rounded-xl px-3 py-2 text-sm" style={{ background: 'var(--color-surface-2)' }}>
              <span className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: 'var(--color-mint)', color: 'var(--color-bg-deep)' }}>
                {i + 1}
              </span>
              {r}
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-center gap-6 text-xs text-[var(--color-ink-dim)]">
          <span className="flex items-center gap-1.5">
            <img src={pic('shopping_bags')} alt="" className="w-7 h-7" /> ถุงผ้าพลังพิเศษ
          </span>
          <span>⏱ {def.seconds} วินาที</span>
          <span>❤️ 3 ชีวิต</span>
        </div>
        <button onClick={() => setPhase('play')} className="btn-primary w-full rounded-xl py-3 font-display text-lg font-semibold">
          เริ่มรอบนี้ ▶
        </button>
      </div>
    )
  }

  if (phase === 'play') {
    return (
      <div className="space-y-3">
        <div ref={fsRef} className="relative" style={isFs ? { background: '#0b2a24', width: '100vw', height: '100vh' } : undefined}>
          <div ref={hostRef} className={isFs ? 'w-full h-full' : 'rounded-2xl overflow-hidden border border-[var(--color-surface-3)] w-full'} style={isFs ? undefined : { aspectRatio: '16 / 9' }} />
          {isFs && (
            <button onClick={toggleFs} className="absolute right-2 top-2 rounded-lg w-9 h-9 font-bold" style={{ background: 'rgba(255,255,255,0.15)', color: '#fff', border: '1px solid rgba(255,255,255,0.4)' }} aria-label="ออกจากเต็มจอ">
              ✕
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <p className="text-xs text-[var(--color-ink-dim)]">ใช้ลูกศร / W A S D หรือแตะจอฝั่งที่อยากให้ตัวละครเดินไป</p>
          {canFs && (
            <button onClick={toggleFs} className="btn-gold rounded-xl px-4 py-2 text-sm font-semibold">
              ⛶ เล่นแบบเต็มจอ
            </button>
          )}
        </div>
      </div>
    )
  }

  const r = result!
  return (
    <div className="space-y-4 pop-in">
      <div className="rounded-2xl p-5 text-center space-y-2" style={{ background: 'linear-gradient(180deg, #17352f, #10241f)', border: '2px solid var(--color-gold)' }}>
        <img src={pic(r.allDone ? 'trophy' : 'chequered_flag')} alt="" className="w-14 h-14 mx-auto grow-in" />
        <p className="font-display text-2xl font-bold">{r.allDone ? 'ภารกิจรอบนี้สำเร็จ!' : r.reason === 'time' ? 'หมดเวลาแล้ว' : 'หัวใจหมดแล้ว'}</p>
        <p className="text-3xl font-bold text-[var(--color-gold)]">+{r.score} แต้มโบนัส</p>
        <p className="text-sm text-[var(--color-ink-dim)]">
          {round === 3 ? `ขายขยะรีไซเคิลได้ ${r.correct}/${r.totalItems} ชิ้น · ขายของที่ธนาคารไม่รับ ${r.wrong} ชิ้น` : `ทิ้งถูกถัง ${r.correct} ชิ้น · ผิดถัง ${r.wrong} ชิ้น (จาก ${r.totalItems})`}
          {r.cleaned > 0 && ` · ไล่มลพิษ ${r.cleaned} ตัว`}
        </p>
      </div>
      <div className="rounded-2xl p-4 space-y-2" style={{ background: 'rgba(94,234,212,0.08)', border: '1px solid rgba(94,234,212,0.35)' }}>
        <p className="font-display font-bold text-[var(--color-mint)]">💡 {def.wrap.title}</p>
        {def.wrap.lines.map((l, i) => (
          <p key={i} className="text-sm">
            {l}
          </p>
        ))}
      </div>
      <div className="grid sm:grid-cols-3 gap-3">
        <button onClick={() => onComplete(r.score)} className="btn-primary rounded-xl py-3 font-display font-semibold sm:col-span-2">
          ไปต่อ →
        </button>
        <button
          onClick={() => {
            setResult(null)
            setPhase('play')
          }}
          className="btn-ghost rounded-xl py-3"
        >
          🔁 เล่นรอบนี้อีกครั้ง
        </button>
      </div>
    </div>
  )
}
