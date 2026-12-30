import { useEffect, useState } from 'react'
import { todayKey } from '../data/greenHabits'
import { classNames } from '../lib/classBoard'
import { fluent } from '../lib/fluent'
import { NEWS_PICS } from '../lib/news'
import { fetchNews, teacherDeleteNews, teacherPostNews, type NewsRow } from '../lib/supabase'

const field = { background: 'var(--color-surface-2)', border: '1px solid var(--color-surface-3)' }
const inDays = (n: number) => todayKey(new Date(Date.now() + n * 864e5))

/** Teacher dashboard: write a short message that shows on the students' map page. */
export function TeacherNews({ classes }: { classes: string[] }) {
  const [rows, setRows] = useState<NewsRow[] | null | undefined>(undefined)
  const [body, setBody] = useState('')
  const [pic, setPic] = useState(NEWS_PICS[0])
  const [to, setTo] = useState('')
  const [until, setUntil] = useState(inDays(7))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = () =>
    fetchNews()
      .then(setRows)
      .catch((e) => setError(String(e?.message ?? e)))
  useEffect(() => {
    void load()
  }, [])

  const post = async () => {
    if (!body.trim()) return
    setBusy(true)
    setError(null)
    try {
      await teacherPostNews({ body: body.trim(), pic, class_name: to || null, until: until || null })
      setBody('')
      await load()
    } catch (e) {
      setError(String((e as Error)?.message ?? e))
    } finally {
      setBusy(false)
    }
  }
  const remove = async (id: number) => {
    if (!window.confirm('ลบข่าวนี้? นักเรียนจะไม่เห็นอีก')) return
    try {
      await teacherDeleteNews(id)
      await load()
    } catch (e) {
      setError(String((e as Error)?.message ?? e))
    }
  }

  const today = todayKey()
  return (
    <section className="rounded-2xl p-5 border border-[var(--color-surface-3)] space-y-3" style={{ background: 'var(--color-surface)' }}>
      <div>
        <h2 className="font-display text-lg font-semibold flex items-center gap-2">
          <img src={fluent('megaphone')} alt="" className="w-8 h-8" /> ข่าวจากครู
        </h2>
        <p className="text-xs text-[var(--color-ink-dim)]">ข้อความจะขึ้นบนหน้าแผนที่ของนักเรียน เช่น ชมห้องที่ต้นไม้โตเร็ว ประกาศฮีโร่ประจำสัปดาห์ หรือนัดหมาย</p>
      </div>
      {rows === null ? (
        <p className="rounded-xl p-3 text-sm" style={{ background: 'rgba(244,185,66,0.12)' }}>
          ⚙️ ต้องเพิ่มตารางข่าวในฐานข้อมูลก่อน 1 ครั้ง: เปิด Supabase → SQL Editor แล้วรันส่วน “news from the teacher” ท้ายไฟล์ supabase/schema.sql
        </p>
      ) : (
        <>
          <textarea
            value={body}
            maxLength={300}
            rows={3}
            onChange={(e) => setBody(e.target.value)}
            placeholder="เช่น 🎉 ฮีโร่ประจำสัปดาห์: ม.2/3 ต้นไม้โตเร็วที่สุด! / พรุ่งนี้มีกิจกรรมเก็บขยะรอบโรงเรียน"
            aria-label="ข้อความข่าว"
            className="w-full rounded-xl px-3 py-2 text-sm"
            style={field}
          />
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="รูปประกอบ">
            {NEWS_PICS.map((p) => (
              <button key={p} onClick={() => setPic(p)} aria-pressed={pic === p} className="rounded-lg p-1 border-2" style={{ borderColor: pic === p ? 'var(--color-gold)' : 'transparent' }}>
                <img src={fluent(p)} alt={p} className="w-8 h-8" />
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-3 text-sm">
            <label className="flex flex-col gap-1">
              ส่งถึง
              <select value={to} onChange={(e) => setTo(e.target.value)} className="rounded-lg px-2 min-h-10" style={field}>
                <option value="">ทุกห้อง</option>
                {classNames(classes).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              แสดงถึงวันที่
              <input type="date" value={until} min={today} onChange={(e) => setUntil(e.target.value)} className="rounded-lg px-2 min-h-10" style={field} />
            </label>
            <button onClick={() => void post()} disabled={busy || !body.trim()} className="btn-gold rounded-xl px-5 min-h-10 font-semibold disabled:opacity-50">
              {busy ? 'กำลังส่ง...' : '📣 ประกาศ'}
            </button>
          </div>
          {rows && rows.length > 0 && (
            <ul className="space-y-1.5 pt-1">
              {rows.map((n) => {
                const over = !!n.until && n.until < today
                return (
                  <li key={n.id} className={`flex items-start gap-2 rounded-xl px-3 py-2 text-sm ${over ? 'opacity-50' : ''}`} style={{ background: 'var(--color-surface-2)' }}>
                    <img src={fluent(n.pic)} alt="" className="w-7 h-7 shrink-0" />
                    <span className="flex-1 min-w-0 break-words whitespace-pre-line">
                      {n.body}
                      <span className="block text-xs text-[var(--color-ink-dim)]">
                        {n.class_name ?? 'ทุกห้อง'} · {over ? 'หมดเวลาแล้ว' : n.until ? `แสดงถึง ${n.until}` : 'แสดงจนกว่าจะลบ'}
                      </span>
                    </span>
                    <button onClick={() => void remove(n.id)} className="text-xs text-[var(--color-coral)] shrink-0 min-h-8 px-2">
                      ลบ
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
      {error && <p className="text-sm text-[var(--color-coral)]">ส่งไม่สำเร็จ: {error}</p>}
    </section>
  )
}
