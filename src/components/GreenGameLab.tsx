import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { LabGameCanvas, TesterCanvas, type LiveVars } from './LabGameCanvas'
import { GW, GH, NO_RULES, RIGHT_RULES, TESTERS, feelingOf, type Feeling, type GameConfig, type GameEvent, type RuleId, type Rules, type ThemeId } from '../games/lab/labEngine'
import { FEEL, HEROES, MIN_TESTS, NOTICES, SCENES, START_TUNE, THEMES, TIMES, rulePoints, ruleSlots, themeOf, tuneHint, tunePoints, withRules, type MyGame, type SceneId } from '../games/lab/labContent'
import { burstConfetti } from '../lib/confetti'
import { fluent } from '../lib/fluent'
import { sfx } from '../lib/sfx'

export interface LabResult {
  score: number
  correct: number
  errors: string[]
  happy: number
  tests: number
  game: MyGame
}
type Step = 'theme' | 'proto' | 'rules' | 'tune' | 'style'
const STEPS: { key: Step; label: string }[] = [
  { key: 'proto', label: '🥱 ลองเกมดิบ' },
  { key: 'rules', label: '🧩 ใส่กฎ' },
  { key: 'tune', label: '🎚️ ปรับให้สนุก' },
  { key: 'style', label: '🏆 เปิดตัว' },
]
const LAB_SKIN = { hero: 'robot', scene: 'day' as SceneId }
const CTA = 'w-full rounded-xl py-3 font-display font-semibold'
const card = { background: 'var(--color-surface-2)' }

function Guide({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-xl px-4 py-2.5 text-sm text-[var(--color-gold)] font-semibold" style={card}>
      👉 {children}
    </p>
  )
}

// ------------------------------------------------------------- 1. unfinished game
function Proto({ theme, onDone }: { theme: ThemeId; onDone: () => void }) {
  const t = themeOf(theme)
  const [phase, setPhase] = useState<'ready' | 'play' | 'ask'>('ready')
  const [round, setRound] = useState(0)
  const [ticked, setTicked] = useState<number[]>([])
  const [checked, setChecked] = useState(false)
  const real = NOTICES.filter((n) => n.real).length
  const found = ticked.filter((i) => NOTICES[i].real).length
  const cfg: GameConfig = { theme, rules: NO_RULES, speed: 2, lives: 3, seconds: 14 }
  return (
    <div className="space-y-3">
      <Guide>{phase === 'ask' ? 'เกมนี้ยังขาดอะไร? ติ๊กทุกข้อที่เห็น' : 'เล่นเกมที่ยังสร้างไม่เสร็จ 14 วินาที แล้วสังเกตว่ามันขาดอะไร'}</Guide>
      <div className="grid gap-3 md:grid-cols-2 items-start">
        {phase === 'ready' ? (
          <div className="rounded-2xl flex flex-col items-center justify-center gap-3 p-4 text-center" style={{ ...card, aspectRatio: `${GW}/${GH}`, border: `2px solid ${t.accent}66` }}>
            <img src={fluent(t.icon)} alt="" className="w-20 h-20 float-y" />
            <p className="font-display text-xl font-bold">{t.name}</p>
            <button
              className="btn-primary rounded-xl px-8 py-3 font-display font-semibold"
              onClick={() => {
                setPhase('play')
                sfx.pop()
              }}
            >
              ▶ ลองเล่น
            </button>
          </div>
        ) : (
          <LabGameCanvas canFull key={round} cfg={cfg} skin={LAB_SKIN} label={`เกม${t.name}ที่ยังสร้างไม่เสร็จ`} onOver={() => setPhase('ask')} />
        )}
        {phase !== 'ask' ? (
          <div className="rounded-2xl p-4 space-y-3 text-sm" style={card}>
            <p>
              🎮 <b>วิธีเล่น:</b> {t.how}
            </p>
            <div className="flex items-center gap-2 flex-wrap">
              <b className="text-[#4ade80] w-full">
                ✅ {theme === 'power' ? 'ปิด' : 'เก็บ'}
                {t.goodName} (วงทึบสีเขียว)
              </b>
              {[...new Set(t.good)].map((p) => (
                <img key={p} src={fluent(p)} alt="" className="w-10 h-10" />
              ))}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <b className="text-[#f87171] w-full">
                🚫 {theme === 'power' ? 'อย่าปิด' : 'หลบ'}
                {t.badName} (วงประสีแดง)
              </b>
              {t.bad.map((p) => (
                <img key={p} src={fluent(p)} alt="" className="w-10 h-10" />
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl p-4 space-y-2 pop-in" style={card}>
            {NOTICES.map((n, i) => {
              const on = ticked.includes(i)
              return (
                <button
                  key={i}
                  aria-pressed={on}
                  disabled={checked}
                  onClick={() => setTicked(on ? ticked.filter((x) => x !== i) : [...ticked, i])}
                  className="w-full text-left rounded-xl px-3 min-h-11 text-sm flex items-center gap-2"
                  style={{ background: checked && n.real ? 'rgba(34,197,94,0.22)' : on ? '#155e75' : 'var(--color-surface-3)' }}
                >
                  <span>{on ? '☑️' : '⬜'}</span>
                  <span className="flex-1">{n.text}</span>
                  {checked && <span>{n.real ? '✅ ใช่' : 'ไม่ใช่'}</span>}
                </button>
              )
            })}
            {checked ? (
              <div className="space-y-2">
                <p role="status" className="text-sm">
                  {found === real ? 'สังเกตเก่งมาก! ' : `มีที่ขาดอยู่ ${real} ข้อ ดูข้อที่มี ✅ นะ `}
                  เกมมีของครบแล้ว แต่ยังไม่มี <b className="text-[var(--color-gold)]">กฎ</b> เลยสักข้อ มาเขียนกฎกัน!
                </p>
                <button className={`btn-primary ${CTA}`} onClick={onDone}>
                  🧩 ไปใส่กฎให้เกม →
                </button>
              </div>
            ) : (
              <>
                <button
                  className={`btn-gold ${CTA}`}
                  disabled={!ticked.length}
                  onClick={() => {
                    setChecked(true)
                    sfx.good()
                  }}
                >
                  ตรวจสิ่งที่สังเกต
                </button>
                <button
                  className={`btn-ghost ${CTA} text-sm`}
                  onClick={() => {
                    setRound(round + 1)
                    setPhase('play')
                  }}
                >
                  🔁 เล่นดูอีกรอบ
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------- 2. rules
type Wrong = Record<RuleId, string[]>
function RulesStep({ theme, onDone }: { theme: ThemeId; onDone: (w: Wrong) => void }) {
  const t = themeOf(theme)
  const slots = useMemo(() => ruleSlots(t), [t])
  const [at, setAt] = useState(0)
  const [pick, setPick] = useState<string | null>(null)
  const [wrong, setWrong] = useState<Wrong>({ good: [], bad: [], combo: [], level: [] })
  const [note, setNote] = useState<string | null>(null)
  const [solved, setSolved] = useState(false)
  const [log, setLog] = useState<{ id: number; text: string }[]>([])
  const ids = useRef(0)
  const topRef = useRef<HTMLDivElement>(null)
  const slot = slots[at]
  const rules: Rules = withRules({ ...Object.fromEntries(slots.slice(0, at).map((s) => [s.id, RIGHT_RULES[s.id]])), [slot.id]: pick })
  const cfg: GameConfig = { theme, rules, speed: 2, lives: 3, seconds: 60 }

  const seen = (e: GameEvent, v: LiveVars) => {
    let text: string | null = null
    if (slot.id === 'good' && e.kind === 'good') text = e.did ?? 'score ไม่เปลี่ยน'
    if (slot.id === 'bad' && e.kind === 'bad') text = e.did ?? 'life ไม่เปลี่ยน'
    if (slot.id === 'combo') {
      // the counter restarts as it reaches 5, so show the 5 that set it off
      if (e.kind === 'good') text = `combo = ${v.combo || 5}`
      if (e.kind === 'bad') text = 'พลาด! combo = 0'
      if (e.kind === 'power') text = '⚡ power → ON'
    }
    if (slot.id === 'level') {
      if (e.kind === 'good') text = `score = ${v.score}`
      if (e.kind === 'level') text = `🏃 ${e.did}`
    }
    if (text) {
      const line = { id: ++ids.current, text }
      setLog((l) => [line, ...l].slice(0, 4))
    }
  }
  const choose = (id: string) => {
    setPick(id)
    setNote(null)
    setLog([])
    sfx.pop()
  }
  const confirm = () => {
    const o = slot.options.find((x) => x.id === pick)!
    if (o.id === slot.correct) {
      setSolved(true)
      setNote(null)
      sfx.levelUp()
      burstConfetti(30)
    } else {
      setWrong({ ...wrong, [slot.id]: [...wrong[slot.id], o.id] })
      setNote(o.why!)
      sfx.bad()
    }
  }
  const next = () => {
    if (at + 1 === slots.length) return onDone(wrong)
    setAt(at + 1)
    setPick(null)
    setSolved(false)
    setLog([])
    topRef.current?.scrollIntoView({ block: 'start' })
  }

  return (
    <div className="space-y-3 scroll-mt-3" ref={topRef}>
      <div className="rounded-xl px-4 py-2.5 text-sm space-y-1" style={card}>
        <p className="text-xs text-[var(--color-ink-dim)]">
          กฎข้อที่ {at + 1}/{slots.length} · {slot.title}
        </p>
        <p className="text-base">
          🎯 <b>อยากได้แบบนี้:</b> {slot.want}
        </p>
        <p className="text-[var(--color-gold)] font-semibold">👉 แตะกฎเพื่อลองใส่ในเกม ดูว่าเกิดอะไรขึ้น แล้วกด “ใช้กฎนี้”</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2 items-start">
        <div className="space-y-2 min-w-0">
          <LabGameCanvas
            key={`${slot.id}-${pick}`}
            cfg={cfg}
            skin={LAB_SKIN}
            demo={slot.demo.go}
            start={{ score: slot.demo.score ?? 0, combo: slot.demo.combo ?? 0 }}
            onEvent={seen}
            loop
            label={`ตัวอย่างเกมเมื่อใส่${slot.title}`}
          />
          <div className="rounded-xl px-3 py-2 min-h-11 flex flex-wrap items-center gap-1.5" style={{ background: '#0b1715', border: '1px solid var(--color-surface-3)' }}>
            <span className="text-xs text-[var(--color-ink-dim)]">🔎 ตัวแปร</span>
            {log.length ? (
              log.map((l, i) => (
                <span key={l.id} className={`rounded-lg px-2 py-0.5 font-mono text-xs ${i ? 'opacity-50' : 'pop-in'}`} style={{ background: i ? '#1e293b' : '#854d0e' }}>
                  {l.text}
                </span>
              ))
            ) : (
              <span className="text-xs text-[var(--color-ink-dim)]">{pick ? 'รอดูผลของกฎ…' : 'ยังไม่ได้ใส่กฎข้อนี้'}</span>
            )}
          </div>
        </div>
        <div className="space-y-2 min-w-0">
          {slot.options.map((o) => {
            const out = wrong[slot.id].includes(o.id)
            const on = pick === o.id
            return (
              <button
                key={o.id}
                aria-pressed={on}
                disabled={solved}
                onClick={() => choose(o.id)}
                className="w-full text-left rounded-xl px-3 py-2 transition-colors"
                style={{ background: on ? (solved ? '#14532d' : '#155e75') : 'var(--color-surface-2)', border: `2px solid ${on ? (solved ? '#4ade80' : '#fbbf24') : 'transparent'}`, opacity: out && !on ? 0.5 : 1 }}
              >
                <span className="block text-sm">
                  <b className="text-[#c4b5fd]">ถ้า</b> {/[<>]/.test(o.when) ? <code className="font-mono">{o.when}</code> : o.when}
                </span>
                <span className="block text-sm">
                  <b className="text-[#5eead4]">ให้</b> <code className="font-mono">{o.then}</code>
                  {out && <span className="text-xs"> · ลองแล้ว ❌</span>}
                </span>
              </button>
            )
          })}
          {note && (
            <p role="status" className="rounded-xl px-3 py-2.5 text-sm pop-in" style={{ background: 'rgba(239,68,68,0.15)', border: '1px solid #f87171' }}>
              😅 {note}
            </p>
          )}
          {solved ? (
            <div className="rounded-2xl p-4 space-y-2 pop-in" style={{ background: 'linear-gradient(180deg,#17352f,#10241f)', border: '2px solid var(--color-gold)' }}>
              <p role="status" className="font-display text-lg font-bold text-[var(--color-gold)]">
                ✨ ใส่กฎสำเร็จ! +{rulePoints(wrong[slot.id].length)} คะแนน
              </p>
              <p className="text-sm">💡 {slot.learn}</p>
              <button className={`btn-primary ${CTA}`} onClick={next}>
                {at + 1 < slots.length ? 'กฎข้อต่อไป →' : '🎚️ ไปปรับเกมให้สนุก →'}
              </button>
            </div>
          ) : (
            <button className={`btn-gold ${CTA}`} disabled={!pick || wrong[slot.id].includes(pick)} onClick={confirm}>
              {!pick ? 'แตะกฎที่อยากลองก่อน' : wrong[slot.id].includes(pick) ? 'ลองแตะกฎข้ออื่นดูนะ' : '✔ ใช้กฎนี้'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// -------------------------------------------------------------- 3. tune and test
interface Tune {
  speed: number
  lives: number
  seconds: number
}
const SAYS: Record<Feeling, string> = { easy: 'ไม่พลาดเลย หาวแล้ว', fun: 'ลุ้นมาก ขออีกตา!', hard: 'หัวใจหมดเร็วจัง' }

function Dial({ label, value, min, max, show, onSet }: { label: string; value: number; min: number; max: number; show: string; onSet: (v: number) => void }) {
  const b = 'btn-ghost rounded-xl w-11 h-11 text-xl font-bold disabled:opacity-30 shrink-0'
  return (
    <div className="rounded-xl p-2 flex items-center gap-2" style={card}>
      <button className={b} aria-label={`ลด${label}`} disabled={value <= min} onClick={() => onSet(value - 1)}>
        −
      </button>
      <div className="flex-1 text-center min-w-0">
        <p className="text-xs text-[var(--color-ink-dim)]">{label}</p>
        <p className="font-display font-bold text-sm whitespace-nowrap" aria-live="polite">
          {show}
        </p>
      </div>
      <button className={b} aria-label={`เพิ่ม${label}`} disabled={value >= max} onClick={() => onSet(value + 1)}>
        +
      </button>
    </div>
  )
}

interface TuneProps {
  theme: ThemeId
  onDone: (tune: Tune, happy: number, tests: number) => void
  /** Mission 7 tests the student's own game: their code and things, their looks, no points on the buttons */
  own?: { cfg: Pick<GameConfig, 'code' | 'items'>; skin: { hero: string; scene: SceneId }; start: Tune; nextLabel: string; onRound: (r: { tune: Tune; feel: Feeling[] }) => void }
}
export function TuneStep({ theme, onDone, own }: TuneProps) {
  const skin = own?.skin ?? LAB_SKIN
  const [tune, setTune] = useState<Tune>(own?.start ?? START_TUNE)
  const [tests, setTests] = useState(0)
  const [feel, setFeel] = useState<(Feeling | null)[]>([null, null, null])
  const [state, setState] = useState<'edit' | 'running' | 'result'>('edit')
  const [history, setHistory] = useState<{ tune: Tune; feel: Feeling[] }[]>([])
  const [trying, setTrying] = useState(false)
  const finished = useRef<Feeling[]>([])
  const cfg: GameConfig = { theme, rules: RIGHT_RULES, ...tune, ...own?.cfg }
  const happy = feel.filter((f) => f === 'fun').length
  const busy = state === 'running'

  const change = (p: Partial<Tune>) => {
    setTune({ ...tune, ...p })
    setState('edit')
    setFeel([null, null, null])
    setTrying(false)
    sfx.pop()
  }
  const test = () => {
    finished.current = []
    setFeel([null, null, null])
    setTests(tests + 1)
    setTrying(false)
    setState('running')
  }
  const report = (i: number, f: Feeling) => {
    finished.current[i] = f
    const all = [0, 1, 2].map((k) => finished.current[k] ?? null)
    setFeel(all)
    if (all.some((x) => x === null)) return
    setState('result')
    setHistory((h) => [...h, { tune, feel: all as Feeling[] }])
    own?.onRound({ tune, feel: all as Feeling[] })
    if (all.every((x) => x === 'fun')) {
      sfx.levelUp()
      burstConfetti(80)
    } else sfx.good()
  }

  return (
    <div className="space-y-3">
      <Guide>ปรับ 3 อย่างนี้ แล้วให้ผู้ทดสอบ 3 คนลองเล่น ทำให้ทุกคนบอกว่า “สนุก!”</Guide>
      <fieldset disabled={busy} className="grid gap-2 sm:grid-cols-3">
        <Dial label="ความเร็ว" value={tune.speed} min={1} max={5} show={'🟩'.repeat(tune.speed) + '⬜'.repeat(5 - tune.speed)} onSet={(speed) => change({ speed })} />
        <Dial label="หัวใจ" value={tune.lives} min={1} max={5} show={'❤️'.repeat(tune.lives)} onSet={(lives) => change({ lives })} />
        <Dial label="เวลา" value={TIMES.indexOf(tune.seconds)} min={0} max={TIMES.length - 1} show={`⏱ ${tune.seconds} วินาที`} onSet={(i) => change({ seconds: TIMES[i] })} />
      </fieldset>

      {trying ? (
        <div className="max-w-md mx-auto space-y-2">
          <LabGameCanvas canFull cfg={cfg} skin={skin} label="ลองเล่นเกมด้วยตัวเอง" onOver={() => setTrying(false)} />
          <button className={`btn-ghost ${CTA} text-sm`} onClick={() => setTrying(false)}>
            หยุดเล่น
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2 max-w-3xl mx-auto">
          {TESTERS.map((t, i) => {
            const f = feel[i]
            return (
              <div key={t.id} className="rounded-2xl p-2 space-y-1.5 min-w-0" style={{ ...card, border: `2px solid ${f ? FEEL[f].color : 'transparent'}` }}>
                <div className="flex flex-col sm:flex-row items-center gap-x-2 text-center sm:text-left">
                  <img src={fluent(t.pic)} alt="" className="w-9 h-9 shrink-0" />
                  <p className="text-xs sm:text-sm font-semibold leading-tight">
                    {t.name}
                    <span className="block text-[11px] font-normal text-[var(--color-ink-dim)]">{t.who}</span>
                  </p>
                </div>
                {busy ? (
                  <TesterCanvas key={tests} cfg={cfg} skin={skin} tester={t} onDone={(r) => report(i, feelingOf(r.sim))} />
                ) : (
                  <div className="rounded-xl flex items-center justify-center text-[11px] sm:text-sm text-center text-[var(--color-ink-dim)]" style={{ aspectRatio: `${GW}/${GH}`, background: f ? `${FEEL[f].color}22` : '#0b1715' }}>
                    {f ? <img src={fluent(FEEL[f].pic)} alt="" className="w-1/2 grow-in" /> : 'รอเล่นเกมของเธอ'}
                  </div>
                )}
                <div className="min-h-[46px] text-center text-[11px] sm:text-xs leading-tight">
                  {f ? (
                    <>
                      <b className="text-sm" style={{ color: FEEL[f].color }}>
                        {FEEL[f].label}
                      </b>
                      <br />
                      {SAYS[f]}
                    </>
                  ) : (
                    <span className="text-[var(--color-ink-dim)]">{busy ? 'กำลังเล่น…' : '—'}</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {state === 'result' && (
        <p role="status" className="rounded-xl px-4 py-2.5 text-sm pop-in" style={{ background: happy === 3 ? 'rgba(34,197,94,0.2)' : 'rgba(251,191,36,0.14)', border: `1px solid ${happy === 3 ? '#4ade80' : '#fbbf24'}` }}>
          {happy === 3 ? '🎉' : '💡'} <b>สนุก {happy}/3 คน</b> · {tuneHint(feel as Feeling[])}
          {own && feel.includes('easy') && ' ถ้าเกราะหรือหัวใจเพิ่มบ่อยไป กลับไปเพิ่มตัวเลข combo ในโค้ดก็ได้'}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {state === 'result' && happy === 3 ? (
          <button className="btn-primary flex-1 min-w-52 rounded-xl py-3 font-display font-semibold" onClick={() => onDone(tune, happy, tests)}>
            {own ? own.nextLabel : `🏆 ไปแต่งหน้าตาเกม → (+${tunePoints(happy, tests)} คะแนน)`}
          </button>
        ) : (
          <button className="btn-gold flex-1 min-w-52 rounded-xl py-3 font-display font-semibold" disabled={state !== 'edit'} onClick={test}>
            {busy ? 'กำลังทดสอบ…' : state === 'result' ? 'ปรับค่าด้านบนก่อน แล้วทดสอบใหม่' : '🧪 ให้ 3 คนทดสอบ'}
          </button>
        )}
        <button className="btn-ghost rounded-xl px-4 min-h-11 text-sm font-semibold" disabled={busy || trying} onClick={() => setTrying(true)}>
          🎮 ลองเล่นเอง
        </button>
      </div>
      {state === 'result' && happy < 3 && tests >= MIN_TESTS && (
        <button className={`btn-ghost ${CTA} text-sm`} onClick={() => onDone(tune, happy, tests)}>
          ใช้แบบนี้ไปก่อน {!own && `(+${tunePoints(happy, tests)} คะแนน · ถ้าสนุกครบ 3 คนได้ +${tunePoints(3, tests + 1)})`}
        </button>
      )}
      {history.length > 0 && (
        <div className="rounded-xl px-4 py-2.5 text-xs space-y-1" style={card}>
          <p className="font-semibold">📋 บันทึกการทดสอบ</p>
          {history.slice(-5).map((h, i) => (
            <p key={i} className="flex flex-wrap gap-x-3">
              <span>ครั้งที่ {Math.max(0, history.length - 5) + i + 1}</span>
              <span className="text-[var(--color-ink-dim)]">
                เร็ว {h.tune.speed} · หัวใจ {h.tune.lives} · {h.tune.seconds} วิ
              </span>
              <span>{h.feel.map((f, k) => `${TESTERS[k].name} ${FEEL[f].label}`).join(' · ')}</span>
            </p>
          ))}
        </div>
      )}
    </div>
  )
}

// ------------------------------------------------------------------- 4. style
export function StyleStep({ game, onDone, button }: { game: MyGame; onDone: (g: MyGame) => void; button: string }) {
  const t = themeOf(game.cfg.theme)
  const [name, setName] = useState(game.name)
  const [hero, setHero] = useState(game.hero)
  const [scene, setScene] = useState<SceneId>(game.scene)
  const clean = name.trim()
  return (
    <div className="space-y-3">
      <Guide>ตั้งชื่อ เลือกตัวละคร และฉากของเกมเธอ</Guide>
      <div className="grid gap-3 md:grid-cols-2 items-start">
        <LabGameCanvas key={hero + scene} cfg={{ ...game.cfg, speed: 2, lives: 5 }} skin={{ hero, scene }} demo="good" loop label="ตัวอย่างหน้าตาเกม" />
        <div className="space-y-3">
          <label className="block text-sm font-semibold">
            ชื่อเกม
            <input
              value={name}
              maxLength={24}
              onChange={(e) => setName(e.target.value)}
              placeholder={`เช่น ${t.name}ตะลุยเมือง`}
              className="mt-1 w-full rounded-xl px-3 min-h-11 text-base"
              style={{ ...card, border: '2px solid var(--color-surface-3)' }}
            />
          </label>
          <div>
            <p className="text-sm font-semibold mb-1">ตัวละคร</p>
            <div className="grid grid-cols-4 gap-2">
              {HEROES.map((h, i) => (
                <button
                  key={h}
                  aria-label={`ตัวละครแบบที่ ${i + 1}`}
                  aria-pressed={hero === h}
                  onClick={() => {
                    setHero(h)
                    sfx.pop()
                  }}
                  className="rounded-xl p-1.5"
                  style={{ ...card, border: `2px solid ${hero === h ? '#fbbf24' : 'transparent'}` }}
                >
                  <img src={fluent(h)} alt="" className="w-12 h-12 mx-auto" />
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold mb-1">ฉาก</p>
            <div className="grid grid-cols-3 gap-2">
              {SCENES.map((s) => (
                <button
                  key={s.id}
                  aria-pressed={scene === s.id}
                  onClick={() => {
                    setScene(s.id)
                    sfx.pop()
                  }}
                  className="rounded-xl min-h-11 text-sm font-semibold"
                  style={{ ...card, border: `2px solid ${scene === s.id ? '#fbbf24' : 'transparent'}` }}
                >
                  {s.icon} {s.name}
                </button>
              ))}
            </div>
          </div>
          <button className={`btn-primary ${CTA}`} disabled={!clean} onClick={() => onDone({ ...game, name: clean, hero, scene })}>
            {clean ? button : 'ตั้งชื่อเกมก่อนนะ'}
          </button>
        </div>
      </div>
    </div>
  )
}

// --------------------------------------------------------------- the whole lab
export function GreenGameLab({ onDone }: { onDone: (r: LabResult) => void }) {
  const [step, setStep] = useState<Step>('theme')
  const [theme, setTheme] = useState<ThemeId>('water')
  const [wrong, setWrong] = useState<Wrong | null>(null)
  const [tuned, setTuned] = useState<{ tune: Tune; happy: number; tests: number } | null>(null)
  const topRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (step !== 'theme') topRef.current?.scrollIntoView({ block: 'start' })
  }, [step])

  const finish = (game: MyGame) => {
    const slots = ruleSlots(themeOf(theme))
    const errors: string[] = []
    let score = tunePoints(tuned!.happy, tuned!.tests)
    for (const s of slots) {
      score += rulePoints(wrong![s.id].length)
      for (const id of wrong![s.id]) {
        const o = s.options.find((x) => x.id === id)!
        errors.push(`${s.title}: เลือก "ถ้า ${o.when} ให้ ${o.then}"`)
      }
    }
    onDone({ score, correct: slots.length, errors, happy: tuned!.happy, tests: tuned!.tests, game })
  }

  return (
    <div ref={topRef} className="space-y-3 pop-in scroll-mt-3">
      {step === 'theme' ? (
        <>
          <p className="font-display text-xl font-bold text-center">อยากสร้างเกมเรื่องอะไร?</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {THEMES.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setTheme(t.id)
                  setStep('proto')
                  sfx.good()
                }}
                className="rounded-2xl p-4 flex sm:flex-col items-center gap-3 text-left sm:text-center transition-transform hover:-translate-y-1"
                style={{ background: `linear-gradient(180deg, ${t.accent}33, var(--color-surface-2))`, border: `2px solid ${t.accent}` }}
              >
                <img src={fluent(t.icon)} alt="" className="w-20 h-20 sm:w-28 sm:h-28 float-y shrink-0" />
                <span>
                  <span className="block font-display text-lg font-bold">{t.name}</span>
                  <span className="block text-sm text-[var(--color-ink-dim)]">{t.desc}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <ol className="grid grid-cols-4 gap-1.5 text-center text-[11px] sm:text-sm font-semibold">
          {STEPS.map((p, i) => {
            const now = STEPS.findIndex((x) => x.key === step)
            return (
              <li key={p.key} aria-current={i === now ? 'step' : undefined} className="rounded-lg py-1.5" style={{ background: i === now ? 'var(--color-gold)' : i < now ? 'rgba(94,234,212,0.25)' : 'var(--color-surface-2)', color: i === now ? '#1f2937' : undefined }}>
                {p.label}
              </li>
            )
          })}
        </ol>
      )}
      {step === 'proto' && <Proto theme={theme} onDone={() => setStep('rules')} />}
      {step === 'rules' && (
        <RulesStep
          theme={theme}
          onDone={(w) => {
            setWrong(w)
            setStep('tune')
          }}
        />
      )}
      {step === 'tune' && (
        <TuneStep
          theme={theme}
          onDone={(tune, happy, tests) => {
            setTuned({ tune, happy, tests })
            setStep('style')
          }}
        />
      )}
      {step === 'style' && tuned && (
        <StyleStep game={{ name: '', hero: 'robot', scene: 'day', best: 0, cfg: { theme, rules: RIGHT_RULES, ...tuned.tune } }} onDone={finish} button="🚀 เปิดตัวเกมของฉัน!" />
      )}
    </div>
  )
}

// ---------------------------------------------------------- play my own game
export function MyGamePlay({ game, onBest, onExit, exitLabel, first = false, how, message, by, onPlayed }: { game: MyGame; onBest: (score: number) => void; onExit?: () => void; exitLabel?: string; first?: boolean; how?: string; message?: string; by?: string; onPlayed?: () => void }) {
  const t = themeOf(game.cfg.theme)
  const [round, setRound] = useState(0)
  const [last, setLast] = useState<{ score: number; record: boolean } | null>(null)
  const topRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    topRef.current?.scrollIntoView({ block: 'start' })
    if (first) {
      burstConfetti(90)
      sfx.levelUp()
    }
  }, [first])
  const playing = round > 0 && !last
  // the page only becomes tall enough to scroll once the game is on it
  useEffect(() => {
    if (playing) topRef.current?.scrollIntoView({ block: 'start' })
  }, [playing])
  return (
    <div ref={topRef} className="space-y-3 pop-in scroll-mt-3 max-w-xl mx-auto">
      <div className="text-center">
        <p className="text-xs font-semibold text-[var(--color-gold)]">
          {first ? '🎉 เปิดตัวเกมใหม่' : `🎮 ${by ?? 'เกมของฉัน'}`} · {by ? 'สถิติที่ต้องทำลาย' : 'สถิติ'} {game.best} แต้ม
        </p>
        <p className="font-display text-2xl font-bold break-words">{game.name}</p>
      </div>
      {playing ? (
        <LabGameCanvas
          canFull
          shoot
          key={round}
          cfg={game.cfg}
          skin={game}
          label={`เล่นเกม ${game.name}`}
          onOver={(s) => {
            const record = s.score > game.best
            setLast({ score: s.score, record })
            onPlayed?.()
            if (record) {
              onBest(s.score)
              burstConfetti(60)
              sfx.levelUp()
            }
          }}
        />
      ) : (
        <div className="rounded-2xl flex flex-col items-center justify-center gap-3 p-4 text-center" style={{ background: `linear-gradient(180deg, ${t.accent}44, var(--color-surface-2))`, border: `2px solid ${t.accent}`, minHeight: 320 }}>
          <img src={fluent(game.hero)} alt="" className="w-24 h-24 sm:w-32 sm:h-32 float-y" />
          {last ? (
            <p role="status" className="font-display text-2xl font-bold">
              {last.record ? '🏆 สถิติใหม่! ' : ''}
              {last.score} แต้ม
            </p>
          ) : (
            <>
              <p className="text-sm">{how ?? t.how}</p>
              {game.cfg.theme !== 'power' && <p className="text-sm font-semibold text-[var(--color-gold)]">💥 ใหม่! แตะค้างหรือกด Space ยิงของไม่ดีทิ้งได้</p>}
            </>
          )}
          <button
            className="btn-gold rounded-xl px-8 py-3 font-display text-lg font-semibold"
            onClick={() => {
              setLast(null)
              setRound(round + 1)
            }}
          >
            {last ? '🔁 เล่นอีกครั้ง' : '▶ เล่นเลย'}
          </button>
          <p className="text-xs text-[#A7F3D0]">🌍 {message ?? t.eco}</p>
        </div>
      )}
      {onExit && (
        <button className={`${last ? 'btn-primary' : 'btn-ghost'} ${CTA}`} onClick={onExit}>
          {exitLabel}
        </button>
      )}
    </div>
  )
}
