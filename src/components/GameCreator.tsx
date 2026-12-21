import { useMemo, useState, type ReactNode } from 'react'
import { CodeEditor } from './CodeEditor'
import { LabGameCanvas } from './LabGameCanvas'
import {
  COSTS, GAINS, ITEMS, SPECIALS, TASKS, TOPICS, VARIABLES, configOf, flowSteps, insertSnippet, itemsOf, planLines, snippet, specialOf, topicById,
  type CreatorAnswers, type Plan,
} from '../games/creator/creatorContent'
import { checkCode } from '../games/creator/gameCode'
import { HEROES, SCENES } from '../games/lab/labContent'
import { fluent } from '../lib/fluent'
import { sfx } from '../lib/sfx'

/** The bigger steps of Mission 7. Each one shows `a` and reports changes with `set`. */
interface StepProps {
  a: CreatorAnswers
  set: (p: Partial<CreatorAnswers>) => void
}
const card = { background: 'var(--color-surface-2)' }
const dark = 'rgba(0,0,0,0.25)'
const pickStyle = (on: boolean, color = 'var(--color-gold)') => ({ ...card, border: `2px solid ${on ? color : 'transparent'}` })
const Label = ({ children }: { children: ReactNode }) => <p className="font-semibold mb-1.5">{children}</p>

// -------------------------------------------------------------- 1. the problem
export function TopicPicker({ a, set }: StepProps) {
  const choose = (id: string) => {
    if (id === a.topic) return
    sfx.pop()
    // another topic means other things in the game, so the code starts again
    set({ topic: id, good: [], bad: [], code: '', codeBefore: '', tune: null, rounds: [] })
  }
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
      {TOPICS.map((t) => (
        <button
          key={t.id}
          aria-pressed={a.topic === t.id}
          onClick={() => choose(t.id)}
          className="rounded-2xl p-3 text-center transition-transform hover:-translate-y-0.5"
          style={{ background: `linear-gradient(180deg, ${t.color}33, var(--color-surface-2))`, border: `3px solid ${a.topic === t.id ? t.color : 'transparent'}` }}
        >
          <img src={fluent(t.pic)} alt="" className="w-16 h-16 mx-auto" />
          <span className="block mt-1.5 font-display font-semibold leading-tight">{t.name}</span>
        </button>
      ))}
    </div>
  )
}

// ----------------------------------------------------------------- 4. tasks
const NEEDED = TASKS.filter((t) => t.need)
export const tasksDone = (a: CreatorAnswers) => NEEDED.every((t) => a.decompose.includes(t.text))
export function TaskPicker({ a, set }: StepProps) {
  const chosen = NEEDED.filter((t) => a.decompose.includes(t.text))
  const [why, setWhy] = useState<string | null>(null)
  const tap = (t: (typeof TASKS)[number]) => {
    if (!t.need) {
      sfx.bad()
      return setWhy(t.why!)
    }
    sfx.pop()
    setWhy(null)
    const next = chosen.includes(t) ? chosen.filter((c) => c !== t) : NEEDED.filter((c) => c === t || chosen.includes(c))
    set({ decompose: next.map((c, k) => `${k + 1}. ${c.text}`).join(' ') })
  }
  return (
    <div className="space-y-3">
      <div className="grid sm:grid-cols-2 gap-2.5">
        {[4, 0, 2, 5, 1, 3].map((i) => {
          const on = chosen.includes(TASKS[i])
          return (
            <button key={i} aria-pressed={on} onClick={() => tap(TASKS[i])} className="rounded-xl px-4 min-h-14 text-left flex items-center gap-3" style={pickStyle(on, '#4ade80')}>
              <span className="text-xl">{on ? '✅' : '⬜'}</span>
              {TASKS[i].text}
            </button>
          )
        })}
      </div>
      <p role="status" className="text-sm font-semibold" style={{ color: why ? '#fdba74' : 'var(--color-gold)' }}>
        {why ? `💡 ${why}` : tasksDone(a) ? '🎉 ครบแล้ว! งานใหญ่กลายเป็นงานเล็ก ๆ ที่ทำได้ทีละอย่าง' : `เลือกแล้ว ${chosen.length}/${NEEDED.length}`}
      </p>
    </div>
  )
}

// ----------------------------------------------------------------- 5. rules
export function PlanStep({ a, set }: StepProps) {
  const items = itemsOf(a)
  const plan = (p: Partial<Plan>) => {
    sfx.pop()
    set({ plan: { ...a.plan, ...p }, code: '', codeBefore: '', flowchart: '' })
  }
  const box = (color: string) => ({ ...card, borderLeft: `5px solid ${color}` })
  const choice = (on: boolean, color: string) => ({ background: dark, border: `2px solid ${on ? color : 'transparent'}` })
  return (
    <div className="space-y-4">
      {a.code && <p className="text-sm text-[#fdba74]">⚠️ ถ้าเปลี่ยนกฎตรงนี้ โค้ดที่เขียนไว้จะเริ่มใหม่</p>}
      <div className="rounded-2xl p-4 space-y-2" style={box('#4ade80')}>
        <Label>กฎ 1 · เก็บของดี 1 ชิ้น ได้กี่แต้ม?</Label>
        <div className="grid grid-cols-3 gap-2">
          {GAINS.map((g) => (
            <button key={g} aria-pressed={a.plan.gain === g} onClick={() => plan({ gain: g })} className="rounded-xl min-h-12 font-display text-lg font-bold" style={choice(a.plan.gain === g, '#4ade80')}>
              +{g}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-2xl p-4 space-y-2" style={box('#f87171')}>
        <Label>กฎ 2 · โดนของไม่ดีแล้วเป็นอย่างไร?</Label>
        <div className="grid sm:grid-cols-2 gap-2">
          {COSTS.map((c) => (
            <button key={c.id} aria-pressed={a.plan.cost === c.id} onClick={() => plan({ cost: c.id })} className="rounded-xl min-h-12 px-3 text-left" style={choice(a.plan.cost === c.id, '#f87171')}>
              {c.icon} {c.text}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-2xl p-4 space-y-2" style={box('#fde047')}>
        <Label>กฎ 3 · กฎพิเศษที่ทำให้เกมของเธอไม่เหมือนใคร</Label>
        <div className="grid sm:grid-cols-2 gap-2">
          {SPECIALS.map((s) => (
            <button key={s.id} aria-pressed={a.plan.special === s.id} onClick={() => plan({ special: s.id })} className="rounded-xl p-3 text-left" style={choice(a.plan.special === s.id, '#fde047')}>
              <span className="font-display font-semibold">
                {s.icon} {s.name}
              </span>
              <span className="block text-sm text-[var(--color-ink-dim)]">{s.text(items)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ------------------------------------------------------------- 6. flowchart
const SHAPE = {
  oval: { color: '#5eead4', radius: 999, mark: '' },
  box: { color: '#a78bfa', radius: 8, mark: '' },
  io: { color: '#38bdf8', radius: 8, mark: '▱ ' },
  diamond: { color: '#fb923c', radius: 8, mark: '◇ ' },
}
export function FlowStep({ a, set }: StepProps) {
  const steps = flowSteps(a.plan)
  const [placed, setPlaced] = useState(a.flowchart ? steps.length : 0)
  const [miss, setMiss] = useState<number | null>(null)
  const done = placed === steps.length
  const tap = (i: number) => {
    if (i !== placed) {
      sfx.bad()
      return setMiss(i)
    }
    setMiss(null)
    setPlaced(placed + 1)
    if (placed + 1 < steps.length) return sfx.good()
    sfx.levelUp()
    set({ flowchart: steps.map((s) => s.text).join(' → ') })
  }
  const down = <span className="block leading-none text-[var(--color-ink-dim)] mb-1">↓</span>
  return (
    <div className={`grid gap-4 ${done ? '' : 'sm:grid-cols-2'}`}>
      <ol className="space-y-1 text-center text-sm" aria-label="ผังงานที่เรียงแล้ว">
        {steps.slice(0, placed).map((s, i) => (
          <li key={i} className="pop-in">
            {i > 0 && down}
            <span className="inline-block px-4 py-2 font-semibold" style={{ border: `2px solid ${SHAPE[s.shape].color}`, borderRadius: SHAPE[s.shape].radius, background: `${SHAPE[s.shape].color}1f` }}>
              {SHAPE[s.shape].mark}
              {s.text}
            </span>
          </li>
        ))}
        {!done && (
          <li>
            {placed > 0 && down}
            <span className="inline-block px-6 py-2 rounded-lg text-[var(--color-ink-dim)]" style={{ border: '2px dashed var(--color-surface-3)' }}>
              ขั้นที่ {placed + 1} คืออะไร?
            </span>
          </li>
        )}
      </ol>
      {done ? (
        <div className="text-center space-y-2">
          <p className="font-semibold text-[var(--color-mint)]">🎉 ผังงานครบแล้ว!</p>
          <button
            className="btn-ghost rounded-xl px-4 min-h-10 text-sm"
            onClick={() => {
              setPlaced(0)
              set({ flowchart: '' })
            }}
          >
            เรียงใหม่อีกครั้ง
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {[3, 1, 6, 0, 4, 2, 5]
            .filter((i) => i >= placed)
            .map((i) => (
              <button key={i} onClick={() => tap(i)} className="w-full rounded-xl px-4 min-h-12 text-left text-sm" style={pickStyle(miss === i, '#fb923c')}>
                {SHAPE[steps[i].shape].mark}
                {steps[i].text}
              </button>
            ))}
          <p role="status" className="text-sm text-[#fdba74] min-h-5">
            {miss !== null && '💡 ยังไม่ใช่ขั้นนี้ ลองนึกว่าตอนเล่นเกม อะไรเกิดขึ้นก่อน'}
          </p>
        </div>
      )}
    </div>
  )
}

// ----------------------------------------------------------------- 7. looks
export function DesignStep({ a, set }: StepProps) {
  const items = itemsOf(a)
  const topic = topicById(a.topic)
  const [side, setSide] = useState<'good' | 'bad'>('good')
  const codes = { good: items.good.map((i) => i.code), bad: items.bad.map((i) => i.code) }
  const swap = (code: string) => {
    sfx.pop()
    // the newest choice pushes out the oldest, so there are always three
    set({ ...codes, [side]: [...codes[side].slice(1), code], code: '', codeBefore: '' })
  }
  const preview = { ...configOf({ ...a, tune: { speed: 2, lives: 5, seconds: 45 } }), code: 'if kind == "good":\n    score = score + 10' }
  return (
    <div className="grid gap-4 md:grid-cols-2 items-start">
      <div className="max-w-sm md:max-w-none mx-auto w-full">
        <LabGameCanvas key={[a.hero, a.scene, ...codes.good, ...codes.bad].join()} cfg={preview} skin={{ hero: a.hero, scene: a.scene }} demo="good" loop label="ตัวอย่างหน้าตาเกม" />
      </div>
      <div className="space-y-4">
        <div>
          <Label>ชื่อเกม</Label>
          <input
            value={a.gameName}
            maxLength={24}
            onChange={(e) => set({ gameName: e.target.value })}
            placeholder={`เช่น ${topic.names[0]}`}
            aria-label="ชื่อเกม"
            className="w-full rounded-xl px-3 min-h-11 text-base"
            style={{ ...card, border: '2px solid var(--color-surface-3)' }}
          />
        </div>
        <div>
          <Label>ตัวละคร</Label>
          <div className="grid grid-cols-8 gap-1.5">
            {HEROES.map((h, i) => (
              <button key={h} aria-label={`ตัวละครแบบที่ ${i + 1}`} aria-pressed={a.hero === h} onClick={() => set({ hero: h })} className="rounded-lg p-1" style={pickStyle(a.hero === h)}>
                <img src={fluent(h)} alt="" className="w-full max-w-10 mx-auto" />
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label>ฉาก</Label>
          <div className="grid grid-cols-3 gap-2">
            {SCENES.map((s) => (
              <button key={s.id} aria-pressed={a.scene === s.id} onClick={() => set({ scene: s.id })} className="rounded-xl min-h-11 text-sm font-semibold" style={pickStyle(a.scene === s.id)}>
                {s.icon} {s.name}
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label>ของในเกม {a.code && <span className="text-sm font-normal text-[#fdba74]">(เปลี่ยนแล้วโค้ดจะเริ่มใหม่)</span>}</Label>
          <div className="grid grid-cols-2 gap-2">
            {(['good', 'bad'] as const).map((s) => (
              <button key={s} aria-pressed={side === s} onClick={() => setSide(s)} className="rounded-xl p-2" style={pickStyle(side === s, s === 'good' ? '#4ade80' : '#f87171')}>
                <span className="text-sm font-semibold">{s === 'good' ? '✅ ต้องเก็บ' : '⛔ ต้องหลบ'}</span>
                <span className="flex justify-center gap-1 mt-1">
                  {items[s].map((i) => (
                    <img key={i.code} src={fluent(i.pic)} alt={i.name} className="w-9 h-9" />
                  ))}
                </span>
              </button>
            ))}
          </div>
          <p className="text-sm text-[var(--color-ink-dim)] my-2">แตะของด้านล่างเพื่อเปลี่ยน{side === 'good' ? 'ของที่ต้องเก็บ' : 'ของที่ต้องหลบ'} (มีได้ 3 ชิ้น)</p>
          <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5 max-h-40 overflow-y-auto pr-1">
            {ITEMS.map((i) => (
              <button key={i.code} disabled={codes.good.includes(i.code) || codes.bad.includes(i.code)} onClick={() => swap(i.code)} title={i.name} aria-label={i.name} className="rounded-lg p-1 disabled:opacity-25" style={card}>
                <img src={fluent(i.pic)} alt="" className="w-full max-w-9 mx-auto" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ 8. code
export const codeOk = (a: CreatorAnswers) => {
  const c = checkCode(a.code, itemsOf(a))
  return !c.error && c.good && c.bad
}
export function CodeStep({ a, set }: StepProps) {
  const items = itemsOf(a)
  const check = useMemo(() => checkCode(a.code, itemsOf(a)), [a])
  const [run, setRun] = useState({ n: 0, code: a.code, byHand: false })
  const [note, setNote] = useState<string | null>(null)
  const plan = planLines(a.plan, items)
  const help = (which: 'bad' | 'special') => {
    set({ code: insertSnippet(a.code, which, snippet(which, a.plan, items)) })
    const rooms = a.plan.special === 'power' && topicById(a.topic).theme === 'power'
    setNote(which === 'bad' ? 'เสียหัวใจกี่ดวงดี? ลองเริ่มที่ 1' : rooms ? 'ติดกันกี่ชิ้นดี? เกมแตะห้องเร็วมาก ลองเริ่มที่ 10' : specialOf(a.plan.special).tip)
    sfx.pop()
  }
  const play = (byHand: boolean) => {
    setRun({ n: run.n + 1, code: a.code, byHand })
    if (check.error) sfx.bad()
    else sfx.good()
  }
  const marks: [boolean, string][] = [
    [check.good, plan[0]],
    [check.bad, plan[1]],
    [check.special, `${plan[2]} (หรือกฎพิเศษที่คิดเอง)`],
  ]
  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr] items-start">
      <div className="space-y-3 min-w-0">
        <div className="rounded-xl overflow-hidden" style={{ background: '#0B1E19', border: `2px solid ${check.error ? 'var(--color-coral)' : 'var(--color-surface-3)'}` }}>
          <div className="flex items-center justify-between gap-3 px-4 py-2 text-xs text-[var(--color-ink-dim)]" style={{ background: 'rgba(255,255,255,0.04)' }}>
            <span className="font-mono">🐍 my_game.py</span>
            <span className="text-right">ทำงานทุกครั้งที่ผู้เล่นโดนของ 1 ชิ้น</span>
          </div>
          <CodeEditor value={a.code} badLine={check.error?.line} onChange={(code) => set({ code })} />
        </div>
        {!check.error && (!check.bad || !check.special) && (
          <div className="flex flex-wrap gap-2">
            {!check.bad && (
              <button className="btn-ghost rounded-xl px-4 min-h-11 text-sm" onClick={() => help('bad')}>
                🧩 ช่วยเริ่มกฎ 2
              </button>
            )}
            {!check.special && (
              <button className="btn-ghost rounded-xl px-4 min-h-11 text-sm" onClick={() => help('special')}>
                🧩 ช่วยเริ่มกฎ 3
              </button>
            )}
          </div>
        )}
        {check.error ? (
          <p role="status" className="rounded-xl px-4 py-3 text-sm" style={{ background: 'rgba(242,118,92,0.14)', color: '#fca5a5' }}>
            <b className="font-mono">
              {check.error.kind} บรรทัดที่ {check.error.line}
            </b>
            <br />
            {check.error.message}
            {check.error.kind === 'ยังไม่ได้เติม' && note && <span className="block text-[var(--color-gold)] mt-1">💡 {note}</span>}
          </p>
        ) : (
          <ul className="rounded-xl px-4 py-3 text-sm space-y-1.5" style={card} aria-label="กฎที่โค้ดทำได้แล้ว">
            {marks.map(([ok, text], i) => (
              <li key={i} className="flex gap-2" style={{ color: ok ? '#86efac' : undefined }}>
                <span>{ok ? '✅' : '⬜'}</span>
                {text}
              </li>
            ))}
          </ul>
        )}
        <details className="rounded-xl px-4 py-3 text-sm" style={card}>
          <summary className="cursor-pointer font-semibold">📖 ตัวแปรที่ใช้ได้</summary>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            {VARIABLES.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="font-mono text-[#7dd3fc]">{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 font-semibold">ชื่อของในเกมนี้ (ใช้กับ item)</p>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {[...items.good, ...items.bad].map((i) => (
              <span key={i.code} className="inline-flex items-center gap-1 font-mono">
                <img src={fluent(i.pic)} alt={i.name} className="w-6 h-6" />"{i.code}"
              </span>
            ))}
          </p>
        </details>
      </div>
      <div className="space-y-2 max-w-md mx-auto w-full">
        <LabGameCanvas
          canFull
          key={run.n}
          cfg={{ ...configOf(a), code: run.code, speed: 2, lives: 4, seconds: 60 }}
          skin={{ hero: a.hero, scene: a.scene }}
          demo={run.byHand ? undefined : 'good'}
          loop
          label="เกมที่ทำตามโค้ดของเธอ"
        />
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-gold rounded-xl min-h-12 font-display font-semibold" onClick={() => play(false)}>
            ▶ รันโค้ด
          </button>
          <button className="btn-ghost rounded-xl min-h-12 font-display font-semibold" onClick={() => play(true)}>
            🎮 เล่นเอง
          </button>
        </div>
        <p role="status" className="text-center text-sm min-h-5 text-[var(--color-gold)]">
          {run.code !== a.code && 'แก้โค้ดแล้ว กด “รันโค้ด” เพื่อดูผลในเกม'}
        </p>
      </div>
    </div>
  )
}

// ------------------------------------------------------------ text questions
export function TextStep({ value, onChange, ideas, placeholder, label }: { value: string; onChange: (v: string) => void; ideas: string[]; placeholder: string; label: string }) {
  return (
    <div className="space-y-3">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        rows={3}
        className="w-full rounded-xl px-4 py-3 text-base outline-none"
        style={{ ...card, border: '2px solid var(--color-surface-3)' }}
      />
      <div className="space-y-2">
        <p className="text-sm text-[var(--color-ink-dim)]">💡 คิดไม่ออก แตะตัวอย่าง แล้วแก้ให้เป็นเรื่องของเรา</p>
        {ideas.map((i) => (
          <button key={i} onClick={() => onChange(i)} className="block w-full text-left text-sm rounded-xl px-4 py-2.5" style={pickStyle(value === i, 'var(--color-mint)')}>
            {i}
          </button>
        ))}
      </div>
    </div>
  )
}
