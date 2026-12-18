import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { TeacherLockButton, useTeacher } from '../components/TeacherGate'
import { TermBar } from '../components/TermBar'
import {
  fetchStudents,
  supabaseEnabled,
  teacherDeleteAccount,
  teacherListAccounts,
  teacherResetPassword,
  teacherResetProgress,
  teacherSetPin,
  teacherUpsertAccounts,
  type AccountInput,
  type AccountRow,
  type AccountUpsertResult,
} from '../lib/supabase'

function randomPassword(): string {
  // 6 digits — easy for M.2 students to type, never starts with 0 (Excel drops it)
  const buf = new Uint32Array(1)
  crypto.getRandomValues(buf)
  return String(100000 + (buf[0] % 900000))
}

interface ParsedRow extends AccountInput {
  line: number
  generated: boolean
  problem?: string
}

function parseRoster(text: string, defaultClass: string, autoPw: boolean, existingNos: Set<string>): ParsedRow[] {
  const out: ParsedRow[] = []
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim()
    if (!line) return
    const cols = (line.includes('\t') ? line.split('\t') : line.split(',')).map((c) => c.trim())
    // skip a header row copied from Excel
    if (i === 0 && /เลข|รหัส|ชื่อ|student|name/i.test(cols[0]) && !/\d/.test(cols[0])) return
    const [studentNo = '', name = '', cls = '', pw = ''] = cols
    let password = pw
    let generated = false
    // existing account + blank password = keep the current password
    if (!password && autoPw && !existingNos.has(studentNo.replace(/\s/g, ''))) {
      password = randomPassword()
      generated = true
    }
    const row: ParsedRow = {
      line: i + 1,
      student_no: studentNo.replace(/\s/g, ''),
      name: name.replace(/\s+/g, ' '),
      class_name: cls || defaultClass,
      password,
      generated,
    }
    if (!row.student_no) row.problem = 'ไม่มีเลขประจำตัว'
    else if (!row.name) row.problem = 'ไม่มีชื่อ'
    else if (row.password && row.password.length < 4) row.problem = 'รหัสผ่านสั้นกว่า 4 ตัว'
    out.push(row)
  })
  return out
}

function printCards(rows: { student_no: string; name: string; class_name: string; password: string }[]) {
  const w = window.open('', '_blank')
  if (!w) {
    alert('เบราว์เซอร์บล็อกหน้าต่างใหม่ — อนุญาต pop-up แล้วลองอีกครั้ง')
    return
  }
  const url = window.location.origin + window.location.pathname
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
  w.document.write(`<!doctype html><html lang="th"><head><meta charset="utf-8"><title>บัตรเข้าสู่ระบบ Coding for Green Life</title>
<link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700&display=swap" rel="stylesheet">
<style>
body{font-family:Sarabun,sans-serif;margin:12mm;color:#0D1F1C}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:6mm}
.card{border:1.5px dashed #3FA88F;border-radius:4mm;padding:5mm;break-inside:avoid}
.t{font-size:11pt;color:#3FA88F;font-weight:700}.n{font-size:13pt;font-weight:600;margin:1mm 0 3mm}
.row{display:flex;justify-content:space-between;font-size:12pt;margin:1mm 0}.v{font-family:monospace;font-size:15pt;font-weight:700;letter-spacing:1px}
.u{font-size:9pt;color:#555;margin-top:3mm;word-break:break-all}
@media print{.noprint{display:none}}
</style></head><body>
<p class="noprint"><button onclick="window.print()" style="font-size:14pt;padding:6px 16px">🖨 พิมพ์</button> ตัดตามเส้นประแล้วแจกนักเรียน</p>
<div class="grid">${rows
    .map(
      (r) => `<div class="card"><div class="t">🌏 Coding for Green Life</div><div class="n">${esc(r.name)} · ${esc(r.class_name)}</div>
<div class="row"><span>เลขประจำตัว</span><span class="v">${esc(r.student_no)}</span></div>
<div class="row"><span>รหัสผ่าน</span><span class="v">${esc(r.password)}</span></div>
<div class="u">เข้าเล่นที่ ${esc(url)} · เก็บรหัสเป็นความลับ ห้ามบอกเพื่อน</div></div>`
    )
    .join('')}</div></body></html>`)
  w.document.close()
}

function downloadCredentialsCsv(rows: { student_no: string; name: string; class_name: string; password: string }[]) {
  const csv = [['เลขประจำตัว', 'ชื่อ-สกุล', 'ชั้น', 'รหัสผ่าน'], ...rows.map((r) => [r.student_no, r.name, r.class_name, r.password])]
    .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
    .join('\n')
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'cgl_student_passwords.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}

const STATUS_TEXT: Record<AccountUpsertResult['out_status'], { text: string; color: string }> = {
  created: { text: 'สร้างใหม่', color: 'var(--color-mint)' },
  linked: { text: 'ผูกกับข้อมูลเดิม (ความคืบหน้ายังอยู่)', color: 'var(--color-gold)' },
  updated: { text: 'อัปเดต', color: 'var(--color-ink)' },
  error_missing_fields: { text: 'ข้อมูลไม่ครบ', color: 'var(--color-coral)' },
  error_password: { text: 'ต้องมีรหัสผ่าน', color: 'var(--color-coral)' },
}

// ---------------------------------------------------------------------------
export default function TeacherAccounts() {
  const navigate = useNavigate()
  const teacher = useTeacher()
  const pin = teacher?.pin ?? ''
  const viewTerm = teacher?.viewTerm ?? null
  const currentTerm = teacher?.currentTerm ?? null
  // accounts can only be added/changed in the current term; older terms are read-only
  const editable = !teacher?.terms.length || viewTerm === currentTerm
  const [accounts, setAccounts] = useState<AccountRow[]>([])
  const [unlinked, setUnlinked] = useState<{ id: string; name: string; class_name: string }[]>([])
  const [loadErr, setLoadErr] = useState<string | null>(null)

  const [rosterText, setRosterText] = useState('')
  const [defaultClass, setDefaultClass] = useState('ม.2/')
  const [autoPw, setAutoPw] = useState(true)
  const [saving, setSaving] = useState(false)
  const [results, setResults] = useState<AccountUpsertResult[] | null>(null)
  const [issued, setIssued] = useState<{ student_no: string; name: string; class_name: string; password: string }[]>([])
  const [search, setSearch] = useState('')

  const existingNos = useMemo(() => new Set(accounts.map((a) => a.student_no)), [accounts])
  const parsed = useMemo(() => parseRoster(rosterText, defaultClass.trim(), autoPw, existingNos), [rosterText, defaultClass, autoPw, existingNos])
  const parsedOk = parsed.filter((r) => !r.problem)
  const dupNos = useMemo(() => {
    const seen = new Map<string, number>()
    parsed.forEach((r) => seen.set(r.student_no, (seen.get(r.student_no) ?? 0) + 1))
    return new Set([...seen.entries()].filter(([, n]) => n > 1).map(([k]) => k))
  }, [parsed])

  const reload = async (p: string) => {
    setLoadErr(null)
    try {
      const [acc, students] = await Promise.all([teacherListAccounts(p, viewTerm), fetchStudents(viewTerm)])
      setAccounts(acc)
      const linkedIds = new Set(acc.map((a) => a.student_id))
      setUnlinked((students as { id: string; name: string; class_name: string }[]).filter((s) => !linkedIds.has(s.id)))
    } catch (e) {
      const msg = (e as Error).message
      if (msg.includes('PIN')) teacher?.lock()
      setLoadErr(msg)
    }
  }

  useEffect(() => {
    if (pin) void reload(pin)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin, viewTerm])

  if (!supabaseEnabled) {
    return <p className="p-8 text-center text-[var(--color-ink-dim)]">ต้องเชื่อมต่อ Supabase ก่อนจึงจะจัดการบัญชีนักเรียนได้</p>
  }

  const header = (
    <header className="border-b border-white/5 px-6 py-5">
      <div className="flex items-center justify-between mb-3">
        <button onClick={() => navigate('/teacher')} className="btn-ghost rounded-full px-3 py-1.5 text-xs">
          ← Teacher Dashboard
        </button>
        <TeacherLockButton />
      </div>
      <p className="text-xs tracking-wide text-[var(--color-mint)]">STUDENT ACCOUNTS</p>
      <h1 className="font-display text-2xl font-semibold mt-1">จัดการบัญชีนักเรียน</h1>
      <p className="text-sm text-[var(--color-ink-dim)] mt-1">นักเรียนเข้าสู่ระบบด้วยเลขประจำตัว + รหัสผ่านที่ครูกำหนด แล้วเล่นต่อได้ทุกเครื่อง</p>
      <TermBar note={editable ? `บัญชีที่เพิ่มในหน้านี้จะอยู่ในภาคเรียน ${currentTerm ?? 'ปัจจุบัน'}` : `กำลังดูบัญชีย้อนหลังของ ${viewTerm} (แก้ไขไม่ได้) — เลือก ${currentTerm} เพื่อเพิ่มหรือรีเซ็ตรหัส`} />
    </header>
  )

  const saveRoster = async () => {
    if (parsedOk.length === 0 || dupNos.size > 0) return
    setSaving(true)
    try {
      const res = await teacherUpsertAccounts(pin, parsedOk.map(({ student_no, name, class_name, password }) => ({ student_no, name, class_name, password })))
      setResults(res)
      const okNos = new Set(res.filter((r) => !r.out_status.startsWith('error')).map((r) => r.out_student_no))
      setIssued(parsedOk.filter((r) => okNos.has(r.student_no) && r.password).map(({ student_no, name, class_name, password }) => ({ student_no, name, class_name, password })))
      setRosterText('')
      await reload(pin)
      await teacher?.reloadTerms()
    } catch (e) {
      alert((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const resetOne = async (a: AccountRow) => {
    const typed = window.prompt(`ตั้งรหัสผ่านใหม่ให้ ${a.name} (${a.student_no})\nเว้นว่าง = สุ่มให้ 6 หลัก`, '')
    if (typed === null) return
    const pw = typed.trim() || randomPassword()
    if (pw.length < 4) return alert('รหัสผ่านต้องมีอย่างน้อย 4 ตัว')
    try {
      await teacherResetPassword(pin, a.student_no, pw)
      setIssued([{ student_no: a.student_no, name: a.name, class_name: a.class_name, password: pw }])
      setResults(null)
      await reload(pin)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      alert((e as Error).message)
    }
  }

  const resetProgressOne = async (a: AccountRow) => {
    const ok = window.confirm(
      `ล้างความคืบหน้าทั้งหมดของ ${a.name} (${a.student_no})?\n\n` +
        'จะลบ: ผลภารกิจ คะแนน Pre/Post-test คำตอบสะท้อนคิด ผลงาน ตั๋วเกม XP และเหรียญตรา\n' +
        'ไม่ลบ: บัญชีและรหัสผ่าน (นักเรียนเข้าใช้ได้ตามเดิม เริ่มจากศูนย์)\n\n' +
        'ย้อนกลับไม่ได้ — ถ้าเครื่องไหนยังล็อกอินบัญชีนี้อยู่ ให้กดออกจากระบบก่อน',
    )
    if (!ok) return
    try {
      await teacherResetProgress(pin, a.student_no)
      alert(`ล้างความคืบหน้าของ ${a.name} เรียบร้อยแล้ว`)
    } catch (e) {
      alert((e as Error).message)
    }
  }

  const deleteOne = async (a: AccountRow) => {
    if (!window.confirm(`ลบบัญชีเข้าสู่ระบบของ ${a.name}?\n(ความคืบหน้าในเกมยังอยู่ สร้างบัญชีใหม่ด้วยชื่อเดิมจะผูกกลับได้)`)) return
    try {
      await teacherDeleteAccount(pin, a.student_no)
      await reload(pin)
    } catch (e) {
      alert((e as Error).message)
    }
  }

  const prefillUnlinked = () => {
    const lines = unlinked.map((s) => `\t${s.name}\t${s.class_name}\t`).join('\n')
    setRosterText((t) => (t ? t + '\n' : '') + lines)
  }

  const shown = accounts.filter((a) => !search || a.name.includes(search) || a.student_no.includes(search) || a.class_name.includes(search))

  return (
    <div className="min-h-screen pb-16">
      {header}
      <main className="max-w-5xl mx-auto px-6 mt-6 space-y-6">
        {loadErr && <p className="text-sm text-[var(--color-coral)]">{loadErr}</p>}

        {/* Credentials just issued */}
        {issued.length > 0 && (
          <section className="rounded-2xl p-5 border-2 space-y-3" style={{ borderColor: 'var(--color-gold)', background: 'rgba(244,185,66,0.08)' }}>
            <p className="font-display font-semibold">🔑 รหัสผ่านที่เพิ่งตั้ง ({issued.length} คน)</p>
            <p className="text-xs text-[var(--color-ink-dim)]">
              ระบบเก็บรหัสผ่านแบบเข้ารหัส <b>จะดูย้อนหลังไม่ได้</b> — พิมพ์บัตรหรือดาวน์โหลดเก็บไว้ตอนนี้ (ถ้าหายให้รีเซ็ตใหม่ได้)
            </p>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => printCards(issued)} className="btn-gold rounded-lg px-4 py-2 text-sm">
                🖨 พิมพ์บัตรแจกนักเรียน
              </button>
              <button onClick={() => downloadCredentialsCsv(issued)} className="btn-ghost rounded-lg px-4 py-2 text-sm">
                ⬇ ดาวน์โหลด CSV
              </button>
              <button onClick={() => setIssued([])} className="btn-ghost rounded-lg px-4 py-2 text-sm">
                ซ่อน
              </button>
            </div>
            <div className="max-h-60 overflow-y-auto rounded-lg" style={{ background: 'var(--color-surface)' }}>
              <table className="w-full text-sm">
                <tbody>
                  {issued.map((r) => (
                    <tr key={r.student_no} className="border-b border-white/5">
                      <td className="px-3 py-1.5 font-mono">{r.student_no}</td>
                      <td className="px-3 py-1.5">{r.name}</td>
                      <td className="px-3 py-1.5 text-[var(--color-ink-dim)]">{r.class_name}</td>
                      <td className="px-3 py-1.5 font-mono text-[var(--color-gold)]">{r.password}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {results && (
          <section className="rounded-2xl p-4 glass text-sm space-y-1">
            <p className="font-medium mb-1">ผลการบันทึก</p>
            {results.map((r, i) => (
              <p key={i}>
                <span className="font-mono">{r.out_student_no}</span> {r.out_name} —{' '}
                <span style={{ color: STATUS_TEXT[r.out_status]?.color }}>{STATUS_TEXT[r.out_status]?.text ?? r.out_status}</span>
              </p>
            ))}
          </section>
        )}

        {/* Bulk add (current term only) */}
        {editable && (
        <section className="rounded-2xl p-5 glass space-y-3">
          <p className="font-display font-semibold">➕ เพิ่ม/อัปเดตนักเรียน{currentTerm ? ` ภาคเรียน ${currentTerm}` : ''} (วางจาก Excel ได้ทั้งห้อง)</p>
          <ol className="text-xs text-[var(--color-ink-dim)] list-decimal pl-5 space-y-0.5">
            <li>
              ใน Excel เรียงคอลัมน์: <b>เลขประจำตัว | ชื่อ-สกุล | ชั้น | รหัสผ่าน</b> (ชั้นและรหัสผ่านเว้นว่างได้)
            </li>
            <li>คลุมเลือกทั้งหมด → คัดลอก (Ctrl+C) → วางในช่องด้านล่าง (Ctrl+V)</li>
            <li>ถ้าเว้นรหัสผ่านไว้ ระบบจะสุ่มเลข 6 หลักให้ · นักเรียนที่เคยเล่นแล้ว (ชื่อตรงกัน) จะผูกกับความคืบหน้าเดิมอัตโนมัติ</li>
          </ol>
          <textarea
            value={rosterText}
            onChange={(e) => {
              setRosterText(e.target.value)
              setResults(null)
            }}
            rows={7}
            placeholder={'12345\tด.ช.รักษ์ โลกดี\tม.2/3\t\n12346\tด.ญ.ใบไม้ สีเขียว\tม.2/3\t'}
            className="input-modern font-mono text-xs"
          />
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <label className="flex items-center gap-2">
              ชั้นเริ่มต้น
              <input value={defaultClass} onChange={(e) => setDefaultClass(e.target.value)} className="input-modern !w-28 !py-1.5" />
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={autoPw} onChange={(e) => setAutoPw(e.target.checked)} />
              สุ่มรหัสผ่านให้ช่องที่ว่าง
            </label>
            {unlinked.length > 0 && (
              <button onClick={prefillUnlinked} className="btn-ghost rounded-lg px-3 py-1.5 text-xs">
                ดึงรายชื่อนักเรียนเดิมที่ยังไม่มีบัญชี ({unlinked.length})
              </button>
            )}
          </div>

          {parsed.length > 0 && (
            <div className="rounded-lg overflow-hidden" style={{ background: 'var(--color-surface)' }}>
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-left text-[var(--color-ink-dim)] border-b border-white/5">
                    <th className="px-3 py-2">เลขประจำตัว</th>
                    <th className="px-3 py-2">ชื่อ-สกุล</th>
                    <th className="px-3 py-2">ชั้น</th>
                    <th className="px-3 py-2">รหัสผ่าน</th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {parsed.map((r) => {
                    const exists = accounts.some((a) => a.student_no === r.student_no)
                    const dup = dupNos.has(r.student_no)
                    return (
                      <tr key={r.line} className="border-b border-white/5">
                        <td className="px-3 py-1.5 font-mono">{r.student_no || '—'}</td>
                        <td className="px-3 py-1.5">{r.name || '—'}</td>
                        <td className="px-3 py-1.5">{r.class_name}</td>
                        <td className="px-3 py-1.5 font-mono">{r.password ? (r.generated ? `${r.password} (สุ่ม)` : r.password) : exists ? '(คงเดิม)' : '—'}</td>
                        <td className="px-3 py-1.5" style={{ color: r.problem || dup ? 'var(--color-coral)' : exists ? 'var(--color-gold)' : 'var(--color-mint)' }}>
                          {r.problem ?? (dup ? 'เลขซ้ำในรายการ' : exists ? 'มีบัญชีแล้ว → อัปเดต' : 'ใหม่')}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          <button onClick={() => void saveRoster()} disabled={saving || parsedOk.length === 0 || dupNos.size > 0} className="btn-primary rounded-xl px-6 py-3">
            {saving ? 'กำลังบันทึก...' : `บันทึก ${parsedOk.length} บัญชี`}
          </button>
        </section>
        )}

        {/* Account list */}
        <section className="rounded-2xl p-5 glass space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-display font-semibold">
              👥 บัญชีทั้งหมด{viewTerm ? ` ภาคเรียน ${viewTerm}` : ''} ({accounts.length})
            </p>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="ค้นหาชื่อ / เลขประจำตัว / ชั้น" className="input-modern !w-64 !py-2 text-sm" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-[var(--color-ink-dim)] border-b border-white/5">
                  <th className="px-3 py-2">เลขประจำตัว</th>
                  <th className="px-3 py-2">ชื่อ-สกุล</th>
                  <th className="px-3 py-2">ชั้น</th>
                  <th className="px-3 py-2">เข้าใช้ล่าสุด</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((a) => (
                  <tr key={a.student_no} className="border-b border-white/5">
                    <td className="px-3 py-2 font-mono">{a.student_no}</td>
                    <td className="px-3 py-2">
                      {a.name} {a.locked && <span className="chip chip-coral ml-1">ถูกพัก (ใส่รหัสผิด)</span>}
                    </td>
                    <td className="px-3 py-2 text-[var(--color-ink-dim)]">{a.class_name}</td>
                    <td className="px-3 py-2 text-xs text-[var(--color-ink-dim)]">
                      {a.last_login_at ? new Date(a.last_login_at).toLocaleString('th-TH', { dateStyle: 'short', timeStyle: 'short' }) : 'ยังไม่เคยเข้า'}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      {editable && (<>
                      <button onClick={() => void resetOne(a)} className="btn-ghost rounded-lg px-2.5 py-1 text-xs mr-1.5">
                        รีเซ็ตรหัส
                      </button>
                      <button onClick={() => void resetProgressOne(a)} className="btn-ghost rounded-lg px-2.5 py-1 text-xs mr-1.5">
                        ล้างความคืบหน้า
                      </button>
                      <button onClick={() => void deleteOne(a)} className="rounded-lg px-2.5 py-1 text-xs" style={{ color: 'var(--color-coral)' }}>
                        ลบบัญชี
                      </button>
                      </>)}
                    </td>
                  </tr>
                ))}
                {shown.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-[var(--color-ink-faint)]">
                      ยังไม่มีบัญชี — เพิ่มรายชื่อด้านบน
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl p-5 glass text-sm space-y-2">
          <p className="font-display font-semibold">🔁 เปลี่ยน PIN ครู</p>
          <button
            onClick={async () => {
              const np = window.prompt('PIN ใหม่ (อย่างน้อย 6 ตัว)')
              if (!np) return
              try {
                await teacherSetPin(pin, np)
                teacher?.updatePin(np)
                alert('เปลี่ยน PIN แล้ว')
              } catch (e) {
                alert((e as Error).message)
              }
            }}
            className="btn-ghost rounded-lg px-4 py-2 text-sm"
          >
            เปลี่ยน PIN
          </button>
          <button
            onClick={() => teacher?.lock()}
            className="btn-ghost rounded-lg px-4 py-2 text-sm ml-2"
          >
            ล็อกหน้านี้
          </button>
        </section>
      </main>
    </div>
  )
}
