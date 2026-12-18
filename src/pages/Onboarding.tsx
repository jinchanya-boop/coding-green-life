import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStudent } from '../context/StudentContext'
import { Avatar, AVATARS } from '../components/Avatar'
import { AmbientBackground } from '../components/AmbientBackground'
import { supabaseEnabled } from '../lib/supabase'
import type { AvatarId } from '../types'

const ERROR_TEXT: Record<string, string> = {
  invalid: 'เลขประจำตัวหรือรหัสผ่านไม่ถูกต้อง ลองตรวจสอบอีกครั้ง',
  offline: 'เชื่อมต่ออินเทอร์เน็ตไม่ได้ ตรวจสอบ Wi-Fi แล้วลองใหม่',
  not_setup: 'ระบบบัญชียังไม่พร้อมใช้งาน — แจ้งครูผู้สอน',
}

export default function Onboarding() {
  const { createProfile, loginWithPassword } = useStudent()
  const navigate = useNavigate()

  const [studentNo, setStudentNo] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // demo mode (no Supabase)
  const [name, setName] = useState('')
  const [className, setClassName] = useState('')
  const [avatar, setAvatar] = useState<AvatarId>('fern')

  const canLogin = studentNo.trim().length >= 1 && password.length >= 1

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault()
    if (!canLogin || busy) return
    setBusy(true)
    setError(null)
    const res = await loginWithPassword(studentNo, password)
    if (res.status === 'ok') {
      navigate('/world')
      return
    }
    if (res.status === 'archived') {
      setError(`บัญชีนี้เป็นของภาคเรียน ${res.term ?? ''} ซึ่งปิดแล้ว — ภาคเรียนนี้ (${res.current ?? ''}) ให้ขอเลขประจำตัวและรหัสผ่านใหม่จากครู`)
    } else if (res.status === 'locked') {
      const mins = res.until ? Math.max(1, Math.ceil((Date.parse(res.until) - Date.now()) / 60000)) : 5
      setError(`ใส่รหัสผิดหลายครั้ง บัญชีถูกพักไว้ชั่วคราว ลองใหม่ใน ${mins} นาที หรือให้ครูรีเซ็ตรหัสผ่าน`)
    } else {
      setError(ERROR_TEXT[res.status] ?? ERROR_TEXT.invalid)
    }
    setBusy(false)
  }

  const handleDemo = async (e: FormEvent) => {
    e.preventDefault()
    if (name.trim().length < 2 || !className.trim()) return
    await createProfile(name, className, avatar)
    navigate('/world')
  }

  return (
    <div className="min-h-screen eco-grid-bg flex items-center justify-center px-6 py-12 relative">
      <AmbientBackground />
      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-7 pop-in">
          <div className="text-5xl mb-3 float-y" aria-hidden>
            🌏
          </div>
          <p className="chip mb-3">GREEN CITY HEROES · ม.2</p>
          <h1 className="font-display text-4xl font-bold leading-tight text-white">
            Coding <span className="text-gradient">for</span> Green Life
          </h1>
          <p className="text-[var(--color-ink-dim)] text-sm mt-3">เขียนโค้ดเป็น · มีวินัย · รักษ์โลก — พร้อมเป็นฮีโร่กอบกู้เมืองหรือยัง?</p>
          <div className="flex justify-center gap-2 mt-4 flex-wrap">
            <span className="chip">🧠 Computational Thinking</span>
            <span className="chip chip-gold">⏰ วินัย</span>
            <span className="chip" style={{ color: '#A7F3D0' }}>
              ♻️ รักษ์โลก
            </span>
          </div>
        </div>

        {supabaseEnabled ? (
          <form onSubmit={handleLogin} className="glass-strong rounded-3xl p-6 space-y-4 pop-in">
            <div>
              <p className="font-display text-lg font-semibold">เข้าสู่ระบบ</p>
              <p className="text-xs text-[var(--color-ink-dim)]">ใช้เลขประจำตัวนักเรียนและรหัสผ่านที่ครูให้ — เล่นต่อได้ทุกเครื่อง ความคืบหน้าบันทึกออนไลน์</p>
            </div>

            <div>
              <label htmlFor="student-no" className="block text-sm text-[var(--color-ink-dim)] mb-1.5">
                เลขประจำตัวนักเรียน
              </label>
              <input
                id="student-no"
                value={studentNo}
                onChange={(e) => {
                  setStudentNo(e.target.value.replace(/\s/g, ''))
                  setError(null)
                }}
                inputMode="numeric"
                autoComplete="username"
                placeholder="เช่น 12345"
                className="input-modern text-lg tracking-wider"
                maxLength={20}
                autoFocus
              />
            </div>

            <div>
              <label htmlFor="student-pw" className="block text-sm text-[var(--color-ink-dim)] mb-1.5">
                รหัสผ่าน
              </label>
              <div className="relative">
                <input
                  id="student-pw"
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setError(null)
                  }}
                  autoComplete="current-password"
                  placeholder="รหัสผ่านที่ครูให้"
                  className="input-modern text-lg pr-14"
                  maxLength={40}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-xs px-2 py-1 rounded-md text-[var(--color-ink-dim)] hover:text-[var(--color-ink)]"
                  aria-label={showPw ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                >
                  {showPw ? '🙈 ซ่อน' : '👁 แสดง'}
                </button>
              </div>
            </div>

            {error && (
              <p role="alert" className="text-sm rounded-xl px-3 py-2.5" style={{ background: 'rgba(242,118,92,0.12)', color: 'var(--color-coral)' }}>
                {error}
              </p>
            )}

            <button type="submit" disabled={!canLogin || busy} className="btn-primary w-full rounded-xl py-3">
              {busy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ Green City →'}
            </button>

            <p className="text-center text-xs text-[var(--color-ink-faint)]">ลืมรหัสผ่าน? แจ้งครูผู้สอนเพื่อรีเซ็ตรหัสใหม่</p>

            {/* Safe to show: every teacher page asks for the teacher PIN first */}
            <button
              type="button"
              onClick={() => navigate('/teacher')}
              className="w-full text-center text-xs text-[var(--color-ink-faint)] hover:text-[var(--color-ink-dim)] block pt-1"
            >
              🔐 สำหรับครูผู้สอน
            </button>
          </form>
        ) : (
          <form onSubmit={handleDemo} className="glass-strong rounded-3xl p-6 space-y-5 pop-in">
            <p className="text-xs rounded-xl px-3 py-2" style={{ background: 'rgba(244,185,66,0.12)', color: 'var(--color-gold)' }}>
              โหมดทดลอง (ยังไม่ได้เชื่อมต่อ Supabase) — ข้อมูลจะเก็บไว้ในเบราว์เซอร์นี้เท่านั้น
            </p>
            <div>
              <label className="block text-sm text-[var(--color-ink-dim)] mb-1.5">ชื่อ-นามสกุล หรือ ชื่อเล่น</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="input-modern" maxLength={30} />
            </div>
            <div>
              <label className="block text-sm text-[var(--color-ink-dim)] mb-1.5">ชั้นเรียน</label>
              <input value={className} onChange={(e) => setClassName(e.target.value)} placeholder="เช่น ม.2/3" className="input-modern" maxLength={20} />
            </div>
            <div className="grid grid-cols-4 gap-3">
              {AVATARS.map((a) => (
                <button
                  type="button"
                  key={a.id}
                  onClick={() => setAvatar(a.id)}
                  className="flex flex-col items-center gap-1.5 rounded-xl py-3"
                  style={{ background: avatar === a.id ? `${a.color}1A` : 'transparent', border: `1.5px solid ${avatar === a.id ? a.color : 'var(--color-surface-3)'}` }}
                >
                  <Avatar id={a.id} size={40} />
                  <span className="text-xs text-[var(--color-ink-dim)]">{a.label}</span>
                </button>
              ))}
            </div>
            <button type="submit" disabled={name.trim().length < 2 || !className.trim()} className="btn-primary w-full rounded-xl py-3">
              เริ่มภารกิจ
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
