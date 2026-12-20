import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { AmbientBackground } from '../components/AmbientBackground'
import { useStudent } from '../context/StudentContext'
import { EMPTY_PROJECT_FORM, PROJECT_TYPES, type ProjectFormFields } from '../data/creatorStudioContent'
import type { ProjectRow } from '../lib/classArcade'
import { fetchProject, saveProject } from '../lib/supabase'

type Field = { key: keyof ProjectFormFields; label: string; placeholder: string }
const MAIN: Field[] = [
  { key: 'problem', label: 'ปัญหาที่ผลงานนี้อยากแก้', placeholder: 'เช่น เพื่อนลืมปิดไฟตอนออกจากห้อง' },
  { key: 'goal', label: 'เป้าหมาย', placeholder: 'เช่น ให้ทุกคนปิดไฟครบทุกวันใน 1 สัปดาห์' },
]
const MORE: Field[] = [
  { key: 'algorithm', label: 'ขั้นตอนความคิด (Algorithm)', placeholder: 'ทำอะไรก่อนหลัง ตัดสินใจอย่างไร' },
  { key: 'flowchart', label: 'ผังงาน (Flowchart)', placeholder: 'START → ... → END' },
  { key: 'codeNotes', label: 'โค้ดที่ใช้ (Code)', placeholder: 'ใช้คำสั่งอะไรบ้าง' },
  { key: 'testNotes', label: 'ผลการทดสอบ (Test)', placeholder: 'ลองแล้วเจออะไร' },
  { key: 'debugNotes', label: 'การแก้ไข (Debug)', placeholder: 'แก้ปัญหาที่เจออย่างไร' },
  { key: 'improveNotes', label: 'สิ่งที่จะปรับปรุงต่อ', placeholder: 'อยากทำอะไรเพิ่ม' },
  { key: 'reflection', label: 'สะท้อนคิด', placeholder: 'ได้เรียนรู้อะไรจากผลงานนี้' },
]
const DRAFT_KEY = 'studioDraft'

/** Write a project, or edit one at /studio/edit/:projectId. A new one is kept as a draft while typing. */
export default function NewProject() {
  const { profile, saveDraft } = useStudent()
  const { projectId } = useParams()
  const navigate = useNavigate()
  const isNew = !projectId
  const me = profile?.id
  const [form, setForm] = useState<ProjectFormFields>(() => ({ ...EMPTY_PROJECT_FORM, ...(isNew ? (profile?.drafts?.[DRAFT_KEY] as Partial<ProjectFormFields> | undefined) : {}) }))
  const [ready, setReady] = useState(isNew)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!projectId) return
    fetchProject(projectId)
      .then((row) => {
        const p = row as ProjectRow | null
        if (!p || p.student_id !== me) return setError('ไม่พบผลงานนี้')
        setForm({
          title: p.title,
          projectType: p.project_type,
          problem: p.problem ?? '',
          goal: p.goal ?? '',
          algorithm: p.algorithm ?? '',
          flowchart: p.flowchart ?? '',
          codeNotes: p.code_notes ?? '',
          testNotes: p.test_notes ?? '',
          debugNotes: p.debug_notes ?? '',
          improveNotes: p.improve_notes ?? '',
          reflection: p.reflection ?? '',
        })
        setReady(true)
      })
      .catch(() => setError('ตอนนี้ต่ออินเทอร์เน็ตไม่ได้ ลองเปิดหน้านี้ใหม่อีกครั้งนะ'))
  }, [projectId, me])

  // Draft: saved 1 second after the last key, and at once when leaving the page.
  // `unsaved` holds the words that are not in the draft yet.
  const unsaved = useRef<ProjectFormFields | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const keep = useRef(() => {})
  useEffect(() => {
    keep.current = () => {
      clearTimeout(timer.current)
      if (unsaved.current) saveDraft(DRAFT_KEY, unsaved.current)
      unsaved.current = null
    }
  })
  useEffect(() => () => keep.current(), [])

  if (!profile) return null

  const set = (key: keyof ProjectFormFields, value: string) => {
    const next = { ...form, [key]: value }
    setForm(next)
    if (!isNew) return
    unsaved.current = next
    clearTimeout(timer.current)
    timer.current = setTimeout(() => keep.current(), 1000)
  }
  const missing = !form.title.trim() ? 'ตั้งชื่อผลงานก่อนนะ' : form.problem.trim().length <= 3 ? 'เขียนปัญหาสั้นๆ 1 ประโยค' : form.goal.trim().length <= 3 ? 'เขียนเป้าหมายสั้นๆ 1 ประโยค' : null

  const handleSave = async () => {
    if (missing || saving) return
    setSaving(true)
    setError(null)
    const id = projectId ?? crypto.randomUUID()
    try {
      await saveProject({
        id,
        student_id: profile.id,
        project_type: form.projectType,
        title: form.title.trim(),
        problem: form.problem,
        goal: form.goal,
        algorithm: form.algorithm,
        flowchart: form.flowchart,
        code_notes: form.codeNotes,
        test_notes: form.testNotes,
        debug_notes: form.debugNotes,
        improve_notes: form.improveNotes,
        reflection: form.reflection,
        updated_at: new Date().toISOString(),
      })
      if (isNew) {
        clearTimeout(timer.current)
        unsaved.current = null
        saveDraft(DRAFT_KEY, null)
      }
      navigate(`/studio/project/${id}`, { replace: true })
    } catch {
      setError('บันทึกไม่สำเร็จ ข้อความยังอยู่ครบ ลองกดอีกครั้งนะ')
      setSaving(false)
    }
  }
  const field = (f: Field) => (
    <label key={f.key} className="block">
      <span className="block text-sm mb-1.5">{f.label}</span>
      <textarea value={form[f.key]} onChange={(e) => set(f.key, e.target.value)} placeholder={f.placeholder} rows={3} className="input-modern text-base" />
    </label>
  )

  return (
    <div className="min-h-screen eco-grid-bg pb-16 relative">
      <AmbientBackground />
      <main className="max-w-2xl mx-auto px-5 pt-4 space-y-4 relative z-10">
        <button onClick={() => navigate('/studio')} className="text-[var(--color-ink-dim)] hover:text-[var(--color-ink)] text-sm">
          ← ตู้เกมของห้อง
        </button>
        <div>
          <h1 className="font-display text-2xl font-semibold">{isNew ? 'เขียนผลงานใหม่' : 'แก้ไขผลงาน'}</h1>
          {isNew && <p className="text-sm text-[var(--color-ink-dim)] mt-1">ระบบเก็บร่างให้เอง กลับมาเขียนต่อได้ ส่วนเกมจาก M5 และ M7 กดส่งที่หน้าตู้เกมได้เลย ไม่ต้องเขียนใหม่</p>}
        </div>
        {ready && (
          <>
            <div role="group" aria-label="ประเภทผลงาน" className="flex flex-wrap gap-2">
              {PROJECT_TYPES.map((t) => (
                <button
                  key={t.id}
                  aria-pressed={form.projectType === t.id}
                  onClick={() => set('projectType', t.id)}
                  className="rounded-full px-4 min-h-11 text-sm border"
                  style={{
                    borderColor: form.projectType === t.id ? 'var(--color-mint)' : 'var(--color-surface-3)',
                    background: form.projectType === t.id ? 'rgba(94,234,212,0.15)' : 'var(--color-surface-2)',
                  }}
                >
                  {t.icon} {t.label}
                </button>
              ))}
            </div>
            <label className="block">
              <span className="block text-sm mb-1.5">ชื่อผลงาน</span>
              <input value={form.title} maxLength={60} onChange={(e) => set('title', e.target.value)} placeholder="เช่น ห้องเราไม่ลืมปิดไฟ" className="input-modern text-base" />
            </label>
            {MAIN.map(field)}
            <details className="rounded-2xl border p-4" style={{ borderColor: 'var(--color-surface-3)' }}>
              <summary className="cursor-pointer font-semibold">เล่าเพิ่มเติม (ไม่บังคับ)</summary>
              <div className="space-y-4 mt-4">{MORE.map(field)}</div>
            </details>
          </>
        )}
        {error && (
          <p role="alert" className="text-[var(--color-coral)]">
            {error}
          </p>
        )}
        {ready && (
          <button onClick={handleSave} disabled={!!missing || saving} className="btn-primary w-full rounded-xl py-3 font-display font-semibold">
            {saving ? 'กำลังบันทึก...' : (missing ?? (isNew ? 'ส่งให้เพื่อนดู' : 'บันทึกการแก้ไข'))}
          </button>
        )}
      </main>
    </div>
  )
}
