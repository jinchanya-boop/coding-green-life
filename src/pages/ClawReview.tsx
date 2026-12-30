import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AmbientBackground } from '../components/AmbientBackground'
import { ClawCode, ClawFigure } from '../components/ClawFigure'
import { FullBox, FullButton, useFullScreen } from '../components/FullBox'
import { useStudent } from '../context/StudentContext'
import { CLAW_KEY, DOLLS, JACKPOT_AT, RARE_STREAK, SECRETS, SLIP, TOPICS, answer, dollsFound, fillMachine, openQuestions, readClaw, secretsFound, topicOf, withGold, type Ball, type ClawSave, type Doll, type Secret } from '../games/claw/clawContent'
import { CH, CW, Claw, drawMachine } from '../games/claw/clawMachine'
import { dollPic } from '../games/claw/plush'

const dollSrc = (pic: string) => dollPic(pic, fluent)
import { burstConfetti } from '../lib/confetti'
import { fluent } from '../lib/fluent'
import { music } from '../lib/music'
import { isMuted, setMuted, sfx } from '../lib/sfx'
import { shuffleOptions } from '../lib/shuffle'

const GOLD = 'var(--color-gold)'

const isRare = (d: Doll) => d.set === 'rare'
const today = () => new Date().toLocaleDateString('en-CA')

/** Jackpot reels: pictures spin and stop one after another on the dolls that were won. */
function Reels({ dolls, onStop }: { dolls: Doll[]; onStop: () => void }) {
  const still = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const [tick, setTick] = useState(still ? 999 : 0)
  const stopAt = (i: number) => 10 + i * 6
  const last = stopAt(dolls.length - 1)
  const stopped = tick >= last
  useEffect(() => {
    if (stopped) return
    const id = setInterval(() => setTick((t) => t + 1), 80)
    return () => clearInterval(id)
  }, [stopped])
  useEffect(() => {
    if (tick < last && dolls.some((_, i) => tick === stopAt(i))) sfx.pop()
  }, [tick, last, dolls])
  const onStopRef = useRef(onStop)
  useEffect(() => {
    if (stopped) onStopRef.current()
  }, [stopped])
  return (
    <div className="flex justify-center gap-2 rounded-2xl p-2.5" style={{ background: 'linear-gradient(180deg,#ef3b55,#b5152d)' }}>
      {dolls.map((d, i) => {
        const stop = tick >= stopAt(i)
        return (
          <div key={d.pic} className="flex-1 min-w-0 rounded-xl py-3 px-1" style={{ background: '#fffbeb' }}>
            <img src={dollSrc(stop ? d.pic : DOLLS[(tick + i * 5) % DOLLS.length].pic)} alt="" className={`w-16 h-16 sm:w-20 sm:h-20 mx-auto object-contain ${stop ? 'grow-in' : 'blur-[1px]'}`} />
            <p className="text-xs font-bold text-[#4a1420] mt-1 min-h-8 leading-tight">{stop ? d.name : ''}</p>
          </div>
        )
      })}
    </div>
  )
}

function SecretFound({ doll }: { doll: Secret }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl p-3 text-left" style={{ background: 'linear-gradient(100deg,#4c1d95,#831843)', border: '2px solid #f0abfc' }}>
      <img src={dollSrc(doll.pic)} alt="" className="w-20 h-20 shrink-0 float-y" style={{ filter: 'drop-shadow(0 0 12px #f0abfc)' }} />
      <div>
        <p className="text-sm font-bold text-[#f5d0fe]">🤫 เจอตัวลับ!</p>
        <p className="font-display text-xl font-bold text-white">{doll.name}</p>
        <p className="text-sm text-white">{doll.why}</p>
      </div>
    </div>
  )
}

/** A small bar chart for questions that read data: every bar carries its value, so no axis is needed. */
function QuestionChart({ chart, color }: { chart: NonNullable<Ball['q']['chart']>; color: string }) {
  const top = Math.max(...chart.bars.map((b) => b.value))
  return (
    <figure className="rounded-xl px-3 pt-3 pb-2" style={{ background: 'var(--color-surface-2)' }} role="img" aria-label={`กราฟแท่ง: ${chart.bars.map((b) => `${b.label} ${b.value} ${chart.unit}`).join(', ')}`}>
      <div className="flex items-end justify-around gap-3 h-36 border-b border-white/25">
        {chart.bars.map((b) => (
          <div key={b.label} className="flex-1 max-w-16 flex flex-col items-center justify-end h-full">
            <span className="text-xs font-semibold mb-1">{b.value}</span>
            <div className="w-full rounded-t" style={{ height: `${(b.value / top) * 78}%`, background: color }} />
          </div>
        ))}
      </div>
      <div className="flex justify-around gap-3 pt-1.5">
        {chart.bars.map((b) => (
          <span key={b.label} className="flex-1 max-w-16 text-center text-[11px] leading-tight text-[var(--color-ink-dim)]">{b.label}</span>
        ))}
      </div>
      <figcaption className="text-[11px] text-center text-[var(--color-ink-dim)] mt-1">หน่วย: {chart.unit}</figcaption>
    </figure>
  )
}

/** The question inside a ball, then the result. */
function BallDialog({ ball, streak, onAnswer, onClose }: { ball: Ball; streak: number; onAnswer: (ok: boolean) => (Doll | Secret)[]; onClose: (ok: boolean) => void }) {
  const t = topicOf(ball.q.topic)
  const { options, correctIndex } = useMemo(() => shuffleOptions(ball.q.options, 0), [ball])
  const [done, setDone] = useState<{ ok: boolean; dolls: Doll[]; secrets: Secret[] } | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    boxRef.current?.focus()
  }, [done])

  const jackpot = !!ball.gold && !!done?.ok
  const party = () => {
    burstConfetti(140)
    sfx.levelUp()
  }
  const choose = (i: number) => {
    const ok = i === correctIndex
    const won = onAnswer(ok)
    const secrets = won.filter((d): d is Secret => d.set === 'secret')
    const dolls = won.filter((d) => d.set !== 'secret')
    setDone({ ok, dolls, secrets })
    if (!ok) return sfx.bad()
    if (ball.gold) return // the reels celebrate when they stop
    if (secrets.length || dolls.some(isRare)) return party()
    burstConfetti(45)
    sfx.good()
  }
  const rare = !!done?.dolls.some(isRare)
  const border = done ? (jackpot || rare ? '#fde047' : done.ok ? '#4ade80' : '#fb923c') : ball.gold ? '#fde047' : t.color

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto" style={{ background: 'rgba(4,16,13,0.78)' }} role="dialog" aria-modal="true" aria-label={done ? 'ผลคำตอบ' : `คำถามเรื่อง${t.name}`}>
      <div className="min-h-full flex items-center justify-center p-4">
        <div ref={boxRef} tabIndex={-1} key={done ? 'r' : 'q'} className="pop-in w-full max-w-lg rounded-3xl p-5 space-y-4 outline-none" style={{ background: 'linear-gradient(180deg,#17352f,#10241f)', border: `3px solid ${border}` }}>
          {!done ? (
            <>
              {ball.gold && (
                <p className="rounded-xl px-3 py-2 text-center font-display font-bold text-[#451a03]" style={{ background: 'linear-gradient(90deg,#fde047,#f59e0b)' }}>
                  🌟 ลูกทองแจ็คพอต! ตอบถูกได้ตุ๊กตา 3 ตัวรวด
                </p>
              )}
              <p className="flex items-center gap-2 text-sm font-semibold" style={{ color: t.color }}>
                <img src={fluent(t.pic)} alt="" className="w-9 h-9" /> เรื่อง{t.name}
                {streak % RARE_STREAK === RARE_STREAK - 1 && <span className="ml-auto text-[#fde047]">✨ ข้อนี้ลุ้นตัวหายาก!</span>}
              </p>
              <p className="text-lg font-semibold leading-relaxed">{ball.q.q}</p>
              {ball.q.chart && <QuestionChart chart={ball.q.chart} color={t.color} />}
              {ball.q.figure && <ClawFigure kind={ball.q.figure} />}
              {ball.q.code && <ClawCode code={ball.q.code} />}
              <div className="space-y-2">
                {options.map((o, i) => (
                  <button key={o} onClick={() => choose(i)} className="w-full text-left rounded-xl px-4 py-2.5 min-h-12 flex items-center gap-3 transition-colors hover:bg-white/10" style={{ background: 'var(--color-surface-2)', border: `2px solid ${t.color}66` }}>
                    <span className="w-7 h-7 rounded-full shrink-0 flex items-center justify-center text-sm font-bold" style={{ background: t.color, color: '#0b1715' }}>
                      {['ก', 'ข', 'ค', 'ง'][i]}
                    </span>
                    <span>{o}</span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="text-center space-y-3" role="status">
              {jackpot ? (
                <>
                  <p className="font-display text-3xl font-extrabold text-[#fde047]">🎰 JACKPOT!</p>
                  <Reels dolls={done.dolls} onStop={party} />
                  {rare && <p className="text-sm font-semibold text-[#fde047]">✨ แถมตัวหายาก เพราะถูก {RARE_STREAK} ข้อติดพอดี</p>}
                </>
              ) : done.dolls.length ? (
                <>
                  <p className="font-display text-xl font-bold" style={{ color: border }}>
                    {rare ? `✨ ถูก ${RARE_STREAK} ข้อติด! ได้ตัวหายาก` : '🎉 ถูกต้อง! ได้ตุ๊กตา'}
                  </p>
                  <div className="grow-in">
                    <img src={dollSrc(done.dolls[0].pic)} alt="" className="w-32 h-32 mx-auto float-y" style={rare ? { filter: 'drop-shadow(0 0 18px #fde047)' } : undefined} />
                  </div>
                  <p className="font-display text-2xl font-bold">{done.dolls[0].name}</p>
                </>
              ) : (
                <>
                  <p className="text-5xl">💡</p>
                  <p className="font-display text-xl font-bold text-[#fdba74]">ยังไม่ใช่นะ ตุ๊กตาจะกลับลงตู้</p>
                  <p className="text-sm">
                    {ball.gold ? 'ลูกทองกลายเป็นตุ๊กตาธรรมดาแล้ว ตอบถูกอีก 2 ข้อ ลูกทองจะกลับมา' : 'อ่านตรงนี้ แล้วคีบตัวเดิมมาแก้ตัวได้เลย'}
                  </p>
                </>
              )}
              {done.secrets.map((d) => (
                <SecretFound key={d.pic} doll={d} />
              ))}
              <p className="rounded-2xl p-3.5 text-left text-sm leading-relaxed" style={{ background: 'rgba(255,255,255,0.07)' }}>
                🌱 {ball.q.explain}
              </p>
              <button onClick={() => onClose(done.ok)} className={`${done.ok ? 'btn-primary' : 'btn-gold'} w-full rounded-xl py-3 font-display font-semibold`}>
                {done.ok ? 'เก็บเข้าตู้ แล้วคีบต่อ →' : 'กลับไปคีบใหม่'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function DollShelf({ save }: { save: ClawSave }) {
  const sets = [...TOPICS.map((t) => ({ id: t.id as Doll['set'], name: t.name, color: t.color })), { id: 'rare' as const, name: `หายาก ✨ (ถูก ${RARE_STREAK} ข้อติด)`, color: '#fde047' }]
  return (
    <section className="rounded-2xl p-4 space-y-3" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-surface-3)' }}>
      <h2 className="font-display text-lg font-semibold">
        🧸 ตุ๊กตาของฉัน {dollsFound(save)}/{DOLLS.length}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {sets.map((s) => (
          <div key={s.id} className="rounded-xl p-2.5" style={{ background: 'var(--color-surface-2)', borderLeft: `4px solid ${s.color}` }}>
            <p className="text-xs font-semibold mb-1.5" style={{ color: s.color }}>
              {s.name}
            </p>
            <div className="grid grid-cols-4 gap-1.5 text-center">
              {DOLLS.filter((d) => d.set === s.id).map((d) => {
                const n = save.dolls[d.pic] ?? 0
                return (
                  <div key={d.pic} className="relative">
                    <img src={dollSrc(d.pic)} alt={n ? d.name : 'ยังไม่ได้ตัวนี้'} className="w-12 h-12 mx-auto" style={n ? undefined : { filter: 'brightness(0) invert(1)', opacity: 0.16 }} />
                    {n > 1 && (
                      <span className="absolute right-0 top-0 rounded-full px-1.5 text-[11px] font-bold" style={{ background: GOLD, color: '#1f2937' }}>
                        ×{n}
                      </span>
                    )}
                    <p className="text-[11px] leading-tight mt-0.5">{n ? d.name : '???'}</p>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-xl p-3 space-y-2" style={{ background: 'linear-gradient(120deg,#2e1065,#500724)', border: '2px solid #a855f7' }}>
        <p className="font-display font-semibold text-[#f5d0fe]">
          🤫 ตัวลับ {secretsFound(save)}/{SECRETS.length} <span className="text-xs font-normal">ไขคำใบ้ให้ออกนะ</span>
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {SECRETS.map((d) => {
            const found = !!save.dolls[d.pic]
            return (
              <div key={d.pic} className="flex items-center gap-2.5 rounded-lg p-2" style={{ background: 'rgba(0,0,0,0.28)' }}>
                {found ? (
                  <img src={dollSrc(d.pic)} alt="" className="w-12 h-12 shrink-0" />
                ) : (
                  <span className="w-12 h-12 shrink-0 rounded-full flex items-center justify-center font-display text-2xl font-bold text-[#f0abfc]" style={{ background: 'rgba(240,171,252,0.14)', border: '2px dashed #a855f7' }}>
                    ?
                  </span>
                )}
                <p className="text-xs leading-snug text-white">
                  {found ? (
                    <>
                      <b className="text-sm">{d.name}</b>
                      <br />
                      {d.why}
                    </>
                  ) : (
                    `“${d.riddle}”`
                  )}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default function ClawReview() {
  const navigate = useNavigate()
  const { profile, saveDraft, countWeek } = useStudent()
  const save = readClaw(profile?.drafts)
  const open = openQuestions(profile?.missions)
  const [balls, setBalls] = useState<Ball[]>(() => fillMachine(open, save))
  const [caught, setCaught] = useState<number | null>(null)
  const [streak, setStreak] = useState(0)
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [muted, setMutedState] = useState(isMuted())
  const [tunes, setTunes] = useState(music.isOn())
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const claw = useRef<Claw | null>(null)
  const ballsRef = useRef(balls)
  const jackRef = useRef(save.jack)
  /** the next grab cannot slip: after a slip, or when going back for a wrong answer */
  const firm = useRef(false)
  /** a wrong answer was given in this machine */
  const spoiled = useRef(false)
  const left = balls.filter((b) => !b.gone).length
  const ready = open.length > 0
  const playing = ready && left > 0
  const fs = useFullScreen()
  const locked = busy || caught !== null

  // Green City is a long page; without this the machine opens scrolled out of view
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [])
  useEffect(() => {
    ballsRef.current = balls
  }, [balls])
  // music starts with the first tap in the page (browsers need one) and stops on leaving
  useEffect(() => {
    const go = () => music.start()
    window.addEventListener('pointerdown', go, { once: true })
    window.addEventListener('keydown', go, { once: true })
    return () => {
      window.removeEventListener('pointerdown', go)
      window.removeEventListener('keydown', go)
      music.stop()
      music.hype(false)
      music.duck(false)
    }
  }, [])
  useEffect(() => {
    music.hype(balls.some((b) => b.gold && !b.gone))
  }, [balls])
  useEffect(() => {
    music.duck(caught !== null)
  }, [caught])
  useEffect(() => {
    jackRef.current = save.jack
  }, [save.jack])

  const grab = () => {
    const c = claw.current
    if (!c || c.phase !== 'aim') return
    const slip = !firm.current && Math.random() < SLIP
    firm.current = false
    c.grab(ballsRef.current, slip)
    setBusy(true)
    setNote(null)
    sfx.pop()
  }
  const push = (d: number) => {
    if (claw.current) claw.current.push = d
  }

  useEffect(() => {
    if (!playing) return
    const canvas = canvasRef.current!
    const g = canvas.getContext('2d')!
    const c = new Claw()
    claw.current = c
    if (import.meta.env.DEV) (window as unknown as { __claw?: Claw }).__claw = c // for automated play-tests
    let raf = 0
    let last = performance.now()
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const e = c.step(dt, ballsRef.current)
      if (e === 'touch') sfx.flap()
      if (e === 'caught') {
        setBusy(false)
        setCaught(c.held)
      }
      if (e === 'slipped') {
        firm.current = true
        sfx.bad()
        setNote('อุ๊ย หลุดมือ! คีบอีกทีนะ รอบนี้กบจับแน่นแน่นอน')
      }
      if (e === 'back') setBusy(false)
      if (e === 'missed') {
        setBusy(false)
        setNote('ตรงนี้ไม่มีตุ๊กตาแล้ว เลื่อนไปหาตัวที่ยังอยู่ในตู้นะ')
      }
      drawMachine(g, c, ballsRef.current, jackRef.current)
    }
    raf = requestAnimationFrame(frame)
    const aim = (e: PointerEvent) => {
      if (e.type === 'pointermove' && e.pointerType !== 'mouse' && !e.buttons) return
      const r = canvas.getBoundingClientRect()
      c.target = ((e.clientX - r.left) / r.width) * CW
    }
    const key = (e: KeyboardEvent) => {
      if (document.querySelector('[role=dialog]')) return
      const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
      if (d) {
        e.preventDefault()
        if (e.type === 'keydown') c.push = d
        else if (c.push === d) c.push = 0
      } else if (e.type === 'keydown' && (e.key === ' ' || e.key === 'ArrowDown') && !(e.target as HTMLElement).closest('button')) {
        e.preventDefault()
        grab()
      }
    }
    const stop = () => (c.push = 0)
    canvas.addEventListener('pointerdown', aim)
    canvas.addEventListener('pointermove', aim)
    window.addEventListener('keydown', key)
    window.addEventListener('keyup', key)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
    window.addEventListener('blur', stop)
    return () => {
      cancelAnimationFrame(raf)
      claw.current = null
      canvas.removeEventListener('pointerdown', aim)
      canvas.removeEventListener('pointermove', aim)
      window.removeEventListener('keydown', key)
      window.removeEventListener('keyup', key)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      window.removeEventListener('blur', stop)
    }
  }, [playing])

  if (!profile) return null

  const onAnswer = (ok: boolean) => {
    if (!ok) spoiled.current = true
    const b = balls[caught!]
    const r = answer(save, b.q, { ok, streak, gold: b.gold, doll: b.doll, perfect: left === 1 && !spoiled.current, today: today() })
    saveDraft(CLAW_KEY, r.save)
    if (ok) countWeek('claw')
    setStreak(r.streak)
    return r.dolls
  }
  const onClose = (ok: boolean) => {
    const i = caught!
    const next = withGold(
      balls.map((b, k) => (k === i ? { ...b, gone: ok, gold: false } : b)),
      save
    )
    setBalls(next)
    claw.current?.settle(ok)
    if (!ok) {
      firm.current = true
      setBusy(true) // until the ball is back in its place
    }
    setCaught(null)
    const newGold = next.some((b) => b.gold && !b.gone) && !balls.some((b) => b.gold)
    setNote(newGold ? '🌟 ลูกทองแจ็คพอตมาแล้ว! รีบไปคีบเลย' : ok ? null : 'ตุ๊กตากลับลงตู้แล้ว คีบมาแก้ตัวได้เลย')
  }
  const refill = () => {
    setBalls(fillMachine(open, save))
    spoiled.current = false
    firm.current = false
    setNote(null)
  }
  const arrow = (d: number, text: string, label: string) => (
    <button
      aria-label={label}
      disabled={locked}
      onPointerDown={() => push(d)}
      onPointerLeave={() => push(0)}
      onContextMenu={(e) => e.preventDefault()}
      className="rounded-2xl min-h-14 text-2xl font-bold select-none disabled:opacity-50"
      style={{ background: '#19b3b8', border: '3px solid #fff', color: '#fff', touchAction: 'none' }}
    >
      {text}
    </button>
  )

  return (
    <div className="min-h-screen eco-grid-bg pb-16 relative">
      <AmbientBackground />
      <main className="max-w-xl mx-auto px-4 pt-3 relative z-10 space-y-3">
        <div className="flex items-center gap-2">
          <button onClick={() => navigate('/world')} className="btn-ghost rounded-full px-3 min-h-10 text-xs shrink-0">
            ← Green City
          </button>
          <h1 className="font-display text-lg sm:text-xl font-bold flex-1 text-center">🧸 ตู้คีบรักษ์โลก</h1>
          <button
            onClick={() => {
              music.setOn(!tunes)
              setTunes(!tunes)
              if (!tunes) music.start()
            }}
            disabled={muted}
            aria-pressed={tunes && !muted}
            aria-label={tunes ? 'ปิดเพลง' : 'เปิดเพลง'}
            title={tunes ? 'ปิดเพลง' : 'เปิดเพลง'}
            className="btn-ghost rounded-full w-10 h-10 text-sm shrink-0 disabled:opacity-40"
            style={{ textDecoration: tunes && !muted ? undefined : 'line-through' }}
          >
            🎵
          </button>
          <button
            onClick={() => {
              setMuted(!muted)
              setMutedState(!muted)
              music.refresh()
            }}
            aria-label={muted ? 'เปิดเสียง' : 'ปิดเสียง'}
            className="btn-ghost rounded-full w-10 h-10 text-sm shrink-0"
          >
            {muted ? '🔇' : '🔊'}
          </button>
        </div>

        {!ready && (
          <div className="rounded-2xl p-6 text-center space-y-3" style={{ background: 'var(--color-surface)', border: `2px solid ${GOLD}` }}>
            <img src={dollSrc('teddy_bear')} alt="" className="w-24 h-24 mx-auto float-y" />
            <p className="font-display text-lg font-semibold">ตู้คีบยังไม่มีตุ๊กตา</p>
            <p className="text-sm">ผ่านภารกิจ M01 ก่อน แล้วคำถามจากเรื่องที่เรียนจะมาอยู่ในตู้นี้</p>
            <button onClick={() => navigate('/world')} className="btn-primary rounded-xl px-6 py-3 font-display font-semibold">
              ไปทำภารกิจ →
            </button>
          </div>
        )}

        {playing && (
          <FullBox
            fs={fs}
            ratio={CW / CH}
            background="linear-gradient(180deg,#ef3b55,#b5152d)"
            className="claw-box rounded-3xl p-2.5 space-y-2.5"
            top={
                <div className="flex items-center justify-between gap-2 px-1.5 text-sm font-bold text-white">
                  <span>เหลือ {left} ตัว</span>
                  <span aria-label={`ถูกติดกัน ${streak % RARE_STREAK} จาก ${RARE_STREAK}`}>
                    หายาก {'⭐'.repeat(streak % RARE_STREAK)}
                    {'☆'.repeat(RARE_STREAK - (streak % RARE_STREAK))}
                  </span>
                </div>
            }
            bottom={
              <>
                <div className="grid grid-cols-[1fr_2fr_1fr] gap-2">
                  {arrow(-1, '◀', 'เลื่อนซ้าย')}
                  <button onClick={grab} disabled={locked} className="rounded-2xl min-h-14 font-display text-2xl font-bold text-[#4a1420] select-none active:translate-y-0.5 disabled:opacity-70" style={{ background: 'linear-gradient(180deg,#ffd54a,#f5a623)', border: '3px solid #fff', boxShadow: '0 4px 0 #b5152d' }}>
                    คีบ!
                  </button>
                  {arrow(1, '▶', 'เลื่อนขวา')}
                </div>
                {fs.full && <p className="pt-1.5 text-center text-sm font-semibold min-h-7 text-white">{note ?? 'แตะในตู้หรือกด ◀ ▶ เพื่อเล็ง แล้วกด “คีบ!”'}</p>}
              </>
            }
          >
            <canvas ref={canvasRef} width={CW} height={CH} role="img" aria-label={`ตู้คีบ มีตุ๊กตา ${left} ตัว ไฟแจ็คพอต ${save.jack} จาก ${JACKPOT_AT} ดวง`} className="block w-full rounded-2xl cursor-pointer select-none" style={{ touchAction: 'pan-y' }} />
          </FullBox>
        )}
        {playing && <FullButton fs={fs} />}
        {playing && (
          <div className="text-center space-y-1.5">
            <p role="status" className="text-sm font-semibold text-[var(--color-gold)] min-h-5">
              👉 {note ?? 'แตะในตู้หรือกด ◀ ▶ เพื่อเล็ง แล้วกด “คีบ!”'}
            </p>
            <p className="flex justify-center gap-4 text-xs">
              {TOPICS.map((t) => (
                <span key={t.id} className="flex items-center gap-1">
                  <img src={fluent(t.pic)} alt="" className="w-5 h-5" />
                  <b style={{ color: t.color }}>{t.name}</b>
                </span>
              ))}
            </p>
          </div>
        )}

        {playing && (
          <ul className="rounded-2xl px-4 py-3 text-sm space-y-1.5" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-surface-3)' }}>
            <li>🎰 ตอบถูกครบ {JACKPOT_AT} ข้อ ไฟ JACKPOT ติดครบ แล้ว<b className="text-[#fde047]">ลูกทอง</b>จะโผล่มา</li>
            <li>✨ ตอบถูก {RARE_STREAK} ข้อติดกัน ได้ตัวหายาก</li>
            <li>🤫 มีตัวลับซ่อนอยู่ {SECRETS.length} ตัว คำใบ้อยู่ในชั้นตุ๊กตาด้านล่าง</li>
          </ul>
        )}

        {ready && left === 0 && (
          <div className="rounded-2xl p-6 text-center space-y-3 pop-in" style={{ background: 'linear-gradient(180deg,#17352f,#10241f)', border: `2px solid ${GOLD}` }}>
            <img src={fluent('trophy')} alt="" className="w-24 h-24 mx-auto float-y" />
            <p className="font-display text-2xl font-bold">คีบหมดตู้แล้ว!</p>
            <p className="text-sm">
              ตอบถูกแล้ว {open.filter((q) => save.right.includes(q.id)).length} จาก {open.length} ข้อที่เปิดอยู่
              {open.length < 30 && ' · ผ่านภารกิจต่อไปเพื่อเปิดคำถามเพิ่ม'}
            </p>
            <button onClick={refill} className="btn-gold w-full rounded-xl py-3 font-display font-semibold">
              🔄 เติมตุ๊กตาใหม่
            </button>
          </div>
        )}

        <DollShelf save={save} />
      </main>

      {caught !== null && <BallDialog key={caught} ball={balls[caught]} streak={streak} onAnswer={onAnswer} onClose={onClose} />}
    </div>
  )
}
