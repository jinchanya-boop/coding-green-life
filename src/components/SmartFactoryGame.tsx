import { useEffect, useMemo, useRef, useState } from 'react'
import type Phaser from 'phaser'
import {
  BIN_INFO,
  CONDITIONS,
  H,
  LEVELS,
  PROCESSES,
  W,
  emptyFlow,
  flowComplete,
  runItem,
  type CondId,
  type Flow,
  type ItemRun,
  type LevelNo,
  type ProcId,
  type TraceStep,
} from '../games/factory/factoryContent'
import type { RushResult } from '../games/factory/RushScene'
import type { WasteCategory } from '../data/mission1Content'
import { burstConfetti } from '../lib/confetti'
import { sfx } from '../lib/sfx'

const PICS = import.meta.glob('../assets/games/fluent/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const pic = (key: string) => PICS[`../assets/games/fluent/${key}.png`]

type Phase = 'design' | 'run' | 'rush' | 'wrap'
type Slot = { kind: 'cond'; row: number } | { kind: 'bin'; row: number } | { kind: 'proc'; row: number; slot: number } | { kind: 'else' }

const sameSlot = (a: Slot | null, b: Slot) =>
  !!a && a.kind === b.kind && (a.kind === 'else' || (a.row === (b as { row: number }).row && (a.kind !== 'proc' || a.slot === (b as { slot: number }).slot)))

/** List of slots in reading order, used to jump to the next empty one. */
function allSlots(f: Flow): Slot[] {
  const out: Slot[] = []
  f.rows.forEach((r, i) => {
    out.push({ kind: 'cond', row: i })
    r.procs.forEach((_, s) => out.push({ kind: 'proc', row: i, slot: s }))
    out.push({ kind: 'bin', row: i })
  })
  out.push({ kind: 'else' })
  return out
}
const isEmpty = (f: Flow, s: Slot) =>
  s.kind === 'cond' ? f.rows[s.row].cond === null : s.kind === 'bin' ? f.rows[s.row].bin === null : s.kind === 'else' ? f.elseBin === null : false

interface LevelScore {
  tries: number
  usedAnswer: boolean
  rush: RushResult | null
  bonus: number
}

/**
 * Smart Sorting Factory (Mission 3 bonus). The student designs the flowchart
 * of a sorting machine, watches it run item by item (debugging), then plays
 * "rush hour" as the IF diamond. Bonus only — not part of the mission score.
 */
export function SmartFactoryGame({ levels, onComplete }: { levels: LevelNo[]; onComplete: (bonus: number) => void }) {
  const [li, setLi] = useState(0)
  const level = levels[li]
  const def = LEVELS[level]
  const [phase, setPhase] = useState<Phase>('design')
  const [flow, setFlow] = useState<Flow>(() => emptyFlow(def))
  const [sel, setSel] = useState<Slot | null>({ kind: 'cond', row: 0 })
  const [warn, setWarn] = useState('')
  const [tries, setTries] = useState(0)
  const [usedAnswer, setUsedAnswer] = useState(false)
  const [scores, setScores] = useState<LevelScore[]>([])
  // run
  const [runs, setRuns] = useState<ItemRun[]>([])
  const [ri, setRi] = useState(0)
  const [si, setSi] = useState(0)
  const [fast, setFast] = useState(false)
  const [outcome, setOutcome] = useState<'running' | 'fail' | 'pass'>('running')
  // rush
  const [rush, setRush] = useState<RushResult | null>(null)
  const [isFs, setIsFs] = useState(false)
  const hostRef = useRef<HTMLDivElement>(null)
  const fsRef = useRef<HTMLDivElement>(null)
  const gameRef = useRef<Phaser.Game | null>(null)
  const canFs = typeof document !== 'undefined' && document.fullscreenEnabled

  const startLevel = (idx: number) => {
    const d = LEVELS[levels[idx]]
    setLi(idx)
    setPhase('design')
    setFlow(emptyFlow(d))
    setSel({ kind: 'cond', row: 0 })
    setWarn('')
    setTries(0)
    setUsedAnswer(false)
    setRush(null)
  }

  // ------------------------------------------------------------ design
  const setSlot = (s: Slot, v: CondId | WasteCategory | ProcId | null) => {
    const f: Flow = { rows: flow.rows.map((r) => ({ ...r, procs: [...r.procs] })), elseBin: flow.elseBin }
    if (s.kind === 'cond') f.rows[s.row].cond = v as CondId
    else if (s.kind === 'bin') f.rows[s.row].bin = v as WasteCategory
    else if (s.kind === 'proc') f.rows[s.row].procs[s.slot] = v as ProcId | null
    else f.elseBin = v as WasteCategory
    setFlow(f)
    setWarn('')
    sfx.pop()
    const order = allSlots(f)
    const at = order.findIndex((o) => sameSlot(s, o))
    const next = [...order.slice(at + 1), ...order.slice(0, at)].find((o) => isEmpty(f, o))
    setSel(next ?? null)
  }

  const startRun = () => {
    if (!flowComplete(flow)) {
      setWarn('ยังมีช่องว่างในผังงาน — เติมเงื่อนไขและถังให้ครบก่อนนะ')
      sfx.bad()
      return
    }
    setRuns(def.items.map((it) => runItem(flow, it, def)))
    setRi(0)
    setSi(0)
    setOutcome('running')
    setSel(null)
    setPhase('run')
  }

  // ------------------------------------------------------------ run animation
  useEffect(() => {
    if (phase !== 'run' || outcome !== 'running') return
    const run = runs[ri]
    if (!run) return
    const id = setTimeout(
      () => {
        if (si < run.steps.length - 1) {
          setSi(si + 1)
          const st = run.steps[si + 1]
          if (st.at === 'bin') (run.ok ? sfx.good : sfx.bad)()
          else sfx.pop()
          return
        }
        if (!run.ok) {
          setOutcome('fail')
          return
        }
        if (ri + 1 >= runs.length) {
          setOutcome('pass')
          sfx.levelUp()
          burstConfetti(50)
          return
        }
        setRi(ri + 1)
        setSi(0)
      },
      fast ? 160 : 480,
    )
    return () => clearTimeout(id)
  }, [phase, outcome, runs, ri, si, fast])

  const active: TraceStep | null = phase === 'run' && runs[ri] ? runs[ri].steps[si] : null
  const curItem = phase === 'run' && runs[ri] ? runs[ri].item : null

  // ------------------------------------------------------------ rush (Phaser)
  useEffect(() => {
    if (phase !== 'rush') return
    let cancelled = false
    ;(async () => {
      await Promise.all([document.fonts.load('20px Kanit'), document.fonts.load('bold 20px Kanit')]).catch(() => {})
      const [{ default: PhaserLib }, { RushScene }] = await Promise.all([import('phaser'), import('../games/factory/RushScene')])
      if (cancelled || !hostRef.current) return
      gameRef.current = new PhaserLib.Game({
        type: PhaserLib.AUTO,
        parent: hostRef.current,
        width: W,
        height: H,
        backgroundColor: '#0b2420',
        scale: { mode: PhaserLib.Scale.FIT, autoCenter: PhaserLib.Scale.CENTER_BOTH },
        audio: { noAudio: true },
        scene: [],
      })
      const scene = new RushScene()
      if (import.meta.env.DEV) (window as unknown as { __rush?: unknown }).__rush = scene // for automated play-tests
      gameRef.current.scene.add('rush', scene, true, {
        level,
        flow,
        onEnd: (r: RushResult) => {
          if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
          setRush(r)
          setPhase('wrap')
        },
      })
    })()
    return () => {
      cancelled = true
      gameRef.current?.destroy(true)
      gameRef.current = null
    }
    // flow is fixed while rushing
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, level])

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

  const levelBonus = useMemo(() => {
    if (!rush) return 0
    return (usedAnswer ? 5 : 10) + (tries === 0 && !usedAnswer ? 5 : 0) + Math.min(15, rush.correct)
  }, [rush, tries, usedAnswer])

  // ------------------------------------------------------------ render pieces
  const header = (
    <div className="rounded-2xl p-4 flex gap-4 items-start" style={{ background: 'linear-gradient(135deg, rgba(94,234,212,0.16), rgba(251,191,36,0.12))', border: '1px solid rgba(94,234,212,0.4)' }}>
      <img src={pic('factory')} alt="" className="w-14 h-14 shrink-0 float-y" />
      <div className="min-w-0">
        <p className="text-xs font-semibold tracking-widest text-[var(--color-gold)]">
          🏭 โรงงานถังขยะอัจฉริยะ · ด่าน {level}/3 · ฝึก {def.concept}
        </p>
        <p className="font-display text-xl font-bold mt-0.5">{def.title}</p>
        <p className="text-sm mt-1 text-[var(--color-ink-dim)]">{def.story}</p>
        <p className="font-display font-bold text-sm mt-3 text-[var(--color-gold)]">🎯 เครื่องต้องทำให้ได้แบบนี้</p>
        <ul className="mt-1 space-y-1">
          {def.spec.map((s) => (
            <li key={s.bin} className="flex items-start gap-2 text-sm">
              <span className="w-4 h-4 mt-0.5 rounded shrink-0" style={{ background: BIN_INFO[s.bin].color }} />
              <span>
                <b>{s.what}</b> → {s.how}
              </span>
            </li>
          ))}
        </ul>
        {phase === 'design' && (
          <p className="text-sm mt-3 rounded-lg px-3 py-2" style={{ background: 'rgba(0,0,0,0.25)' }}>
            👉 <b>วิธีทำ:</b> แตะช่องเส้นประในผังงาน → เลือกสิ่งที่จะใส่ในกรอบสีทอง → ครบแล้วกด “เปิดเครื่อง”
          </p>
        )}
      </div>
    </div>
  )

  const slotBtn = (s: Slot, content: React.ReactNode, filled: boolean, extraStyle?: React.CSSProperties) => {
    const on = sameSlot(sel, s)
    return (
      <button
        type="button"
        disabled={phase !== 'design'}
        onClick={() => setSel(s)}
        className="rounded-lg px-2 py-1 text-xs font-semibold transition-all"
        style={{
          minWidth: 84,
          minHeight: 34,
          background: filled ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.08)',
          color: filled ? '#0f172a' : '#e2e8f0',
          border: on ? '2px solid #fbbf24' : filled ? '2px solid transparent' : '2px dashed rgba(255,255,255,0.45)',
          boxShadow: on ? '0 0 0 4px rgba(251,191,36,0.25)' : undefined,
          ...extraStyle,
        }}
      >
        {content}
      </button>
    )
  }

  const itemBadge = <img src={curItem ? pic(curItem.key) : ''} alt="" className="w-9 h-9 drop-shadow-lg grow-in" key={`${ri}-${si}`} />

  const binSlot = (s: Slot, cat: WasteCategory | null, row: number | 'else') => {
    const here = active?.at === 'bin' && active.row === row
    const run = runs[ri]
    return (
      <div className="relative">
        {slotBtn(
          s,
          cat ? (
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm shrink-0" style={{ background: BIN_INFO[cat].color }} />
              {BIN_INFO[cat].name}
            </span>
          ) : (
            '+ ถัง'
          ),
          !!cat,
          here ? { boxShadow: `0 0 0 4px ${run?.ok ? 'rgba(34,197,94,0.7)' : 'rgba(239,68,68,0.8)'}` } : undefined,
        )}
        {here && <span className="absolute -top-7 left-1/2 -translate-x-1/2">{itemBadge}</span>}
        {here && <span className="absolute -right-3 -top-3 text-lg">{run?.ok ? '✅' : '❌'}</span>}
      </div>
    )
  }

  const arrow = (label?: string, color = '#5eead4') => (
    <div className="flex items-center shrink-0" style={{ color }}>
      {label && <span className="text-[11px] font-bold mr-1">{label}</span>}
      <span className="block h-0.5 w-5" style={{ background: color }} />
      <span className="text-xs">▶</span>
    </div>
  )
  const down = (label?: string) => (
    <div className="flex flex-col items-center w-[190px] -my-0.5" style={{ color: '#fda4af' }}>
      <span className="block w-0.5 h-3 bg-current" />
      {label && <span className="text-[11px] font-bold">{label}</span>}
      <span className="block w-0.5 h-3 bg-current" />
    </div>
  )

  const flowchart = (
    <div className="rounded-2xl p-4 overflow-x-auto" style={{ background: '#0c1f1c', border: '1px solid var(--color-surface-3)' }}>
      {/* Everything is centred on a 190px column; the chart shrinks on phones so no bin is cut off */}
      <div className={def.procSlots > 0 ? 'min-w-[500px] max-sm:[zoom:0.6]' : 'min-w-[390px] max-sm:[zoom:0.78]'}>
        <div className="w-[190px] text-center">
          <span className="inline-block rounded-full px-5 py-1.5 text-sm font-bold" style={{ background: '#334155' }}>
            START
          </span>
        </div>
        {down()}
        <div className="w-[190px] text-center relative">
          <span className="inline-flex items-center gap-2 px-5 py-1.5 text-sm font-bold" style={{ background: '#0f766e', transform: 'skewX(-14deg)', boxShadow: active?.at === 'input' ? '0 0 0 4px rgba(251,191,36,0.6)' : undefined }}>
            <span style={{ transform: 'skewX(14deg)' }}>INPUT: ขยะ 1 ชิ้น</span>
          </span>
          {active?.at === 'input' && curItem && (
            <span className="absolute left-[200px] top-0 flex items-center gap-2 text-sm whitespace-nowrap">
              {itemBadge}
              <span className="font-semibold">{curItem.name}</span>
            </span>
          )}
        </div>
        {flow.rows.map((r, i) => {
          const atCond = active?.at === 'cond' && active.row === i
          return (
            <div key={i}>
              {down(i > 0 ? 'ไม่ใช่' : undefined)}
              <div className="flex items-center gap-2">
                <div className="relative shrink-0 flex items-center justify-center" style={{ width: 190, height: 96 }}>
                  <div
                    className="absolute inset-0 transition-colors"
                    style={{
                      clipPath: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)',
                      background: atCond ? (active.yes ? '#15803d' : '#9f1239') : '#155e75',
                    }}
                  />
                  <div className="relative flex flex-col items-center gap-0.5">
                    <span className="text-[10px] font-bold text-cyan-200">{i === 0 ? 'IF' : 'ELSE IF'}</span>
                    {slotBtn({ kind: 'cond', row: i }, r.cond ? CONDITIONS[r.cond].short : '+ เงื่อนไข', !!r.cond, { minWidth: 96 })}
                  </div>
                  {atCond && (
                    <span className="absolute -left-2 -top-2 flex items-center gap-1">
                      {itemBadge}
                      <span className="rounded-full px-2 text-xs font-bold" style={{ background: active.yes ? '#22c55e' : '#ef4444' }}>
                        {active.yes ? 'ใช่' : 'ไม่ใช่'}
                      </span>
                    </span>
                  )}
                </div>
                {arrow('ใช่')}
                {/* PROCESS boxes run top to bottom, like in a real flowchart */}
                {r.procs.length > 0 && <div className="flex flex-col items-center gap-0.5 shrink-0">
                {r.procs.map((p, s) => {
                  const here = active?.at === 'proc' && active.row === i && active.slot === s
                  return (
                    <div key={s} className="flex flex-col items-center relative">
                      {s > 0 && <span className="text-[10px] leading-3" style={{ color: '#5eead4' }}>▼</span>}
                      {slotBtn(
                        { kind: 'proc', row: i, slot: s },
                        p ? (
                          <span className="flex items-center justify-center gap-1">
                            <img src={pic(PROCESSES[p].icon)} alt="" className="w-4 h-4 shrink-0" />
                            {PROCESSES[p].label}
                          </span>
                        ) : (
                          <span className="opacity-70">PROCESS (ว่างได้)</span>
                        ),
                        !!p,
                        { borderRadius: 4, width: 124, ...(here ? { boxShadow: '0 0 0 4px rgba(251,191,36,0.7)' } : {}) },
                      )}
                      {here && <span className="absolute -left-6 bottom-0">{itemBadge}</span>}
                    </div>
                  )
                })}
                </div>}
                {r.procs.length > 0 && arrow()}
                {binSlot({ kind: 'bin', row: i }, r.bin, i)}
              </div>
            </div>
          )
        })}
        {down('ไม่ใช่')}
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center justify-center rounded-lg text-sm font-bold" style={{ width: 190, height: 40, background: '#7f1d1d' }}>
            ELSE (ไม่ใช่ทุกข้อ)
          </span>
          {arrow()}
          {binSlot({ kind: 'else' }, flow.elseBin, 'else')}
        </div>
        <div className="w-[190px] text-center pt-3">
          <span className="inline-block rounded-full px-6 py-1.5 text-sm font-bold" style={{ background: '#334155' }}>
            END
          </span>
        </div>
      </div>
    </div>
  )

  const palette = () => {
    if (!sel) return <p className="text-sm text-[var(--color-ink-dim)]">แตะช่องในผังงานเพื่อเลือก/เปลี่ยนสิ่งที่ใส่</p>
    if (sel.kind === 'cond')
      return (
        <div className="space-y-2">
          <p className="text-sm font-semibold">เลือกเงื่อนไขให้ {sel.row === 0 ? 'IF' : 'ELSE IF'} ข้อ {sel.row + 1}</p>
          {def.conds.map((c) => (
            <button key={c} onClick={() => setSlot(sel, c)} className="block w-full text-left rounded-xl px-3 py-2 text-sm font-semibold" style={{ background: '#155e75' }}>
              ◇ {CONDITIONS[c].label}
            </button>
          ))}
        </div>
      )
    if (sel.kind === 'proc')
      return (
        <div className="space-y-2">
          <p className="text-sm font-semibold">เลือก PROCESS (ช่องที่ {sel.slot + 1} ของทาง IF ข้อ {sel.row + 1})</p>
          {def.procs.map((p) => (
            <button key={p} onClick={() => setSlot(sel, p)} className="flex items-center gap-2 w-full text-left rounded-xl px-3 py-2 text-sm font-semibold" style={{ background: '#334155' }}>
              <img src={pic(PROCESSES[p].icon)} alt="" className="w-6 h-6" /> {PROCESSES[p].label}
            </button>
          ))}
          <button onClick={() => setSlot(sel, null)} className="btn-ghost w-full rounded-xl px-3 py-2 text-sm">
            ⬜ ปล่อยว่าง (ไม่ต้องทำอะไร)
          </button>
        </div>
      )
    return (
      <div className="space-y-2">
        <p className="text-sm font-semibold">{sel.kind === 'else' ? 'ELSE: ถ้าไม่ใช่ทุกข้อ ให้ไปถัง…' : `ถ้า "ใช่" ที่ข้อ ${sel.row + 1} ให้ไปถัง…`}</p>
        {def.bins.map((b) => (
          <button
            key={b}
            onClick={() => setSlot(sel, b)}
            className="flex items-center gap-2 w-full text-left rounded-xl px-3 py-2 text-sm font-semibold"
            style={{ background: BIN_INFO[b].color, color: BIN_INFO[b].text }}
          >
            <img src={pic(BIN_INFO[b].icon)} alt="" className="w-6 h-6" /> {BIN_INFO[b].name}
          </button>
        ))}
      </div>
    )
  }

  const itemsStrip = (
    <div className="rounded-xl p-3" style={{ background: 'var(--color-surface-2)' }}>
      <p className="text-xs text-[var(--color-ink-dim)] mb-2">ขยะที่จะทดสอบกับเครื่อง ({def.items.length} ชิ้น)</p>
      <div className="grid grid-cols-3 gap-1.5">
        {def.items.map((it, i) => {
          const done = phase === 'run' && (i < ri || (i === ri && outcome !== 'running'))
          const r = runs[i]
          return (
            <span key={i} title={it.name} className="relative rounded-lg p-1 flex flex-col items-center text-center" style={{ background: i === ri && phase === 'run' ? 'rgba(251,191,36,0.25)' : 'rgba(255,255,255,0.06)' }}>
              <img src={pic(it.key)} alt={it.name} className="w-8 h-8" />
              <span className="text-[10px] leading-tight mt-0.5">{it.name}</span>
              {done && r && <span className="absolute -right-1 -bottom-1 text-xs">{r.ok ? '✅' : '❌'}</span>}
            </span>
          )
        })}
      </div>
    </div>
  )

  // ------------------------------------------------------------ phases
  if (phase === 'design' || phase === 'run') {
    const failRun = outcome === 'fail' ? runs[ri] : null
    return (
      <div className="space-y-4 pop-in">
        {header}
        <div className={`grid gap-4 items-start lg:grid-cols-[minmax(0,1fr)_290px] ${def.procSlots > 0 ? 'min-[860px]:grid-cols-[minmax(0,1fr)_220px]' : 'md:grid-cols-[minmax(0,1fr)_220px]'}`}>
          {flowchart}
          <div className="space-y-3">
            {phase === 'design' ? (
              <>
                <div className="rounded-xl p-3" style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.4)' }}>
                  {palette()}
                </div>
                {itemsStrip}
                {warn && <p className="text-sm text-[var(--color-coral)]">{warn}</p>}
                <button onClick={startRun} className="btn-primary w-full rounded-xl py-3 font-display font-semibold">
                  ▶ เปิดเครื่อง ทดสอบผังงาน
                </button>
                {tries >= 3 && !usedAnswer && (
                  <button
                    onClick={() => {
                      setFlow({ rows: def.answer.rows.map((r) => ({ ...r, procs: [...r.procs] })), elseBin: def.answer.elseBin })
                      setUsedAnswer(true)
                      setSel(null)
                    }}
                    className="btn-ghost w-full rounded-xl py-2 text-sm"
                  >
                    💡 ดูเฉลยผังงาน
                  </button>
                )}
              </>
            ) : (
              <>
                {itemsStrip}
                {outcome === 'running' && (
                  <button onClick={() => setFast(!fast)} className="btn-ghost w-full rounded-xl py-2 text-sm">
                    {fast ? '🐢 ช้าลง' : '⏩ เร่งความเร็ว'}
                  </button>
                )}
                {failRun && (
                  <div className="rounded-xl p-3 space-y-3 pop-in" style={{ background: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.5)' }}>
                    <p className="font-display font-bold text-[var(--color-coral)]">🐞 เครื่องคัดผิด! (Bug)</p>
                    <p className="text-sm">{failRun.why}</p>
                    <button
                      onClick={() => {
                        setTries(tries + 1)
                        setPhase('design')
                      }}
                      className="btn-gold w-full rounded-xl py-2.5 font-semibold"
                    >
                      🔧 กลับไปแก้ผังงาน
                    </button>
                  </div>
                )}
                {outcome === 'pass' && (
                  <div className="rounded-xl p-3 space-y-3 pop-in" style={{ background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.5)' }}>
                    <p className="font-display font-bold text-[var(--color-mint)]">✅ เครื่องคัดแยกถูกทุกชิ้น!</p>
                    <p className="text-sm">
                      {usedAnswer ? 'ดูเฉลยแล้ว ลองจำหลักการไว้นะ' : tries === 0 ? 'ออกแบบถูกตั้งแต่ครั้งแรก เก่งมาก! ⭐' : `แก้บั๊กสำเร็จใน ${tries + 1} ครั้ง`}
                    </p>
                    <button onClick={() => setPhase('rush')} className="btn-primary w-full rounded-xl py-3 font-display font-semibold">
                      ⚡ ไปชั่วโมงเร่งด่วน
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (phase === 'rush') {
    return (
      <div className="space-y-3">
        <div ref={fsRef} className="relative" style={isFs ? { background: '#0b2420', width: '100vw', height: '100vh' } : undefined}>
          <div ref={hostRef} className={isFs ? 'w-full h-full' : 'rounded-2xl overflow-hidden border border-[var(--color-surface-3)] w-full'} style={isFs ? undefined : { aspectRatio: '16 / 9' }} />
          {isFs && (
            <button onClick={toggleFs} className="absolute right-2 top-2 rounded-lg w-9 h-9 font-bold" style={{ background: 'rgba(255,255,255,0.15)', color: '#fff', border: '1px solid rgba(255,255,255,0.4)' }} aria-label="ออกจากเต็มจอ">
              ✕
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <p className="text-xs text-[var(--color-ink-dim)]">แตะปุ่ม ใช่ / ไม่ใช่ หรือกด ← (ใช่) · → (ไม่ใช่)</p>
          {canFs && (
            <button onClick={toggleFs} className="btn-gold rounded-xl px-4 py-2 text-sm font-semibold">
              ⛶ เล่นแบบเต็มจอ
            </button>
          )}
        </div>
      </div>
    )
  }

  // wrap
  const r = rush!
  const last = li + 1 >= levels.length
  const finishLevel = () => {
    const all = [...scores, { tries, usedAnswer, rush: r, bonus: levelBonus }]
    setScores(all)
    if (last) onComplete(all.reduce((s, x) => s + x.bonus, 0))
    else startLevel(li + 1)
  }
  return (
    <div className="space-y-4 pop-in">
      <div className="rounded-2xl p-5 text-center space-y-2" style={{ background: 'linear-gradient(180deg, #17352f, #10241f)', border: '2px solid var(--color-gold)' }}>
        <img src={pic('trophy')} alt="" className="w-14 h-14 mx-auto grow-in" />
        <p className="font-display text-2xl font-bold">ด่าน {level} เสร็จแล้ว!</p>
        <p className="text-3xl font-bold text-[var(--color-gold)]">+{levelBonus} แต้มโบนัส</p>
        <p className="text-sm text-[var(--color-ink-dim)]">
          ชั่วโมงเร่งด่วน: คัดถูก {r.correct} ชิ้น · พลาด {r.wrong} ครั้ง · คอมโบสูงสุด x{r.bestCombo}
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
        <button onClick={finishLevel} className="btn-primary rounded-xl py-3 font-display font-semibold sm:col-span-2">
          {last ? 'ไปต่อ →' : `ด่านต่อไป: ${LEVELS[levels[li + 1]].title} →`}
        </button>
        <button
          onClick={() => {
            setRush(null)
            setPhase('rush')
          }}
          className="btn-ghost rounded-xl py-3"
        >
          🔁 เล่นชั่วโมงเร่งด่วนอีกครั้ง
        </button>
      </div>
    </div>
  )
}
