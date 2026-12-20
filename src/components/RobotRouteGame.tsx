import { useEffect, useRef, useState } from 'react'
import { sfx } from '../lib/sfx'
import { burstConfetti } from '../lib/confetti'

const PICS = import.meta.glob('../assets/games/fluent/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const pic = (key: string) => PICS[`../assets/games/fluent/${key}.png`]

type Dir = 'up' | 'down' | 'left' | 'right'
const DV: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
const DIR_TH: Record<Dir, string> = { up: 'ขึ้น', down: 'ลง', left: 'ซ้าย', right: 'ขวา' }
const ARROW: Record<Dir, string> = { up: '↑', down: '↓', left: '←', right: '→' }

interface Level {
  name: string
  hint: string
  cols: number
  rows: number
  start: [number, number]
  bin: [number, number]
  trash: { at: [number, number]; key: string }[]
  walls: [number, number][]
  /** fewest commands that solve it */
  best: number
}

const LEVELS: Level[] = [
  {
    name: 'ด่าน 1 · ลำดับขั้นตอน',
    hint: 'หุ่นยนต์ทำตามคำสั่งทีละบรรทัด จากบนลงล่าง',
    cols: 8,
    rows: 6,
    start: [0, 5],
    bin: [6, 2],
    trash: [
      { at: [3, 5], key: 'lotion_bottle' },
      { at: [3, 2], key: 'canned_food' },
    ],
    walls: [],
    best: 3,
  },
  {
    name: 'ด่าน 2 · อ้อมกำแพง',
    hint: 'ถ้าชนกำแพง หุ่นยนต์จะหยุด ลองไล่ดูทีละบรรทัดว่าผิดตรงไหน (debug)',
    cols: 8,
    rows: 6,
    start: [0, 0],
    bin: [6, 0],
    trash: [
      { at: [1, 3], key: 'banana' },
      { at: [5, 4], key: 'newspaper' },
    ],
    walls: [
      [3, 0],
      [3, 1],
      [3, 2],
      [3, 3],
    ],
    best: 5,
  },
  {
    name: 'ด่าน 3 · เส้นทางที่สั้นที่สุด',
    hint: 'หุ่นยนต์เก็บขยะได้ระหว่างทาง — ใช้คำสั่งให้น้อยที่สุดได้ดาวพิเศษ',
    cols: 8,
    rows: 6,
    start: [0, 5],
    bin: [7, 0],
    trash: [
      { at: [2, 5], key: 'battery' },
      { at: [5, 5], key: 'page_facing_up' },
      { at: [5, 1], key: 'package' },
      { at: [2, 1], key: 'light_bulb' },
    ],
    walls: [
      [1, 3],
      [2, 3],
      [3, 3],
      [4, 3],
      [5, 3],
      [6, 3],
    ],
    best: 5,
  },
]

interface Cmd {
  id: number
  dir: Dir
  n: number
}

type RunState = { kind: 'idle' } | { kind: 'running'; line: number } | { kind: 'ok'; stars: number } | { kind: 'fail'; msg: string; line?: number }

const MAX_CMDS = 12
const STEP_MS = 280

/** Round 4 of Green Patrol: write a program (sequence of moves) for the cleaning robot. */
export function RobotRouteGame({ onComplete }: { onComplete: (bonusScore: number) => void }) {
  const [levelIdx, setLevelIdx] = useState(0)
  const [prog, setProg] = useState<Cmd[]>([])
  const [robot, setRobot] = useState<[number, number]>(LEVELS[0].start)
  const [picked, setPicked] = useState<Set<number>>(new Set())
  const [run, setRun] = useState<RunState>({ kind: 'idle' })
  const [tries, setTries] = useState(0)
  const [score, setScore] = useState(0)
  const [results, setResults] = useState<{ solved: boolean; stars: number }[]>([])
  const nextId = useRef(1)
  const timers = useRef<number[]>([])
  const lv = LEVELS[levelIdx]

  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), [])

  const resetBoard = () => {
    timers.current.forEach((t) => clearTimeout(t))
    timers.current = []
    setRobot(lv.start)
    setPicked(new Set())
    setRun({ kind: 'idle' })
  }

  const add = (dir: Dir) => {
    if (run.kind === 'running' || prog.length >= MAX_CMDS) return
    sfx.pop()
    resetBoard()
    setProg((p) => {
      // pressing the same arrow again just adds a step to the last command
      const last = p[p.length - 1]
      if (last && last.dir === dir && last.n < 9) return [...p.slice(0, -1), { ...last, n: last.n + 1 }]
      return [...p, { id: nextId.current++, dir, n: 1 }]
    })
  }
  const change = (id: number, delta: number) => {
    if (run.kind === 'running') return
    resetBoard()
    setProg((p) => p.map((c) => (c.id === id ? { ...c, n: Math.min(9, Math.max(1, c.n + delta)) } : c)))
  }
  const remove = (id: number) => {
    if (run.kind === 'running') return
    resetBoard()
    setProg((p) => p.filter((c) => c.id !== id))
  }

  const isWall = (c: number, r: number) => c < 0 || r < 0 || c >= lv.cols || r >= lv.rows || lv.walls.some(([wc, wr]) => wc === c && wr === r)

  const execute = () => {
    if (!prog.length || run.kind === 'running') return
    resetBoard()
    setTries((t) => t + 1)
    // work out every step first, then animate it
    const steps: { pos: [number, number]; line: number; got?: number }[] = []
    let [c, r] = lv.start
    const got = new Set<number>()
    let fail: RunState | null = null
    outer: for (let i = 0; i < prog.length; i++) {
      const [dx, dy] = DV[prog[i].dir]
      for (let k = 0; k < prog[i].n; k++) {
        if (isWall(c + dx, r + dy)) {
          fail = { kind: 'fail', line: i, msg: `บรรทัดที่ ${i + 1}: หุ่นยนต์ชนกำแพง/ขอบสนาม — ลองแก้จำนวนก้าวหรือทิศทางดูนะ` }
          break outer
        }
        c += dx
        r += dy
        const t = lv.trash.findIndex((x) => x.at[0] === c && x.at[1] === r)
        const step: { pos: [number, number]; line: number; got?: number } = { pos: [c, r], line: i }
        if (t >= 0 && !got.has(t)) {
          got.add(t)
          step.got = t
        }
        steps.push(step)
      }
    }
    if (!fail) {
      const left = lv.trash.length - got.size
      if (left > 0) fail = { kind: 'fail', msg: `ยังเหลือขยะอีก ${left} ชิ้นที่หุ่นยนต์ไม่ได้เก็บ` }
      else if (c !== lv.bin[0] || r !== lv.bin[1]) fail = { kind: 'fail', msg: 'เก็บขยะครบแล้ว แต่อย่าลืมพาไปทิ้งที่ถังด้วยนะ (ให้จบที่ช่องถัง)' }
    }
    setRun({ kind: 'running', line: 0 })
    steps.forEach((s, i) => {
      timers.current.push(
        window.setTimeout(() => {
          setRobot(s.pos)
          setRun({ kind: 'running', line: s.line })
          if (s.got !== undefined) {
            sfx.good()
            setPicked((p) => new Set(p).add(s.got!))
          }
        }, (i + 1) * STEP_MS),
      )
    })
    timers.current.push(
      window.setTimeout(() => {
        if (fail) {
          sfx.bad()
          setRun(fail)
          return
        }
        const stars = prog.length <= lv.best ? 3 : prog.length <= lv.best + 2 ? 2 : 1
        sfx.levelUp()
        burstConfetti(40)
        setRun({ kind: 'ok', stars })
      }, (steps.length + 1) * STEP_MS + 120),
    )
  }

  const nextLevel = (solved: boolean, stars: number) => {
    const gain = solved ? 20 + (stars === 3 ? 10 : 0) : 0
    const total = score + gain
    const res = [...results, { solved, stars: solved ? stars : 0 }]
    setScore(total)
    setResults(res)
    if (levelIdx + 1 >= LEVELS.length) {
      onComplete(total)
      return
    }
    const nl = LEVELS[levelIdx + 1]
    setLevelIdx(levelIdx + 1)
    setProg([])
    setTries(0)
    setRobot(nl.start)
    setPicked(new Set())
    setRun({ kind: 'idle' })
  }

  const runningLine = run.kind === 'running' ? run.line : run.kind === 'fail' ? run.line : undefined
  const cell = `min(calc((100vw - 104px) / ${lv.cols}), 58px)` // page, board and gaps take 104px

  return (
    <div className="space-y-4">
      <div className="rounded-2xl p-4 flex items-center gap-3" style={{ background: 'linear-gradient(135deg, rgba(56,189,248,0.16), rgba(94,234,212,0.12))', border: '1px solid rgba(56,189,248,0.4)' }}>
        <img src={pic('robot')} alt="" className="w-12 h-12 float-y" />
        <div className="flex-1">
          <p className="font-display text-lg font-bold">รอบ 4 · Algorithm — เขียนเส้นทางให้หุ่นยนต์</p>
          <p className="text-sm text-[var(--color-ink-dim)]">
            {lv.name} · {lv.hint}
          </p>
        </div>
        <div className="text-right text-xs text-[var(--color-ink-dim)]">
          ด่าน {levelIdx + 1}/{LEVELS.length}
          <br />
          <span className="text-[var(--color-gold)] font-semibold">โบนัส {score}</span>
        </div>
      </div>

      <div className="grid md:grid-cols-[auto_1fr] gap-4 items-start">
        {/* the board */}
        <div className="mx-auto rounded-2xl p-2" style={{ background: '#0f2a24', border: '2px solid rgba(94,234,212,0.3)' }}>
          <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${lv.cols}, ${cell})` }}>
            {Array.from({ length: lv.rows * lv.cols }, (_, i) => {
              const c = i % lv.cols
              const r = Math.floor(i / lv.cols)
              const wall = lv.walls.some(([wc, wr]) => wc === c && wr === r)
              const t = lv.trash.findIndex((x) => x.at[0] === c && x.at[1] === r)
              const isBin = lv.bin[0] === c && lv.bin[1] === r
              const isRobot = robot[0] === c && robot[1] === r
              return (
                <div
                  key={i}
                  className="relative rounded-md flex items-center justify-center"
                  style={{ width: cell, height: cell, background: wall ? '#3f9b5a' : isBin ? '#eab308' : '#e7f5ef' }}
                >
                  {isBin && <img src={pic('recycling_symbol')} alt="ถัง" className="w-3/5 h-3/5" />}
                  {t >= 0 && !picked.has(t) && <img src={pic(lv.trash[t].key)} alt="ขยะ" className="w-3/5 h-3/5" />}
                  {isRobot && <img src={pic('robot')} alt="หุ่นยนต์" className="absolute w-4/5 h-4/5 drop-shadow-lg transition-all" />}
                </div>
              )
            })}
          </div>
          <p className="text-[11px] text-center mt-2 text-[var(--color-ink-dim)]">
            เก็บขยะ {picked.size}/{lv.trash.length} · จบที่ถังสีเหลือง
          </p>
        </div>

        {/* the program */}
        <div className="space-y-3">
          <div className="rounded-2xl p-3 font-mono text-sm min-h-[160px]" style={{ background: '#0b1714', border: '1px solid var(--color-surface-3)' }}>
            <p className="text-[11px] text-[var(--color-ink-faint)] mb-1">// โปรแกรมของหุ่นยนต์ ({prog.length}/{MAX_CMDS} คำสั่ง)</p>
            {prog.length === 0 && <p className="text-[var(--color-ink-dim)]">กดปุ่มลูกศรด้านล่างเพื่อเพิ่มคำสั่ง…</p>}
            {prog.map((cmd, i) => (
              <div
                key={cmd.id}
                className="flex items-center gap-2 rounded-lg px-2 py-1"
                style={{ background: runningLine === i ? (run.kind === 'fail' ? 'rgba(242,118,92,0.25)' : 'rgba(94,234,212,0.2)') : 'transparent' }}
              >
                <span className="w-5 text-right text-[var(--color-ink-faint)]">{i + 1}</span>
                <span className="flex-1">
                  <span className="text-[#7dd3fc]">เดิน</span>(<span className="text-[#fde68a]">{DIR_TH[cmd.dir]}</span>, <span className="text-[#bbf7d0]">{cmd.n}</span>) {ARROW[cmd.dir]}
                </span>
                <button onClick={() => change(cmd.id, -1)} className="w-6 h-6 rounded bg-white/10" aria-label="ลดก้าว">
                  −
                </button>
                <button onClick={() => change(cmd.id, 1)} className="w-6 h-6 rounded bg-white/10" aria-label="เพิ่มก้าว">
                  +
                </button>
                <button onClick={() => remove(cmd.id)} className="w-6 h-6 rounded text-[var(--color-coral)]" aria-label="ลบคำสั่ง">
                  ✕
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-2">
            {(['up', 'down', 'left', 'right'] as Dir[]).map((d) => (
              <button key={d} onClick={() => add(d)} disabled={run.kind === 'running'} className="btn-ghost rounded-xl py-2.5 text-lg font-bold">
                {ARROW[d]}
                <span className="block text-[10px] font-normal">{DIR_TH[d]}</span>
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button onClick={execute} disabled={!prog.length || run.kind === 'running'} className="btn-primary rounded-xl py-3 font-display font-semibold col-span-2 disabled:opacity-50">
              ▶ รันโปรแกรม
            </button>
            <button
              onClick={() => {
                resetBoard()
                setProg([])
              }}
              disabled={run.kind === 'running'}
              className="btn-ghost rounded-xl py-3"
            >
              ล้างทั้งหมด
            </button>
          </div>

          {run.kind === 'fail' && (
            <div className="rounded-xl p-3 text-sm pop-in" style={{ background: 'rgba(242,118,92,0.12)', color: 'var(--color-coral)' }}>
              🐞 {run.msg}
              {tries >= 3 && (
                <button onClick={() => nextLevel(false, 0)} className="block mt-2 text-xs underline text-[var(--color-ink-dim)]">
                  ข้ามด่านนี้ไปก่อน
                </button>
              )}
            </div>
          )}
          {run.kind === 'ok' && (
            <div className="rounded-xl p-4 pop-in text-center space-y-2" style={{ background: 'rgba(94,234,212,0.12)', border: '1px solid var(--color-mint)' }}>
              <p className="text-3xl">{'⭐'.repeat(run.stars)}{'☆'.repeat(3 - run.stars)}</p>
              <p className="font-display font-bold text-[var(--color-mint)]">โปรแกรมทำงานถูกต้อง!</p>
              <p className="text-xs text-[var(--color-ink-dim)]">
                ใช้ {prog.length} คำสั่ง {run.stars === 3 ? '— สั้นที่สุดแล้ว เก่งมาก!' : `(ทำได้สั้นสุด ${lv.best} คำสั่ง ลองคิดดูว่าตัดตรงไหนได้)`}
              </p>
              <button onClick={() => nextLevel(true, run.stars)} className="btn-primary rounded-xl px-5 py-2.5 font-display font-semibold">
                {levelIdx + 1 < LEVELS.length ? 'ด่านต่อไป →' : 'จบรอบโบนัส →'}
              </button>
            </div>
          )}
        </div>
      </div>
      {results.length > 0 && (
        <p className="text-center text-xs text-[var(--color-ink-dim)]">
          ผลที่ผ่านมา: {results.map((r, i) => `ด่าน ${i + 1} ${r.solved ? '⭐'.repeat(r.stars) : 'ข้าม'}`).join(' · ')}
        </p>
      )}
    </div>
  )
}
