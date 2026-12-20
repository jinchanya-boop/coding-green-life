import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FeedbackSummary, SharedGamePlay, Stars, WrittenWork } from '../components/GameShelf'
import { TeacherLockButton, useTeacher } from '../components/TeacherGate'
import { TermBar } from '../components/TermBar'
import { projectType } from '../data/creatorStudioContent'
import { groupByProject, readGame, type FeedbackRow, type ProjectRow } from '../lib/classArcade'
import { classNames } from '../lib/classBoard'
import { fluent } from '../lib/fluent'
import { fetchAllFeedback, fetchAllProjects, fetchStudents, teacherDelete } from '../lib/supabase'

interface Mate {
  id: string
  name: string
  class_name: string
}
interface Data {
  projects: ProjectRow[]
  feedback: FeedbackRow[]
  mates: Mate[]
}

/** A delete button that asks once more before it deletes. */
function Remove({ what, onYes }: { what: string; onYes: () => void }) {
  const [sure, setSure] = useState(false)
  if (!sure)
    return (
      <button onClick={() => setSure(true)} className="btn-ghost rounded-lg px-3 min-h-10 text-sm shrink-0">
        ลบ{what}
      </button>
    )
  return (
    <span className="inline-flex flex-wrap items-center gap-2 text-sm">
      ลบ{what}ถาวร?
      <button
        onClick={() => {
          setSure(false)
          onYes()
        }}
        className="btn-ghost rounded-lg px-3 min-h-10"
      >
        <span className="text-[var(--color-coral)]">ลบเลย</span>
      </button>
      <button onClick={() => setSure(false)} className="btn-ghost rounded-lg px-3 min-h-10">
        ไม่ลบ
      </button>
    </span>
  )
}

/** The teacher's view of the class arcade: play everything, read every comment, take things down. */
export default function TeacherGames() {
  const navigate = useNavigate()
  const term = useTeacher()?.viewTerm
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState(false)
  const [scope, setScope] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let gone = false
    Promise.all([fetchAllProjects(), fetchAllFeedback(), fetchStudents(term)])
      .then(([p, f, s]) => {
        if (gone) return
        setData({ projects: p as unknown as ProjectRow[], feedback: f as unknown as FeedbackRow[], mates: s as Mate[] })
        setFailed(false)
      })
      .catch(() => !gone && setFailed(true))
    return () => {
      gone = true
    }
  }, [term])

  const who = new Map((data?.mates ?? []).map((m) => [m.id, m]))
  const all = (data?.projects ?? []).filter((p) => who.has(p.student_id))
  const classOf = (p: ProjectRow) => who.get(p.student_id)!.class_name
  const classes = classNames(all.map(classOf))
  const pick = classes.includes(scope) ? scope : ''
  const list = all.filter((p) => !pick || classOf(p) === pick)
  const feedback = groupByProject(data?.feedback ?? [])

  const drop = async (table: 'projects' | 'peer_feedback', id: string | number) => {
    setError(false)
    try {
      await teacherDelete(table, id)
      setData(
        (d) =>
          d && {
            ...d,
            projects: d.projects.filter((p) => table !== 'projects' || p.id !== id),
            feedback: d.feedback.filter((f) => table !== 'peer_feedback' || f.id !== id),
          },
      )
    } catch {
      setError(true)
      window.scrollTo({ top: 0 })
    }
  }

  return (
    <div className="min-h-screen pb-16" style={{ background: 'var(--color-bg)' }}>
      <header className="border-b border-[var(--color-surface-2)] px-5 py-5">
        <div className="max-w-4xl mx-auto">
          <div className="flex justify-between gap-3">
            <button onClick={() => navigate('/teacher')} className="text-sm text-[var(--color-ink-dim)] hover:text-[var(--color-ink)]">
              ← Teacher Dashboard
            </button>
            <TeacherLockButton />
          </div>
          <h1 className="font-display text-2xl font-semibold mt-2">ตู้เกมและผลงานนักเรียน</h1>
          <p className="text-sm text-[var(--color-ink-dim)]">เล่นเกมของเด็กๆ อ่านความเห็น และลบสิ่งที่ไม่เหมาะสมได้ที่นี่ ชื่อผู้ให้ดาวเห็นเฉพาะครู</p>
          <TermBar />
          {classes.length > 1 && (
            <div className="flex flex-wrap gap-2 mt-4" role="group" aria-label="เลือกห้อง">
              {['', ...classes].map((c) => (
                <button
                  key={c}
                  onClick={() => setScope(c)}
                  aria-pressed={pick === c}
                  className="rounded-full px-4 py-1.5 text-sm border"
                  style={
                    pick === c
                      ? { background: 'var(--color-mint)', borderColor: 'var(--color-mint)', color: 'var(--color-bg-deep)', fontWeight: 600 }
                      : { background: 'var(--color-surface)', borderColor: 'var(--color-surface-3)' }
                  }
                >
                  {c || 'ทุกห้อง'}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-5 mt-5 space-y-3">
        {failed && <p className="text-[var(--color-coral)]">โหลดผลงานไม่สำเร็จ ลองเปิดหน้านี้ใหม่อีกครั้ง</p>}
        {!data && !failed && <p className="text-sm text-[var(--color-ink-dim)]">กำลังโหลด...</p>}
        {error && (
          <p role="alert" className="text-[var(--color-coral)]">
            ลบไม่สำเร็จ ลองใหม่อีกครั้ง ถ้ายังไม่ได้ ให้กดล็อกแล้วใส่ PIN เข้ามาใหม่
          </p>
        )}
        {data && <p className="text-sm">{list.length ? `${list.length} ผลงาน` : 'ยังไม่มีนักเรียนส่งผลงาน'}</p>}
        {list.map((p) => {
          const g = readGame(p)
          const s = who.get(p.student_id)!
          const fb = feedback.get(p.id) ?? []
          const isOpen = open === p.id
          return (
            <article key={p.id} className="rounded-2xl border" style={{ background: 'var(--color-surface)', borderColor: isOpen ? 'var(--color-mint)' : 'var(--color-surface-3)' }}>
              <button onClick={() => setOpen(isOpen ? null : p.id)} aria-expanded={isOpen} className="w-full p-3.5 flex items-center gap-3 text-left">
                {g ? <img src={fluent(g.game.hero)} alt="" className="w-11 h-11 shrink-0" /> : <span className="text-3xl w-11 text-center shrink-0">{projectType(p.project_type).icon}</span>}
                <span className="flex-1 min-w-0">
                  <span className="block font-display font-semibold break-words">{p.title}</span>
                  <span className="block text-sm text-[var(--color-ink-dim)]">
                    {s.name} · {s.class_name} · {g ? `เกมจาก ${g.from.toUpperCase()}` : projectType(p.project_type).label}
                  </span>
                </span>
                <span className="text-sm shrink-0">
                  <Stars list={fb} />
                </span>
              </button>
              {isOpen && (
                <div className="px-3.5 pb-4 space-y-4">
                  {g ? <SharedGamePlay g={g} by={`เกมของ ${s.name}`} /> : <WrittenWork row={p} />}
                  {fb.length > 0 && <FeedbackSummary list={fb} />}
                  {fb.length > 0 && (
                    <ul className="space-y-2">
                      {fb.map((f) => (
                        <li key={f.id} className="rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2" style={{ background: 'var(--color-surface-2)' }}>
                          <span className="min-w-0 break-words">
                            <span className="block text-sm text-[var(--color-ink-dim)]">{who.get(f.reviewer_student_id)?.name ?? 'นักเรียน'}</span>
                            {f.comment || <span className="text-sm text-[var(--color-ink-dim)]">(ให้ดาวอย่างเดียว)</span>}
                          </span>
                          <Remove what="ดาวและความเห็นนี้" onYes={() => void drop('peer_feedback', f.id)} />
                        </li>
                      ))}
                    </ul>
                  )}
                  <Remove what="ผลงานนี้" onYes={() => void drop('projects', p.id)} />
                </div>
              )}
            </article>
          )
        })}
      </main>
    </div>
  )
}
