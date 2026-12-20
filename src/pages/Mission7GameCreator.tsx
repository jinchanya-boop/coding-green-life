import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MissionShell } from '../components/MissionShell'
import { Mascot } from '../components/Mascot'
import { CodeStep, DesignStep, FlowStep, PlanStep, TaskPicker, TextStep, TopicPicker, codeOk, tasksDone } from '../components/GameCreator'
import { MyGamePlay, TuneStep } from '../components/GreenGameLab'
import { MISSIONS } from '../data/missions'
import { CREATOR_STEPS } from '../data/mission7Content'
import {
  DEBUG_IDEAS, EMPTY_ANSWERS, IMPROVE_IDEAS, START_TUNE, gameOf, howToPlay, itemsOf, planLines, scoreOf, starterCode, testSummary, topicById, upgradeDraft,
  type CreatorAnswers, type ScorePart,
} from '../games/creator/creatorContent'
import { checkCode } from '../games/creator/gameCode'
import { useStudent } from '../context/StudentContext'
import { burstConfetti } from '../lib/confetti'
import { fluent } from '../lib/fluent'
import { sfx } from '../lib/sfx'

const mission = MISSIONS.find((m) => m.id === 'm7')!

// Mission 7 is long (12 steps) — the Best Practice report found it often
// didn't fit in one period. Split into 4 chapters and autosave a draft so a
// student can stop after any chapter and pick up next class.
const CHAPTERS: { title: string; icon: string; from: number; to: number }[] = [
  { title: 'ค้นหาปัญหา', icon: '🔍', from: 0, to: 2 },
  { title: 'ออกแบบความคิด', icon: '🧠', from: 3, to: 5 },
  { title: 'สร้างเกม', icon: '🎮', from: 6, to: 8 },
  { title: 'ปรับปรุงและเปิดตัว', icon: '🏆', from: 9, to: 11 },
]
const chapterOf = (stepIndex: number) => Math.max(0, CHAPTERS.findIndex((c) => stepIndex >= c.from && stepIndex <= c.to))
const CODE_AT = CREATOR_STEPS.findIndex((s) => s.id === 'code')

interface Draft {
  stepIndex: number
  answers: CreatorAnswers
  savedAt: string
}
// Draft lives in profile.drafts.m7 so it syncs to the server and follows the
// student to any computer. (Older drafts kept only in localStorage are migrated.)
const DRAFT_KEY = 'm7'
/** the finished game, so it can be played and shown again */
const GAME_KEY = 'm7Game'
const legacyDraftKey = (studentId: string) => `cgl_m7_draft_${studentId}`
function loadDraft(drafts: Record<string, unknown> | undefined, studentId: string | undefined): Draft | null {
  let d = drafts?.[DRAFT_KEY] as Draft | undefined
  if (!d && studentId) {
    try {
      const raw = localStorage.getItem(legacyDraftKey(studentId))
      if (raw) d = JSON.parse(raw) as Draft
    } catch {
      /* ignore */
    }
  }
  if (!d || typeof d.stepIndex !== 'number') return null
  return { savedAt: d.savedAt, ...upgradeDraft(d.stepIndex, d.answers) }
}
function readFinished(drafts: Record<string, unknown> | undefined): CreatorAnswers | null {
  const a = drafts?.[GAME_KEY] as Partial<CreatorAnswers> | undefined
  return a?.code && a.gameName ? { ...EMPTY_ANSWERS, ...a } : null
}
const toTop = () => {
  window.scrollTo({ top: 0 })
}

/** what is still missing before the student can leave this step, or null */
function missingIn(id: string, a: CreatorAnswers): string | null {
  const long = (s: string) => s.trim().length >= 10
  switch (id) {
    case 'problem':
      return !a.topic ? 'เลือกเรื่องก่อนนะ' : long(a.problem) ? null : 'เขียนปัญหาสั้น ๆ 1 ประโยค'
    case 'data':
      return long(a.data) ? null : 'เขียนสิ่งที่เห็นหรือนับได้ 1 อย่าง'
    case 'goal':
      return long(a.goal) ? null : 'เขียนเป้าหมาย 1 ประโยค'
    case 'decompose':
      return tasksDone(a) ? null : 'เลือกงานที่จำเป็นให้ครบ'
    case 'flowchart':
      return a.flowchart ? null : 'เรียงผังงานให้ครบก่อน'
    case 'gamedesign':
      return a.gameName.trim() ? null : 'ตั้งชื่อเกมก่อนนะ'
    case 'code':
      return codeOk(a) ? null : 'โค้ดต้องทำกฎ 1 และกฎ 2 ได้ก่อน'
    case 'debug':
      return long(a.debug) ? null : 'เล่าปัญหาและวิธีแก้ 1 ประโยค'
    case 'improve':
      return !codeOk(a) ? 'โค้ดต้องทำกฎ 1 และกฎ 2 ได้ก่อน' : long(a.improve) ? null : 'เล่าว่าปรับปรุงอะไร 1 ประโยค'
    default:
      return null
  }
}

export default function Mission7GameCreator() {
  const navigate = useNavigate()
  const { recordMissionResult, profile, saveDraft } = useStudent()
  const [draft, setDraft] = useState(() => loadDraft(profile?.drafts, profile?.id))
  const finished = readFinished(profile?.drafts)
  const [view, setView] = useState<'home' | 'make' | 'play' | 'done'>('home')
  const [stepIndex, setStepIndex] = useState(0)
  const [answers, setAnswers] = useState<CreatorAnswers>(EMPTY_ANSWERS)
  const [startedAt] = useState(() => Date.now())
  const [parts, setParts] = useState<ScorePart[]>([])
  const [chapterBreak, setChapterBreak] = useState<number | null>(null)

  // Autosave (debounced so typing doesn't hit the server on every key).
  // saveDraft changes `profile`, so it must NOT be a dependency here.
  const saveDraftRef = useRef(saveDraft)
  useEffect(() => {
    saveDraftRef.current = saveDraft
  })
  useEffect(() => {
    if (view !== 'make') return
    const t = setTimeout(() => {
      const d: Draft = { stepIndex, answers, savedAt: new Date().toISOString() }
      saveDraftRef.current(DRAFT_KEY, d)
    }, 1200)
    return () => clearTimeout(t)
  }, [view, stepIndex, answers])

  const clearDraft = () => {
    setDraft(null)
    saveDraft(DRAFT_KEY, null)
    if (profile) localStorage.removeItem(legacyDraftKey(profile.id))
  }
  const show = (v: typeof view) => {
    setView(v)
    toTop()
  }
  const set = (p: Partial<CreatorAnswers>) => setAnswers((prev) => ({ ...prev, ...p }))

  const goTo = (i: number, a = answers) => {
    // a changed plan or other things empty the code, so later steps must wait for it
    const to = i > CODE_AT && !codeOk(a) ? CODE_AT : i
    const next = { ...a }
    if (to === CODE_AT && !a.code.trim()) next.code = starterCode(a.plan, itemsOf(a))
    if (CREATOR_STEPS[to].id === 'improve' && !a.codeBefore) next.codeBefore = a.code
    setAnswers(next)
    setStepIndex(to)
    toTop()
  }

  const step = CREATOR_STEPS[stepIndex]
  const isLastStep = stepIndex === CREATOR_STEPS.length - 1
  const topic = topicById(answers.topic)
  const items = itemsOf(answers)
  const missing = missingIn(step.id, answers)

  const submit = () => {
    const got = scoreOf(answers, checkCode(answers.code, items).special)
    const low = got.filter((p) => p.got < p.max)
    recordMissionResult(
      'm7',
      {
        score: got.reduce((s, p) => s + p.got, 0),
        maxScore: 100,
        correctCount: got.length - low.length,
        wrongCount: low.length,
        errorTypes: low.map((p) => `${p.label}: ${p.got}/${p.max}`),
        timeSeconds: Math.round((Date.now() - startedAt) / 1000),
      },
      {
        learned: `เขียนกฎเกมด้วย Python: ${planLines(answers.plan, items).join(' · ')}`,
        problem: answers.problem,
        solution: `สร้างเกม ${answers.gameName}`,
        mistake: answers.debug,
        improve: answers.improve,
        realLifeUse: answers.goal,
      },
    )
    saveDraft(GAME_KEY, answers)
    clearDraft()
    setParts(got)
    show('done')
    burstConfetti(140)
    sfx.levelUp()
  }
  const handleNext = () => {
    if (isLastStep) return submit()
    const cur = chapterOf(stepIndex)
    goTo(stepIndex + 1)
    if (CHAPTERS[cur].to === stepIndex) {
      setChapterBreak(cur)
      sfx.levelUp()
    } else sfx.good()
  }
  const start = () => {
    clearDraft()
    setAnswers(EMPTY_ANSWERS)
    setStepIndex(0)
    show('make')
  }

  // ----------------------------------------------------------------- pages
  if (view === 'done') return <Finished name={answers.gameName} parts={parts} onPlay={() => show('play')} />

  if (view === 'play' && finished)
    return (
      <MissionShell mission={mission} focus>
        <MyGamePlay
          game={gameOf(finished)}
          how={howToPlay(finished)}
          message={finished.goal}
          onBest={(best) => saveDraft(GAME_KEY, { ...finished, best })}
          onExit={() => show('home')}
          exitLabel="← กลับ"
        />
      </MissionShell>
    )

  if (view !== 'make')
    return (
      <MissionShell mission={mission}>
        <div className="space-y-5">
          {finished && (
            <div className="rounded-2xl p-4 flex items-center gap-4" style={{ background: 'var(--color-surface-2)', border: '2px solid var(--color-gold)' }}>
              <img src={fluent(finished.hero)} alt="" className="w-16 h-16 shrink-0 float-y" />
              <div className="flex-1 min-w-0">
                <p className="font-display text-lg font-bold break-words">{finished.gameName}</p>
                <p className="text-sm text-[var(--color-ink-dim)]">เกมของฉัน · สถิติ {finished.best} แต้ม</p>
              </div>
              <button className="btn-gold rounded-xl px-5 min-h-11 font-semibold shrink-0" onClick={() => show('play')}>
                ▶ เล่น
              </button>
            </div>
          )}
          <Mascot mood="idle" message="ถึงเวลาสร้างเกมสิ่งแวดล้อมของตัวเองแล้ว! เขียนกฎด้วยภาษา Python แล้วเล่นได้จริง แบ่งเป็น 4 ตอน ระบบบันทึกให้ คาบหน้ามาทำต่อได้เลย" />
          <div className="grid grid-cols-2 gap-2.5">
            {CHAPTERS.map((c, i) => (
              <div key={c.title} className="glass rounded-2xl p-3.5">
                <p className="text-2xl">{c.icon}</p>
                <p className="text-xs text-[var(--color-ink-dim)] mt-1">
                  ตอนที่ {i + 1} · ขั้น {c.from + 1} ถึง {c.to + 1}
                </p>
                <p className="font-medium">
                  {c.title} {draft && draft.stepIndex > c.to && <span className="text-[var(--color-mint)]">✓</span>}
                </p>
              </div>
            ))}
          </div>
          {draft ? (
            <div className="space-y-2">
              <button
                onClick={() => {
                  goTo(draft.stepIndex, draft.answers)
                  show('make')
                }}
                className="btn-primary w-full rounded-xl py-3"
              >
                ▶ ทำต่อจากขั้นที่ {draft.stepIndex + 1} (ตอนที่ {chapterOf(draft.stepIndex) + 1})
              </button>
              <p className="text-center text-xs text-[var(--color-ink-dim)]">บันทึกล่าสุด {new Date(draft.savedAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}</p>
              <button
                onClick={() => {
                  if (window.confirm('เริ่มใหม่ทั้งหมด? คำตอบที่บันทึกไว้จะหายไป')) start()
                }}
                className="btn-ghost w-full rounded-xl py-2.5 text-sm"
              >
                เริ่มใหม่ตั้งแต่ต้น
              </button>
            </div>
          ) : (
            <button onClick={start} className="btn-primary w-full rounded-xl py-3">
              {finished ? 'สร้างเกมใหม่อีกเกม' : 'เริ่มสร้างเกม!'}
            </button>
          )}
        </div>
      </MissionShell>
    )

  if (chapterBreak !== null) {
    const c = CHAPTERS[chapterBreak]
    return (
      <MissionShell mission={mission} focus>
        <div className="text-center space-y-5 py-8 pop-in">
          <div className="text-5xl float-y">{c.icon}</div>
          <p className="font-display text-2xl font-semibold">
            จบตอนที่ {chapterBreak + 1}: {c.title} แล้ว!
          </p>
          <p className="text-sm text-[var(--color-ink-dim)]">💾 บันทึกงานให้แล้ว ทำต่อเลยก็ได้ หรือพักไว้แล้วมาทำต่อคาบหน้า</p>
          <div className="flex justify-center gap-2">
            {CHAPTERS.map((x, i) => (
              <div key={x.title} className="h-2 w-12 rounded-full" style={{ background: i <= chapterBreak ? 'var(--color-mint)' : 'var(--color-surface-3)' }} />
            ))}
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => {
                setChapterBreak(null)
                toTop()
              }}
              className="btn-primary rounded-xl px-6 py-3"
            >
              ทำตอนที่ {chapterBreak + 2}: {CHAPTERS[chapterBreak + 1]?.title} →
            </button>
            <button onClick={() => navigate('/world')} className="btn-ghost rounded-xl px-6 py-3 text-sm">
              พักไว้ กลับ Green City
            </button>
          </div>
        </div>
      </MissionShell>
    )
  }

  const p = { a: answers, set }
  const body = () => {
    switch (step.id) {
      case 'problem':
        return (
          <>
            <TopicPicker {...p} />
            {answers.topic && <TextStep label="ปัญหา" value={answers.problem} onChange={(problem) => set({ problem })} ideas={topic.problem} placeholder="เล่าปัญหาที่เห็นจริง 1 ประโยค" />}
          </>
        )
      case 'data':
        return <TextStep label="หลักฐาน" value={answers.data} onChange={(data) => set({ data })} ideas={topic.data} placeholder="เช่น นับ 5 วัน พบว่า..." />
      case 'goal':
        return <TextStep label="เป้าหมาย" value={answers.goal} onChange={(goal) => set({ goal })} ideas={topic.goal} placeholder="เช่น ให้ผู้เล่น..." />
      case 'decompose':
        return <TaskPicker {...p} />
      case 'algorithm':
        return <PlanStep {...p} />
      case 'flowchart':
        return <FlowStep {...p} />
      case 'gamedesign':
        return <DesignStep {...p} />
      case 'code':
        return <CodeStep {...p} />
      case 'test':
        return (
          <TuneStep
            theme={topic.theme}
            onDone={handleNext}
            own={{
              cfg: { code: answers.code, items },
              skin: { hero: answers.hero, scene: answers.scene },
              start: answers.tune ?? START_TUNE,
              nextLabel: '🎉 สนุกครบ 3 คน ไปต่อ →',
              onRound: (r) => setAnswers((prev) => ({ ...prev, tune: r.tune, rounds: [...prev.rounds, { ...r.tune, feel: r.feel }].slice(-8) })),
            }}
          />
        )
      case 'debug':
        return (
          <>
            {answers.rounds.length > 0 && (
              <p className="rounded-xl px-4 py-3 text-sm" style={{ background: 'var(--color-surface-2)' }}>
                📋 {testSummary(answers.rounds.slice(-3))}
              </p>
            )}
            <TextStep label="ปัญหาและวิธีแก้" value={answers.debug} onChange={(debug) => set({ debug })} ideas={DEBUG_IDEAS} placeholder="เจอ... แก้โดย..." />
          </>
        )
      case 'improve':
        return (
          <>
            <CodeStep {...p} />
            <TextStep label="สิ่งที่ปรับปรุง" value={answers.improve} onChange={(improve) => set({ improve })} ideas={IMPROVE_IDEAS} placeholder="ฉันเพิ่ม... เพื่อให้..." />
          </>
        )
      default:
        return <Present answers={answers} onBest={(best) => set({ best })} />
    }
  }

  return (
    <MissionShell mission={mission} focus wide={['gamedesign', 'code', 'test', 'improve'].includes(step.id)}>
      <div className="space-y-5">
        <div>
          <div className="flex items-center justify-between gap-3 text-sm text-[var(--color-ink-dim)] mb-1.5">
            <span>
              ตอนที่ {chapterOf(stepIndex) + 1} · ขั้นที่ {stepIndex + 1} จาก {CREATOR_STEPS.length}
            </span>
            <span className="text-[var(--color-mint)] shrink-0">💾 บันทึกให้เอง</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {CHAPTERS.map((c) => {
              const span = c.to - c.from + 1
              const filled = stepIndex > c.to ? span : stepIndex < c.from ? 0 : stepIndex - c.from
              return (
                <div key={c.title} className="h-2 rounded-full bg-[var(--color-surface-2)] overflow-hidden" title={c.title}>
                  <div className="h-full rounded-full transition-all duration-300" style={{ width: `${(filled / span) * 100}%`, background: 'var(--color-mint)' }} />
                </div>
              )
            })}
          </div>
        </div>

        <div key={step.id} className="space-y-4 pop-in">
          <div>
            <h2 className="font-display text-2xl font-bold">
              {step.icon} {step.title} <span className="text-sm font-normal text-[var(--color-ink-dim)]">{step.en}</span>
            </h2>
            <p className="mt-1 text-base text-[var(--color-gold)]">{step.prompt}</p>
          </div>
          {body()}
        </div>

        <div className="flex gap-3 items-center">
          {stepIndex > 0 && (
            <button onClick={() => goTo(stepIndex - 1)} className="btn-ghost rounded-xl py-3 px-4 text-sm shrink-0">
              ← ย้อนกลับ
            </button>
          )}
          {/* the test step has its own buttons */}
          {step.id !== 'test' && (
            <button onClick={handleNext} disabled={!!missing} className="btn-primary flex-1 rounded-xl py-3">
              {missing ?? (isLastStep ? 'ส่งผลงาน 🏆' : 'ถัดไป →')}
            </button>
          )}
        </div>
      </div>
    </MissionShell>
  )
}

/** Step 12: the game itself, and the story and code behind it. */
function Present({ answers, onBest }: { answers: CreatorAnswers; onBest: (n: number) => void }) {
  const rules = planLines(answers.plan, itemsOf(answers)).join(' · ')
  const [copied, setCopied] = useState(false)
  const prompt = `ช่วยเขียนเว็บเกมง่าย ๆ ด้วย HTML, CSS และ JavaScript ในไฟล์เดียว เปิดแล้วเล่นได้ทันที

ชื่อเกม: ${answers.gameName}
ปัญหาที่อยากแก้: ${answers.problem}
เป้าหมาย: ${answers.goal}
วิธีเล่น: ${howToPlay(answers)}
กฎ: ${rules}

โค้ดกฎที่ฉันเขียนด้วย Python:
${answers.code}

ช่วยเขียนคอมเมนต์ภาษาไทยสั้น ๆ ว่าแต่ละส่วนทำอะไร ให้นักเรียน ม.ต้น เข้าใจ`
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* the text can still be selected by hand */
    }
  }
  const rows = [
    ['🔍 ปัญหา', answers.problem],
    ['📊 หลักฐาน', answers.data],
    ['🎯 เป้าหมาย', answers.goal],
    ['🧠 กฎของเกม', rules],
    ['🐞 แก้ปัญหา', answers.debug],
    ['✨ ปรับปรุง', answers.improve],
  ]
  return (
    <div className="space-y-4">
      <MyGamePlay game={gameOf(answers)} how={howToPlay(answers)} message={answers.goal} onBest={onBest} />
      <dl className="rounded-2xl p-4 space-y-2.5 text-sm" style={{ background: 'var(--color-surface)', border: '1px solid var(--color-surface-3)' }}>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="font-semibold text-[var(--color-mint)]">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
        <div>
          <dt className="font-semibold text-[var(--color-mint)]">🐍 โค้ดของฉัน</dt>
          <dd>
            <pre className="mt-1 rounded-xl p-3 font-mono text-[13px] overflow-x-auto" style={{ background: '#0B1E19' }}>
              {answers.code.trim()}
            </pre>
          </dd>
        </div>
      </dl>
      <details className="rounded-2xl p-4 text-sm" style={{ background: 'var(--color-surface)' }}>
        <summary className="cursor-pointer font-semibold">🤖 ต่อยอด: ให้ AI ช่วยเขียนเกมนี้เป็นเว็บของตัวเอง</summary>
        <p className="my-2 text-[var(--color-ink-dim)]">คัดลอกข้อความนี้ไปถามผู้ช่วย AI ที่คุณครูอนุญาตให้ใช้</p>
        <textarea readOnly value={prompt} rows={6} aria-label="ข้อความสำหรับถาม AI" className="w-full rounded-lg bg-[var(--color-surface-2)] px-3 py-2 text-xs font-mono" />
        <button onClick={copy} className="btn-ghost w-full rounded-lg py-2.5 mt-2">
          {copied ? '✅ คัดลอกแล้ว' : '📋 คัดลอก'}
        </button>
      </details>
    </div>
  )
}

function Finished({ name, parts, onPlay }: { name: string; parts: ScorePart[]; onPlay: () => void }) {
  const navigate = useNavigate()
  return (
    <MissionShell mission={mission} focus>
      <div className="text-center space-y-5 py-6 pop-in">
        <img src={fluent('trophy')} alt="" className="w-28 h-28 mx-auto float-y" />
        <div>
          <p className="font-display text-3xl font-bold text-[var(--color-gold)]">GREEN CREATOR</p>
          <p className="mt-1">เธอสร้างเกม “{name}” ด้วยโค้ดของตัวเองสำเร็จแล้ว!</p>
        </div>
        <p className="font-display text-4xl font-bold">
          {parts.reduce((s, p) => s + p.got, 0)} <span className="text-lg font-normal">/ 100</span>
        </p>
        <ul className="rounded-2xl p-4 text-left text-sm space-y-2" style={{ background: 'var(--color-surface-2)' }}>
          {parts.map((p) => (
            <li key={p.label} className="flex justify-between gap-3">
              <span>
                {p.got === p.max ? '✅' : '🌱'} {p.label}
              </span>
              <b>
                {p.got}/{p.max}
              </b>
            </li>
          ))}
        </ul>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button onClick={() => navigate('/studio')} className="btn-gold rounded-xl px-6 py-3 font-semibold">
            🚀 ส่งขึ้นตู้เกมของห้อง
          </button>
          <button onClick={onPlay} className="btn-ghost rounded-xl px-6 py-3 font-semibold">
            ▶ เล่นเกมของฉัน
          </button>
          <button onClick={() => navigate('/world')} className="btn-ghost rounded-xl px-6 py-3">
            กลับสู่ Green City
          </button>
        </div>
      </div>
    </MissionShell>
  )
}
