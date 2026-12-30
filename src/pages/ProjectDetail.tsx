import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AmbientBackground } from '../components/AmbientBackground'
import { FeedbackSummary, RateForm, SharedGamePlay, WrittenWork } from '../components/GameShelf'
import { useStudent } from '../context/StudentContext'
import { projectType } from '../data/creatorStudioContent'
import { GAME_TYPE, readGame, type FeedbackRow, type ProjectRow } from '../lib/classArcade'
import { nicknames } from '../lib/classBoard'
import { deleteProject, fetchClassRoster, fetchFeedbackForProject, fetchProject } from '../lib/supabase'

const BTN = 'rounded-xl px-4 min-h-11 text-sm'

/** One project: play it (or read it), then give stars. The owner sees the stars instead. */
export default function ProjectDetail() {
  const { profile, countWeek } = useStudent()
  const { projectId } = useParams()
  const navigate = useNavigate()
  const [project, setProject] = useState<ProjectRow | null>(null)
  const [feedback, setFeedback] = useState<FeedbackRow[]>([])
  const [by, setBy] = useState('เพื่อน')
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [played, setPlayed] = useState(false)
  const [sure, setSure] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const term = profile?.term

  useEffect(() => {
    if (!projectId) return
    Promise.all([fetchProject(projectId), fetchFeedbackForProject(projectId), fetchClassRoster(term)])
      .then(([p, fb, roster]) => {
        setProject(p as ProjectRow | null)
        setFeedback(fb as FeedbackRow[])
        const mates = roster as { id: string; name: string; class_name: string }[]
        const owner = mates.find((m) => m.id === p?.student_id)
        if (owner) setBy(`${nicknames(mates).get(owner.id)} · ${owner.class_name}`)
        setState('ready')
      })
      .catch(() => setState('failed'))
  }, [projectId, term])

  if (!profile) return null
  const g = project && readGame(project)
  const found = project && (g || project.project_type !== GAME_TYPE) ? project : null
  const isOwner = project?.student_id === profile.id
  const rated = feedback.some((f) => f.reviewer_student_id === profile.id)
  const type = projectType(project?.project_type ?? '')

  const remove = async (id: string) => {
    try {
      await deleteProject(id)
      navigate('/studio', { replace: true })
    } catch {
      setSure(false)
      setNote('ลบไม่สำเร็จ ลองใหม่อีกครั้งนะ')
    }
  }

  return (
    <div className="min-h-screen eco-grid-bg pb-16 relative">
      <AmbientBackground />
      <main className="max-w-2xl mx-auto px-5 pt-4 space-y-4 relative z-10">
        <button onClick={() => navigate('/studio')} className="text-[var(--color-ink-dim)] hover:text-[var(--color-ink)] text-sm">
          ← ตู้เกมของห้อง
        </button>
        {state === 'loading' && <p className="text-[var(--color-ink-dim)]">กำลังโหลด...</p>}
        {state === 'failed' && <p>ตอนนี้ต่ออินเทอร์เน็ตไม่ได้ ลองเปิดหน้านี้ใหม่อีกครั้งนะ</p>}
        {state === 'ready' && !found && <p>ไม่พบผลงานนี้ เจ้าของอาจเอาลงจากตู้แล้ว</p>}

        {state === 'ready' && found && (
          <>
            {g ? (
              <SharedGamePlay g={g} by={isOwner ? 'เกมของฉัน' : `เกมของ ${by}`} onPlayed={() => setPlayed(true)} />
            ) : (
              <>
                <div>
                  <p className="text-sm text-[var(--color-mint)]">
                    {type.icon} {type.label} · {isOwner ? 'ของฉัน' : by}
                  </p>
                  <h1 className="font-display text-2xl font-semibold mt-1 break-words">{found.title}</h1>
                </div>
                <WrittenWork row={found} />
              </>
            )}

            {isOwner && (
              <section className="rounded-2xl p-4 border space-y-4" style={{ background: 'var(--color-surface)', borderColor: 'var(--color-surface-3)' }}>
                <h2 className="font-display text-lg font-semibold">ดาวจากเพื่อน ({feedback.length} คน)</h2>
                {feedback.length === 0 ? (
                  <p className="text-sm text-[var(--color-ink-dim)]">ยังไม่มีเพื่อนให้ดาว ชวนเพื่อนมาลองกันเลย</p>
                ) : (
                  <>
                    <FeedbackSummary list={feedback} />
                    <ul className="space-y-2">
                      {feedback
                        .filter((f) => f.comment)
                        .map((f) => (
                          <li key={f.id} className="rounded-xl px-4 py-2.5 break-words" style={{ background: 'var(--color-surface-2)' }}>
                            💬 {f.comment}
                          </li>
                        ))}
                    </ul>
                  </>
                )}
                {note && (
                  <p role="alert" className="text-sm text-[var(--color-coral)]">
                    {note}
                  </p>
                )}
                {!g && !sure && (
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => navigate(`/studio/edit/${found.id}`)} className={`btn-primary ${BTN}`}>
                      ✏️ แก้ไข
                    </button>
                    <button onClick={() => setSure(true)} className={`btn-ghost ${BTN}`}>
                      ลบผลงานนี้
                    </button>
                  </div>
                )}
                {!g && sure && (
                  <div className="flex flex-wrap gap-2">
                    <p className="w-full text-sm text-[var(--color-coral)]">ดาวและความเห็นจะหายไปด้วย ลบเลยไหม?</p>
                    <button onClick={() => void remove(found.id)} className={`btn-ghost ${BTN}`}>
                      ลบเลย
                    </button>
                    <button onClick={() => setSure(false)} className={`btn-primary ${BTN}`}>
                      ไม่ลบ
                    </button>
                  </div>
                )}
              </section>
            )}
            {!isOwner && rated && (
              <p role="status" className="rounded-xl p-4 text-center" style={{ background: 'rgba(94,234,212,0.12)' }}>
                🌱 เธอให้ดาวผลงานนี้แล้ว ให้ดาวครบทุก 3 ผลงาน กลับไปรับตั๋วเกมที่ตู้เกมได้เลย
              </p>
            )}
            {!isOwner && !rated && g && !played && (
              <p className="rounded-xl p-4 text-center text-sm" style={{ background: 'var(--color-surface)' }}>
                เล่นให้จบ 1 รอบก่อน แล้วช่องให้ดาวจะเปิดตรงนี้
              </p>
            )}
            {!isOwner && !rated && (!g || played) && <RateForm projectId={found.id} me={profile.id} onSent={(f) => {
                  setFeedback((l) => [f, ...l])
                  countWeek('review')
                }} />}
          </>
        )}
      </main>
    </div>
  )
}
