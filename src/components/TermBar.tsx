import { useState } from 'react'
import { useTeacher } from './TeacherGate'
import { teacherSetCurrentTerm } from '../lib/supabase'

/** Suggest the next term after the latest one: 1/2569 → 2/2569 → 1/2570 */
function nextTerm(latest: string | undefined): string {
  if (!latest) return '1/2570'
  const [sem, year] = latest.split('/').map(Number)
  return sem >= 2 ? `1/${year + 1}` : `${sem + 1}/${year}`
}

/**
 * Term picker for teacher pages: choose which ภาคเรียน to view, and manage
 * the current term (the only one students can log in to).
 */
export function TermBar({ note }: { note?: string }) {
  const t = useTeacher()
  const [open, setOpen] = useState(false)
  const [newTerm, setNewTerm] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  if (!t) return null
  if (t.terms.length === 0) {
    return (
      <p className="text-xs rounded-xl px-3 py-2 mt-3" style={{ background: 'rgba(244,185,66,0.12)', color: 'var(--color-gold)' }}>
        ยังไม่ได้แยกข้อมูลตามภาคเรียน — รัน <code>supabase/schema.sql</code> ทั้งไฟล์อีกครั้งเพื่อเปิดใช้ (ตอนนี้แสดงข้อมูลทุกภาคเรียนรวมกัน)
      </p>
    )
  }

  const viewing = t.terms.find((x) => x.term === t.viewTerm)
  const latest = [...t.terms].sort((a, b) => {
    const [sa, ya] = a.term.split('/').map(Number)
    const [sb, yb] = b.term.split('/').map(Number)
    return yb - ya || sb - sa
  })[0]?.term

  const makeCurrent = async (term: string) => {
    if (!t) return
    const ok = window.confirm(
      `ตั้ง ${term} เป็นภาคเรียนปัจจุบัน?\n\n` +
        `• นักเรียนจะเข้าสู่ระบบได้เฉพาะบัญชีของภาคเรียน ${term}\n` +
        `• บัญชีของภาคเรียนอื่นจะเข้าไม่ได้ (ข้อมูลยังอยู่ครบ ครูยังดูได้)\n` +
        `• เปลี่ยนกลับได้ทุกเมื่อ`
    )
    if (!ok) return
    setBusy(true)
    setErr(null)
    try {
      await teacherSetCurrentTerm(t.pin, term)
      await t.reloadTerms()
      t.setViewTerm(term)
      setNewTerm('')
      setOpen(false)
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-sm text-[var(--color-ink-dim)]" htmlFor="term-select">
          📅 ภาคเรียน
        </label>
        <select
          id="term-select"
          value={t.viewTerm ?? ''}
          onChange={(e) => t.setViewTerm(e.target.value)}
          className="input-modern !w-auto !py-1.5 !pr-8 text-sm font-medium"
        >
          {t.terms.map((x) => (
            <option key={x.term} value={x.term}>
              {x.term}
              {x.is_current ? ' (ปัจจุบัน)' : ''} · {x.students} คน
            </option>
          ))}
        </select>
        {viewing && !viewing.is_current && <span className="chip chip-gold">ข้อมูลย้อนหลัง · นักเรียนเข้าเล่นไม่ได้แล้ว</span>}
        {viewing?.is_current && <span className="chip">นักเรียนกำลังใช้งานภาคเรียนนี้</span>}
        <button onClick={() => setOpen((v) => !v)} className="btn-ghost rounded-lg px-3 py-1.5 text-xs">
          ⚙️ จัดการภาคเรียน
        </button>
      </div>
      {note && <p className="text-xs text-[var(--color-ink-faint)] mt-1">{note}</p>}

      {open && (
        <div className="glass rounded-2xl p-4 mt-3 space-y-3 text-sm pop-in">
          <p className="text-[var(--color-ink-dim)]">
            ภาคเรียนปัจจุบันคือ <b className="text-[var(--color-mint)]">{t.currentTerm ?? '—'}</b> — นักเรียนเข้าสู่ระบบได้เฉพาะภาคเรียนนี้ และบัญชีที่ครูเพิ่มใหม่จะอยู่ในภาคเรียนนี้
          </p>
          <div className="flex flex-wrap gap-2">
            {t.terms
              .filter((x) => !x.is_current)
              .map((x) => (
                <button key={x.term} disabled={busy} onClick={() => void makeCurrent(x.term)} className="btn-ghost rounded-lg px-3 py-1.5 text-xs">
                  ตั้ง {x.term} เป็นปัจจุบัน
                </button>
              ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[var(--color-ink-dim)]">เปิดภาคเรียนใหม่</span>
            <input
              value={newTerm}
              onChange={(e) => setNewTerm(e.target.value.trim())}
              placeholder={nextTerm(latest)}
              className="input-modern !w-28 !py-1.5 text-center"
              maxLength={6}
            />
            <button
              disabled={busy}
              onClick={() => void makeCurrent(newTerm || nextTerm(latest))}
              className="btn-primary rounded-lg px-4 py-1.5 text-xs"
            >
              สร้างและตั้งเป็นปัจจุบัน
            </button>
          </div>
          <p className="text-[11px] text-[var(--color-ink-faint)]">รูปแบบ ภาคเรียน/ปีการศึกษา เช่น 1/2570 · ข้อมูลภาคเรียนเก่าไม่ถูกลบ ดูย้อนหลังได้จากตัวเลือกด้านบน</p>
          {err && <p className="text-[var(--color-coral)]">{err}</p>}
        </div>
      )}
    </div>
  )
}
