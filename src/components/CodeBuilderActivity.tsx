import { useEffect, useRef, useState } from 'react'
import { checkProgram, nextIndent, toSource, type BlockDef, type BlockKind, type CheckResult, type CodeChallenge, type PlacedBlock } from '../data/mission6Content'
import { AnswerFeedbackModal } from './AnswerFeedbackModal'
import { CodeEditor } from './CodeEditor'
import { sfx } from '../lib/sfx'
import { fluent } from '../lib/fluent'

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const KIND_COLOR: Record<BlockKind, string> = {
  var: '#38BDF8',
  loop: '#A78BFA',
  if: '#FB923C',
  add: '#4ADE80',
  print: '#F4B942',
}
const MAX_INDENT = 4

type Mode = 'blocks' | 'type'

export function CodeBuilderActivity({
  challenge,
  step,
  solvedText,
  nextLabel,
  onSolved,
}: {
  challenge: CodeChallenge
  /** such as โจทย์ที่ 1 / 2 */
  step: string
  /** short knowledge note in the popup after a right program */
  solvedText: string
  nextLabel: string
  onSolved: (passed: boolean, attempts: number) => void
}) {
  const [mode, setMode] = useState<Mode>('blocks')
  const [pool, setPool] = useState<BlockDef[]>(() => shuffle(challenge.pool))
  const [built, setBuilt] = useState<PlacedBlock[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const [attempts, setAttempts] = useState(0)
  const [result, setResult] = useState<CheckResult | null>(null)
  const [celebrate, setCelebrate] = useState(false)
  const [dragOver, setDragOver] = useState<number | null>(null)
  const dragId = useRef<string | null>(null)
  const consoleRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (result && !result.passed) consoleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [result])

  const change = (next: PlacedBlock[]) => {
    setResult(null)
    setBuilt(next)
  }
  const addAt = (b: BlockDef, index: number) => {
    setPool((p) => p.filter((x) => x.id !== b.id))
    change([...built.slice(0, index), { ...b, indent: nextIndent(built[index - 1]) }, ...built.slice(index)])
    setSelected(b.id)
  }
  const at = built.findIndex((b) => b.id === selected)
  const shift = (by: -1 | 1) => change(built.map((b, i) => (i === at ? { ...b, indent: Math.min(MAX_INDENT, Math.max(0, b.indent + by)) } : b)))
  const moveTo = (from: number, to: number) => {
    const next = [...built]
    const [b] = next.splice(from, 1)
    next.splice(to, 0, b)
    change(next)
  }
  const remove = () => {
    const b = built[at]
    change(built.filter((x) => x.id !== b.id))
    setPool((p) => [...p, challenge.pool.find((x) => x.id === b.id)!])
    setSelected(null)
  }
  const dropAt = (index: number) => (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(null)
    const id = dragId.current
    dragId.current = null
    const fromPool = pool.find((b) => b.id === id)
    if (fromPool) return addAt(fromPool, index)
    const from = built.findIndex((b) => b.id === id)
    if (from >= 0) moveTo(from, from < index ? index - 1 : index)
  }
  const over = (index: number) => (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(index)
  }

  const source = mode === 'blocks' ? toSource(built) : typed
  const run = () => {
    setAttempts(attempts + 1)
    const r = checkProgram(source, challenge)
    setResult(r)
    if (r.passed) setCelebrate(true)
    else sfx.bad()
  }
  const switchMode = (m: Mode) => {
    if (m === mode) return
    // carry the blocks over, so nobody starts from an empty page
    if (m === 'type' && !typed.trim()) setTyped(toSource(built))
    setResult(null)
    setMode(m)
  }

  const badLine = result?.error?.line
  const data = `[${challenge.dataset.map((d) => `"${d}"`).join(', ')}]`
  const tool = 'min-h-10 rounded-lg px-3 text-sm border border-[var(--color-surface-3)] text-[var(--color-ink)] disabled:opacity-35'

  return (
    <div className="space-y-4">
      <TaskCard challenge={challenge} step={step} />

      <div className="flex gap-2" role="group" aria-label="วิธีเขียนโค้ด">
        {(['blocks', 'type'] as const).map((m) => (
          <button
            key={m}
            onClick={() => switchMode(m)}
            aria-pressed={mode === m}
            className="flex-1 rounded-xl py-2.5 text-sm font-display font-medium border"
            style={
              mode === m
                ? { borderColor: 'var(--color-mint)', background: 'rgba(94,234,212,0.14)', color: 'var(--color-mint)' }
                : { borderColor: 'var(--color-surface-3)', color: 'var(--color-ink-dim)' }
            }
          >
            {m === 'blocks' ? '🧩 ต่อบล็อก' : '⌨️ พิมพ์เอง'}
          </button>
        ))}
      </div>

      <div className="rounded-xl overflow-hidden" style={{ background: '#0B1E19', border: '1px solid var(--color-surface-3)' }}>
        <div className="flex items-center justify-between px-4 py-2 text-xs text-[var(--color-ink-dim)]" style={{ background: 'rgba(255,255,255,0.04)' }}>
          <span className="font-mono">🐍 green_city.py</span>
          <span>ภาษา Python</span>
        </div>
        <div className="px-4 py-2.5 font-mono text-[13px] leading-relaxed border-b border-[var(--color-surface-3)] text-[var(--color-ink-dim)]">
          <p className="opacity-70"># ข้อมูลที่เตรียมไว้ให้แล้ว ใช้ได้เลย</p>
          <p className="break-words">
            <span className="text-[var(--color-ink)]">waste_list</span> = {data}
          </p>
        </div>

        {mode === 'blocks' ? (
          <div className="p-2 font-mono text-[13px] sm:text-sm min-h-28" onDragOver={over(built.length)} onDragLeave={() => setDragOver(null)} onDrop={dropAt(built.length)}>
            {built.length === 0 && <p className="p-2 text-[var(--color-ink-dim)]"># แตะบล็อกด้านล่าง หรือลากมาวางตรงนี้</p>}
            {built.map((b, i) => (
              <button
                key={b.id}
                draggable
                onClick={() => setSelected(b.id)}
                onDragStart={() => {
                  dragId.current = b.id
                  setSelected(b.id)
                }}
                onDragOver={over(i)}
                onDrop={dropAt(i)}
                aria-pressed={selected === b.id}
                className="w-full flex items-stretch gap-2 rounded-md px-1.5 min-h-9 text-left"
                style={{
                  background: badLine === i + 1 ? 'rgba(242,118,92,0.2)' : selected === b.id ? 'rgba(94,234,212,0.12)' : 'transparent',
                  boxShadow: dragOver === i ? 'inset 0 2px 0 var(--color-mint)' : selected === b.id ? 'inset 3px 0 0 var(--color-mint)' : 'none',
                }}
              >
                <span className="w-5 shrink-0 self-center text-right text-[var(--color-ink-dim)]">{i + 1}</span>
                {Array.from({ length: b.indent }, (_, k) => (
                  <span key={k} className="w-4 sm:w-7 shrink-0 border-l border-dashed border-[rgba(94,234,212,0.35)] ml-1" />
                ))}
                <span className="self-center whitespace-nowrap" style={{ color: KIND_COLOR[b.kind] }}>
                  {b.code}
                </span>
              </button>
            ))}
            {dragOver === built.length && built.length > 0 && <div className="h-0.5 bg-[var(--color-mint)]" />}
          </div>
        ) : (
          <CodeEditor value={typed} badLine={badLine} onChange={(v) => (setResult(null), setTyped(v))} />
        )}
      </div>

      {mode === 'blocks' ? (
        <>
          {built.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm text-[var(--color-ink-dim)]">{at >= 0 ? `ปรับบรรทัดที่ ${at + 1}` : 'แตะบรรทัดที่อยากปรับ'}</p>
              <div className="flex flex-wrap gap-2">
                <button className={tool} disabled={at < 0 || built[at].indent === 0} onClick={() => shift(-1)}>⇤ เลื่อนซ้าย</button>
                <button className={tool} disabled={at < 0 || built[at].indent === MAX_INDENT} onClick={() => shift(1)}>⇥ ย่อหน้าเข้า</button>
                <button className={tool} disabled={at < 1} onClick={() => moveTo(at, at - 1)}>▲ ขึ้น</button>
                <button className={tool} disabled={at < 0 || at === built.length - 1} onClick={() => moveTo(at, at + 1)}>▼ ลง</button>
                <button className={tool} disabled={at < 0} onClick={remove}>✕ เอาออก</button>
              </div>
            </div>
          )}
          <div>
            <p className="text-sm text-[var(--color-ink-dim)] mb-2">คลังบล็อก (มีบล็อกหลอกปนอยู่ ใช้ไม่ครบก็ได้)</p>
            <div className="flex flex-wrap gap-2">
              {pool.map((b) => (
                <button
                  key={b.id}
                  draggable
                  onDragStart={() => (dragId.current = b.id)}
                  onClick={() => addAt(b, built.length)}
                  className="font-mono text-[13px] sm:text-sm rounded-lg px-3 min-h-10 border cursor-grab"
                  style={{ borderColor: KIND_COLOR[b.kind], color: KIND_COLOR[b.kind], background: `${KIND_COLOR[b.kind]}14` }}
                >
                  {b.code}
                </button>
              ))}
            </div>
          </div>
        </>
      ) : (
        <p className="text-sm text-[var(--color-ink-dim)]">
          กด Enter หลังเครื่องหมาย : จะย่อหน้าให้เอง กด Backspace ที่ต้นบรรทัดเพื่อเลื่อนกลับมาทางซ้าย
        </p>
      )}

      <div className="rounded-xl p-3.5 text-sm" style={{ background: 'rgba(94,234,212,0.07)' }}>
        💡 Python ใช้<b className="text-[var(--color-mint)]">การย่อหน้า</b>บอกว่าคำสั่งไหนอยู่ใน for หรือ if ไม่ต้องมี END เหมือนโค้ดจำลอง
      </div>

      {result && !result.passed && (
        <div ref={consoleRef} className="rounded-xl p-4 space-y-3" style={{ background: '#0B1E19', border: '1px solid var(--color-coral)' }}>
          <p className="text-sm text-[var(--color-mint)] font-display font-medium">▶ ผลการรัน</p>
          {result.prints.length > 0 && (
            <pre className="font-mono text-sm text-[var(--color-ink)] whitespace-pre-wrap max-h-40 overflow-y-auto">{result.prints.slice(0, 50).join('\n')}</pre>
          )}
          {result.error ? (
            <div className="text-sm" style={{ color: 'var(--color-coral)' }}>
              <p className="font-mono font-medium">
                {result.error.kind} บรรทัดที่ {result.error.line}
              </p>
              <p className="mt-1">{result.error.message}</p>
            </div>
          ) : (
            <p className="text-sm" style={{ color: 'var(--color-coral)' }}>{result.hint}</p>
          )}
          {!result.error && <Rounds result={result} />}
        </div>
      )}

      <div className="flex gap-3">
        <button
          onClick={run}
          disabled={!source.trim()}
          className="flex-1 rounded-lg py-3 font-display font-medium text-[var(--color-bg-deep)] disabled:opacity-40"
          style={{ background: 'var(--color-mint)' }}
        >
          ▶ RUN
        </button>
        {attempts >= 3 && !celebrate && (
          <button onClick={() => onSolved(false, attempts)} className="rounded-lg py-3 px-4 text-sm border border-[var(--color-surface-3)] text-[var(--color-ink-dim)]">
            ไปต่อ
          </button>
        )}
      </div>

      {celebrate && (
        <AnswerFeedbackModal
          correct
          title={`แสดงผล ${result?.prints[0] ?? ''} ถูกต้อง!`}
          explain={solvedText}
          nextLabel={nextLabel}
          onNext={() => onSolved(true, attempts)}
        />
      )}
    </div>
  )
}

// Each kind of waste in the colour of its bin
const WASTE: Record<string, { color: string; pics: string[] }> = {
  recycle: { color: '#FACC15', pics: ['canned_food', 'newspaper', 'beverage_box'] },
  organic: { color: '#4ADE80', pics: ['banana', 'red_apple'] },
  general: { color: '#60A5FA', pics: ['sponge', 'candy'] },
  hazardous: { color: '#F87171', pics: ['battery', 'light_bulb', 'pill', 'oil_drum'] },
}

function TaskCard({ challenge, step }: { challenge: CodeChallenge; step: string }) {
  const { dataset } = challenge
  const ref = useRef<HTMLElement>(null)
  // a new task starts with the task in view, not where the last one ended
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'start' })
  }, [])
  return (
    <section
      ref={ref}
      className="scroll-mt-5 rounded-2xl p-4 sm:p-6 space-y-4"
      style={{ background: 'linear-gradient(160deg, #24483c, #17332c)', border: '2px solid var(--color-gold)', boxShadow: '0 10px 36px rgba(244,185,66,0.16)' }}
    >
      <div className="space-y-2">
        <span className="inline-block rounded-full px-3.5 py-1 text-sm font-display font-semibold text-[var(--color-bg-deep)]" style={{ background: 'var(--color-gold)' }}>
          {step}
        </span>
        <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--color-gold)]">{challenge.title}</h2>
        <p className="text-base sm:text-lg leading-relaxed text-[var(--color-ink)]">{challenge.storySetup}</p>
      </div>

      <ul className="grid grid-cols-4 sm:grid-cols-7 gap-2" aria-label="ขยะใน waste_list">
        {dataset.map((type, i) => {
          const w = WASTE[type]
          const nth = dataset.slice(0, i).filter((t) => t === type).length
          return (
            <li key={i} className="rounded-xl pt-2 pb-1.5 text-center min-w-0" style={{ background: 'rgba(5,20,16,0.45)', borderBottom: `3px solid ${w.color}` }}>
              <img src={fluent(w.pics[nth % w.pics.length])} alt="" className="w-9 h-9 sm:w-11 sm:h-11 mx-auto object-contain" />
              <span className="block mt-1 font-mono text-[11px] sm:text-xs" style={{ color: w.color }}>{type}</span>
            </li>
          )
        })}
      </ul>

      <p className="rounded-xl px-4 py-3 text-base sm:text-lg font-display font-semibold text-[var(--color-ink)]" style={{ background: 'rgba(244,185,66,0.16)' }}>
        🎯 เป้าหมาย: {challenge.task}
      </p>
    </section>
  )
}

/** The variables after each round of the loop: shows where the counting goes wrong */
function Rounds({ result }: { result: CheckResult }) {
  const rounds = result.rounds.slice(0, 12)
  const names = [...new Set(rounds.flatMap((r) => Object.keys(r.vars)))]
  if (!rounds.length) return null
  return (
    <div className="overflow-x-auto">
      <table className="font-mono text-[13px] text-left">
        <thead className="text-[var(--color-ink-dim)]">
          <tr>
            <th className="pr-5 font-normal">รอบ</th>
            <th className="pr-5 font-normal">ข้อมูล</th>
            {names.map((n) => (
              <th key={n} className="pr-5 font-normal">{n}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rounds.map((r, i) => (
            <tr key={i}>
              <td className="pr-5 text-[var(--color-ink-dim)]">{i + 1}</td>
              <td className="pr-5">{r.item}</td>
              {names.map((n) => (
                <td key={n} className="pr-5 text-[var(--color-gold)]">{r.vars[n] ?? '–'}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
