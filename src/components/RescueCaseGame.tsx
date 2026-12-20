import { useEffect, useMemo, useRef, useState } from 'react'
import { RescueScene, type Mood } from './RescueScene'
import { caseScore, codeWith, rankOf, simulate, type RescueCase } from '../games/rescue/rescueContent'
import { BUG_CARDS } from '../games/rescue/bossContent'
import { burstConfetti } from '../lib/confetti'
import { fluent } from '../lib/fluent'
import { sfx } from '../lib/sfx'

type Phase = 'watch' | 'find' | 'fix' | 'solved'
const PHASES: { key: Phase; label: string }[] = [
  { key: 'watch', label: '👀 ดูอาการ' },
  { key: 'find', label: '🔍 จับบั๊ก' },
  { key: 'fix', label: '🔧 ซ่อม' },
  { key: 'solved', label: '🎉 กู้สำเร็จ' },
]

export interface CaseResult {
  score: number
  wrong: number
  errors: string[]
}

/** One rescue case: watch the city fail, trace the code, accuse a line, fix it, run it. */
export function RescueCaseGame({ c, no, total, onDone }: { c: RescueCase; no: number; total: number; onDone: (r: CaseResult) => void }) {
  const [phase, setPhase] = useState<Phase>('watch')
  const [fix, setFix] = useState<string | null>(null)
  /** which version of the program is on screen: the buggy one, or the one with `ran` */
  const [ran, setRan] = useState<string | null>(null)
  const run = useMemo(() => simulate(c, ran), [c, ran])
  const [pos, setPos] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [fast, setFast] = useState(false)
  const [picked, setPicked] = useState<number | null>(null)
  const [note, setNote] = useState<{ bad: boolean; text: string } | null>(null)
  const [errors, setErrors] = useState<string[]>([])
  const topRef = useRef<HTMLDivElement>(null)

  const atEnd = pos >= run.steps.length - 1
  const step = pos >= 0 ? run.steps[pos] : null
  const prev = pos > 0 ? run.steps[pos - 1] : null
  const testing = phase === 'fix' && playing
  const score = caseScore(errors.length)

  useEffect(() => {
    if (!playing) return
    const id = setTimeout(
      () => {
        if (pos < run.steps.length - 1) {
          const s = run.steps[pos + 1]
          setPos(pos + 1)
          if (s.verdict === 'good') sfx.good()
          else if (s.verdict === 'bad') sfx.bad()
          else if (s.changed) sfx.pop()
          return
        }
        setPlaying(false)
        if (phase !== 'fix') return
        if (run.ok) {
          setPhase('solved')
          setNote(null)
          sfx.levelUp()
          burstConfetti(70)
        } else {
          const text = c.fixes.find((f) => f.id === ran)!.text
          setErrors((e) => [...e, `${c.title}: แก้ผิดเป็น "${text}"`])
          setNote({ bad: true, text: `ยังไม่หาย! ต้องได้: ${run.want} แต่ได้: ${run.got} — ลองซ่อมแบบอื่นดูนะ` })
        }
      },
      pos < 0 ? 150 : fast ? 200 : 650,
    )
    return () => clearTimeout(id)
  }, [playing, pos, run, phase, fast, c, ran])

  const play = () => {
    setNote(null)
    setPos(-1)
    setPlaying(true)
  }
  const accuse = () => {
    if (picked === null) return
    if (picked === c.bugLine) {
      sfx.good()
      setPhase('fix')
      setPlaying(false)
      setNote({ bad: false, text: `จับได้แล้ว! บั๊กอยู่บรรทัดที่ ${picked + 1} เลือกวิธีซ่อมแล้วกดรันได้เลย` })
    } else {
      sfx.bad()
      setErrors((e) => [...e, `${c.title}: ชี้บั๊กผิดบรรทัด "${c.lines[picked].text}"`])
      setNote({ bad: true, text: `บรรทัดที่ ${picked + 1} ไม่ผิด — ${c.lines[picked].ok}` })
      setPicked(null)
    }
  }
  const tryFix = () => {
    if (!fix) return
    setRan(fix)
    play()
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const mood: Mood = phase === 'solved' ? 'happy' : testing ? 'work' : 'alarm'
  const idle = run.steps[0].scene
  const scene = step?.scene ?? (idle.kind === 'green' ? { ...idle, temp: null } : idle)
  const code = codeWith(c, phase === 'fix' || phase === 'solved' ? (fix ?? ran) : null)
  const guide: Record<Phase, string> = {
    watch: 'กดปุ่ม “ดูอาการ” แล้วดูว่าเมืองทำงานผิดตรงไหน',
    find: 'กด ▶ เดินทีละบรรทัด ดูค่าตัวแปร แล้วแตะบรรทัดที่คิดว่าผิด',
    fix: 'เลือกโค้ดใหม่มาแทนบรรทัดที่ผิด แล้วกดรันดูผลในเมือง',
    solved: 'เมืองกลับมาทำงานแล้ว เก่งมาก!',
  }
  const tiny = 'rounded-xl min-h-11 px-3 text-sm font-semibold btn-ghost disabled:opacity-35'

  return (
    <div className="space-y-3 pop-in scroll-mt-3" ref={topRef}>
      <div className="flex items-center gap-3">
        <img src={fluent('detective')} alt="" className="w-12 h-12 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-[var(--color-gold)]">
            คดีที่ {no}/{total} · {c.place}
          </p>
          <p className="font-display text-xl font-bold leading-tight">{c.title}</p>
        </div>
        <p className="text-right text-xs text-[var(--color-ink-dim)] shrink-0">
          คะแนนคดี
          <b className="block text-xl text-[var(--color-gold)]">{score}</b>
        </p>
      </div>

      <ol className="grid grid-cols-4 gap-1.5 text-center text-[11px] sm:text-sm font-semibold">
        {PHASES.map((p, i) => {
          const now = PHASES.findIndex((x) => x.key === phase)
          return (
            <li key={p.key} aria-current={i === now ? 'step' : undefined} className="rounded-lg py-1.5" style={{ background: i === now ? 'var(--color-gold)' : i < now ? 'rgba(94,234,212,0.25)' : 'var(--color-surface-2)', color: i === now ? '#1f2937' : undefined }}>
              {p.label}
            </li>
          )
        })}
      </ol>

      <div className="rounded-xl px-4 py-2.5 text-sm space-y-1" style={{ background: 'var(--color-surface-2)' }}>
        {phase === 'watch' && <p>🚨 {c.alarm}</p>}
        <p>
          🎯 <b>ที่ถูกต้อง:</b> {c.goal}
        </p>
        <p className="text-[var(--color-gold)]">
          👉 <b>{guide[phase]}</b>
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-2 items-start">
        <div className="space-y-3 min-w-0">
          <RescueScene scene={scene} mood={mood} say={step?.say} />
          {phase !== 'solved' && (
            <div className="flex gap-2">
              <button className={tiny} aria-label="ย้อนกลับหนึ่งขั้น" disabled={playing || pos <= 0 || phase === 'watch'} onClick={() => setPos(pos - 1)}>
                ◀
              </button>
              <button className={`${tiny} flex-1`} disabled={playing || atEnd || phase === 'watch'} onClick={() => setPos(pos + 1)}>
                ▶ เดินทีละบรรทัด
              </button>
              <button className={tiny} onClick={() => (playing ? setFast(!fast) : play())} disabled={phase === 'watch' && !playing && !atEnd}>
                {playing ? (fast ? '🐢 ช้าลง' : '⏩ เร่ง') : '🔁 ดูซ้ำ'}
              </button>
            </div>
          )}
          <div className="rounded-xl p-3 min-h-[74px]" style={{ background: '#0b1715', border: '1px solid var(--color-surface-3)' }}>
            <p className="text-xs text-[var(--color-ink-dim)] mb-1.5">🔎 ค่าตัวแปรตอนนี้</p>
            <div className="flex flex-wrap gap-2">
              {step ? (
                Object.entries(step.vars).map(([k, v]) => (
                  <span key={k + (step.changed === k ? pos : '')} className={`rounded-lg px-2.5 py-1 font-mono text-sm ${step.changed === k ? 'pop-in' : ''}`} style={{ background: step.changed === k ? '#854d0e' : '#1e293b' }}>
                    {k} = <b>{v}</b>
                    {step.changed === k && prev?.vars[k] !== undefined && <span className="text-xs opacity-80"> (เดิม {prev.vars[k]})</span>}
                  </span>
                ))
              ) : (
                <span className="text-sm text-[var(--color-ink-dim)]">ยังไม่เริ่มทำงาน</span>
              )}
            </div>
            {step && <p className="text-sm mt-2">💬 {step.say}</p>}
          </div>
        </div>

        <div className="space-y-3 min-w-0">
          <div className="rounded-2xl p-2 font-mono text-sm" style={{ background: '#0b1715', border: '1px solid var(--color-surface-3)' }}>
            {code.map((text, i) => {
              const running = step?.line === i && phase !== 'solved'
              const isBug = i === c.bugLine && (phase === 'fix' || phase === 'solved')
              const sel = picked === i && phase === 'find'
              return (
                <button
                  key={i}
                  type="button"
                  disabled={phase !== 'find'}
                  aria-pressed={phase === 'find' ? sel : undefined}
                  onClick={() => {
                    setPicked(i)
                    setNote(null)
                  }}
                  className="w-full text-left flex items-center gap-2 rounded-lg px-2 min-h-10 transition-colors enabled:hover:bg-white/10"
                  style={{
                    background: isBug ? (phase === 'solved' ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.22)') : running ? 'rgba(251,191,36,0.2)' : undefined,
                    boxShadow: sel ? 'inset 0 0 0 2px #fbbf24' : undefined,
                  }}
                >
                  <span className="w-4 text-center text-[var(--color-gold)] shrink-0">{running ? '▶' : ''}</span>
                  <span className="w-4 text-[var(--color-ink-dim)] shrink-0">{i + 1}</span>
                  <span style={{ paddingLeft: c.lines[i].indent * 16 }}>{text}</span>
                  {isBug && <span className="ml-auto">{phase === 'solved' ? '✅' : '🐞'}</span>}
                </button>
              )
            })}
          </div>

          {note && (
            <p role="status" className="rounded-xl px-3 py-2.5 text-sm pop-in" style={{ background: note.bad ? 'rgba(239,68,68,0.15)' : 'rgba(34,197,94,0.15)', border: `1px solid ${note.bad ? '#f87171' : '#4ade80'}` }}>
              {note.bad ? '🤔 ' : '🎯 '}
              {note.text}
            </p>
          )}

          {phase === 'watch' &&
            (atEnd && !playing ? (
              <div className="space-y-3">
                <div className="rounded-xl px-3 py-2.5 text-sm" style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid #f87171' }}>
                  <p>
                    ✅ <b>ต้องได้:</b> {run.want}
                  </p>
                  <p>
                    ❌ <b>แต่ได้:</b> {run.got}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setPhase('find')
                    setPos(0)
                  }}
                  className="btn-primary w-full rounded-xl py-3 font-display font-semibold"
                >
                  🔍 เริ่มสืบหาบั๊ก
                </button>
              </div>
            ) : (
              <button onClick={play} disabled={playing} className="btn-primary w-full rounded-xl py-3 font-display font-semibold">
                {playing ? 'กำลังดูอาการ…' : '▶ ดูอาการ'}
              </button>
            ))}

          {phase === 'find' && (
            <>
              <button onClick={accuse} disabled={picked === null} className="btn-gold w-full rounded-xl py-3 font-display font-semibold">
                {picked === null ? 'แตะบรรทัดที่คิดว่าผิดก่อน' : `🐞 จับบั๊กบรรทัดที่ ${picked + 1}!`}
              </button>
              {errors.length >= 2 && <p className="text-sm rounded-xl px-3 py-2" style={{ background: 'rgba(251,191,36,0.12)' }}>💡 คำใบ้: {c.hint}</p>}
            </>
          )}

          {phase === 'fix' && (
            <div className="space-y-2">
              <p className="text-sm font-semibold">เปลี่ยนบรรทัดที่ {c.bugLine + 1} เป็น…</p>
              {c.fixes.map((f) => (
                <button
                  key={f.id}
                  disabled={playing}
                  aria-pressed={fix === f.id}
                  onClick={() => {
                    setFix(f.id)
                    setNote(null)
                    sfx.pop()
                  }}
                  className="w-full text-left rounded-xl px-3 min-h-11 font-mono text-sm"
                  style={{ background: fix === f.id ? '#155e75' : 'var(--color-surface-2)', border: `2px solid ${fix === f.id ? '#fbbf24' : 'transparent'}` }}
                >
                  {f.text}
                </button>
              ))}
              <button onClick={tryFix} disabled={!fix || playing} className="btn-primary w-full rounded-xl py-3 font-display font-semibold">
                {playing ? 'กำลังรัน…' : '▶ รันโค้ดใหม่'}
              </button>
            </div>
          )}

          {phase === 'solved' && (
            <div className="rounded-2xl p-4 space-y-2 pop-in" style={{ background: 'linear-gradient(180deg,#17352f,#10241f)', border: '2px solid var(--color-gold)' }}>
              <div className="flex items-center gap-3">
                <img src={fluent(BUG_CARDS[c.bug.id].pic)} alt="" className="w-14 h-14 grow-in shrink-0" />
                <div>
                  <p className="font-display text-lg font-bold text-[var(--color-gold)]">จับ “{c.bug.name}” ได้แล้ว!</p>
                  <p className="text-sm">
                    {'⭐'.repeat(rankOf(score).stars)} {rankOf(score).name} · {score} คะแนน
                  </p>
                </div>
              </div>
              <p className="text-sm">
                <b>นิสัย:</b> {c.bug.trait}
              </p>
              <p className="text-sm">
                <b>วิธีปราบ:</b> {c.bug.cure}
              </p>
              <p className="text-sm text-[#A7F3D0]">🌍 {c.eco}</p>
              <button onClick={() => onDone({ score, wrong: errors.length, errors })} className="btn-primary w-full rounded-xl py-3 font-display font-semibold">
                {no < total ? 'คดีต่อไป →' : 'ปิดคดีสุดท้าย →'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
