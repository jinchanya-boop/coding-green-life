import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  supabaseEnabled,
  hasTeacherToken,
  teacherListTerms,
  teacherLogin,
  teacherLogout,
  teacherPinStatus,
  teacherSessionOk,
  teacherSetPin,
  type TermRow,
} from '../lib/supabase'

// One PIN protects every teacher page (Dashboard, Evidence Report, Accounts).
// Unlocked state lasts until the tab is closed, the teacher presses "ล็อก", or
// the 12-hour server session ends. The PIN is checked on the server (bcrypt,
// 5 wrong tries → 5-minute lock) — see teacher_login in schema.sql. The
// session token it returns is what lets the database show students' data.

const PIN_SESSION_KEY = 'cgl_teacher_pin'
const VIEW_TERM_KEY = 'cgl_teacher_view_term'

interface TeacherSession {
  pin: string
  /** Lock all teacher pages again (also used when the server rejects the PIN) */
  lock: () => void
  /** After a successful PIN change */
  updatePin: (pin: string) => void
  /** All ภาคเรียน (empty if schema.sql not re-run yet → pages show all data) */
  terms: TermRow[]
  currentTerm: string | null
  /** The term the teacher is looking at right now (defaults to the current term) */
  viewTerm: string | null
  setViewTerm: (term: string) => void
  reloadTerms: () => Promise<void>
}

const TeacherContext = createContext<TeacherSession | null>(null)

/** null only in offline/demo mode (no Supabase), where the gate is bypassed */
export function useTeacher() {
  return useContext(TeacherContext)
}

function PinForm({ onUnlock }: { onUnlock: (pin: string) => void }) {
  const navigate = useNavigate()
  const [hasPin, setHasPin] = useState<boolean | null>(null)
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    teacherPinStatus()
      .then(setHasPin)
      .catch((e: Error) => setErr(e.message))
  }, [])

  const submit = async () => {
    if (busy || pin.length < (hasPin ? 4 : 6)) return
    setErr(null)
    setBusy(true)
    try {
      if (!hasPin) {
        if (pin !== pin2) throw new Error('PIN สองช่องไม่ตรงกัน')
        await teacherSetPin(null, pin)
      }
      await teacherLogin(pin)
      sessionStorage.setItem(PIN_SESSION_KEY, pin)
      onUnlock(pin)
    } catch (e) {
      setErr((e as Error).message)
      setPin('')
      setPin2('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-6">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
        className="w-full max-w-sm glass-strong rounded-3xl p-6 space-y-4 pop-in"
      >
        <p className="text-4xl text-center">🔐</p>
        <div className="text-center">
          <p className="text-xs tracking-wide text-[var(--color-mint)]">สำหรับครูผู้สอน</p>
          <p className="font-display text-xl font-semibold">{hasPin === false ? 'ตั้ง PIN ครู (ครั้งแรก)' : 'ใส่ PIN ครู'}</p>
          <p className="text-xs text-[var(--color-ink-dim)] mt-1">
            {hasPin === false
              ? 'ตั้ง PIN อย่างน้อย 6 ตัว ใช้เข้า Teacher Dashboard และจัดการบัญชีนักเรียน — อย่าบอกนักเรียน'
              : 'ข้อมูลคะแนน Rubric และคำตอบของนักเรียนเปิดดูได้เฉพาะครู'}
          </p>
        </div>
        {hasPin === null && !err && <p className="text-center text-sm text-[var(--color-ink-dim)]">กำลังตรวจสอบ...</p>}
        {hasPin !== null && (
          <>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="current-password"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="PIN"
              aria-label="PIN ครู"
              className="input-modern text-center text-xl tracking-[0.4em]"
              autoFocus
            />
            {hasPin === false && (
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                value={pin2}
                onChange={(e) => setPin2(e.target.value)}
                placeholder="ยืนยัน PIN อีกครั้ง"
                aria-label="ยืนยัน PIN ครู"
                className="input-modern text-center text-xl tracking-[0.4em]"
              />
            )}
            <button type="submit" disabled={busy || pin.length < (hasPin ? 4 : 6) || (hasPin === false && pin2.length < 6)} className="btn-primary w-full rounded-xl py-3">
              {busy ? 'กำลังตรวจสอบ...' : hasPin ? 'เข้าสู่ระบบครู' : 'ตั้ง PIN และเข้าสู่ระบบ'}
            </button>
          </>
        )}
        {err && (
          <p role="alert" className="text-sm text-center rounded-xl px-3 py-2" style={{ background: 'rgba(242,118,92,0.12)', color: 'var(--color-coral)' }}>
            {err}
          </p>
        )}
        <button type="button" onClick={() => navigate('/')} className="w-full text-center text-xs text-[var(--color-ink-faint)] hover:text-[var(--color-ink-dim)]">
          ← กลับหน้าแรก
        </button>
      </form>
    </div>
  )
}

export function TeacherGate({ children }: { children: ReactNode }) {
  // Both are needed: the session token (for the database) and the PIN (still
  // asked for when changing it). An old tab with only a PIN logs in again.
  const [pin, setPin] = useState<string | null>(() => (hasTeacherToken() ? sessionStorage.getItem(PIN_SESSION_KEY) : null))
  // A PIN remembered in this tab is re-checked once (it may have been changed elsewhere).
  const [checked, setChecked] = useState(false)
  const [terms, setTerms] = useState<TermRow[]>([])
  const [viewTerm, setViewTermState] = useState<string | null>(() => sessionStorage.getItem(VIEW_TERM_KEY))

  const reloadTerms = useCallback(async () => {
    if (!pin) return
    try {
      const t = await teacherListTerms(pin)
      setTerms(t)
      setViewTermState((v) => (v && t.some((x) => x.term === v) ? v : (t.find((x) => x.is_current)?.term ?? null)))
    } catch {
      setTerms([])
    }
  }, [pin])

  useEffect(() => {
    if (checked) void reloadTerms()
  }, [checked, reloadTerms])

  useEffect(() => {
    if (!supabaseEnabled || !pin || checked) return
    teacherSessionOk()
      .then((ok) => {
        if (ok) {
          setChecked(true)
        } else {
          sessionStorage.removeItem(PIN_SESSION_KEY)
          setPin(null)
        }
      })
      // offline: let the pages show their own loading errors
      .catch(() => setChecked(true))
  }, [pin, checked])

  // Coming back to the tab after hours: ask for the PIN again if the session ended
  // (otherwise the dashboard would just look empty).
  useEffect(() => {
    if (!supabaseEnabled || !pin || !checked) return
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      teacherSessionOk()
        .then((ok) => {
          if (!ok) {
            sessionStorage.removeItem(PIN_SESSION_KEY)
            setPin(null)
            setChecked(false)
          }
        })
        .catch(() => {})
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [pin, checked])

  // Offline/demo mode has no server to check against; pages show their own notice.
  if (!supabaseEnabled) return <>{children}</>

  if (!pin) {
    return (
      <PinForm
        onUnlock={(p) => {
          setPin(p)
          setChecked(true)
        }}
      />
    )
  }
  if (!checked) return <p className="min-h-screen flex items-center justify-center text-sm text-[var(--color-ink-dim)]">กำลังตรวจสอบ PIN...</p>

  const session: TeacherSession = {
    pin,
    lock: () => {
      void teacherLogout()
      sessionStorage.removeItem(PIN_SESSION_KEY)
      setPin(null)
      setChecked(false)
    },
    updatePin: (p) => {
      sessionStorage.setItem(PIN_SESSION_KEY, p)
      setPin(p)
    },
    terms,
    currentTerm: terms.find((t) => t.is_current)?.term ?? null,
    viewTerm,
    setViewTerm: (t) => {
      sessionStorage.setItem(VIEW_TERM_KEY, t)
      setViewTermState(t)
    },
    reloadTerms,
  }
  return <TeacherContext.Provider value={session}>{children}</TeacherContext.Provider>
}

/** Small "🔒 ล็อก" button for teacher page headers */
export function TeacherLockButton() {
  const session = useTeacher()
  const navigate = useNavigate()
  if (!session) return null
  const { lock } = session
  return (
    <button
      onClick={() => {
        lock()
        navigate('/teacher')
      }}
      title="ล็อกหน้าครู (ต้องใส่ PIN ใหม่)"
      className="btn-ghost rounded-full px-3 py-1.5 text-xs"
    >
      🔒 ล็อก
    </button>
  )
}
