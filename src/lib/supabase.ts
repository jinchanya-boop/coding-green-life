import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { MissionAttempt, Reflection, StudentProfile } from '../types'
import { lookValue, readShop } from '../data/shop'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseEnabled = Boolean(url && anonKey)

// ---------------------------------------------------------------------------
// Sessions. student_login / teacher_login return a random token; it is sent on
// every request as a header and the database policies (schema.sql, "Secure
// access") use it to decide whose rows this browser may read or change.
// ---------------------------------------------------------------------------
const STUDENT_SESSION_KEY = 'cgl_session_v1'
const TEACHER_TOKEN_KEY = 'cgl_teacher_token'

interface StudentSession {
  token: string
  studentId: string
}

function loadStudentSession(): StudentSession | null {
  try {
    const s = JSON.parse(localStorage.getItem(STUDENT_SESSION_KEY) || 'null') as StudentSession | null
    return s && s.token && s.studentId ? s : null
  } catch {
    return null
  }
}

let studentSession: StudentSession | null = typeof window !== 'undefined' ? loadStudentSession() : null
// sessionStorage: the teacher session ends when the tab is closed
let teacherToken: string | null = typeof window !== 'undefined' ? sessionStorage.getItem(TEACHER_TOKEN_KEY) : null

export function getStudentSessionId(): string | null {
  return studentSession?.studentId ?? null
}
function setStudentSession(s: StudentSession | null) {
  studentSession = s
  if (s) localStorage.setItem(STUDENT_SESSION_KEY, JSON.stringify(s))
  else localStorage.removeItem(STUDENT_SESSION_KEY)
}
export function hasTeacherToken() {
  return Boolean(teacherToken)
}
function setTeacherToken(t: string | null) {
  teacherToken = t
  if (t) sessionStorage.setItem(TEACHER_TOKEN_KEY, t)
  else sessionStorage.removeItem(TEACHER_TOKEN_KEY)
}

const fetchWithSession: typeof fetch = (input, init) => {
  const headers = new Headers(init?.headers)
  if (studentSession) headers.set('x-cgl-student', studentSession.token)
  if (teacherToken) headers.set('x-cgl-teacher', teacherToken)
  return fetch(input, { ...init, headers })
}

export const supabase: SupabaseClient | null = supabaseEnabled
  ? createClient(url as string, anonKey as string, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: fetchWithSession },
    })
  : null

// All sync functions no-op safely when Supabase isn't configured, so the app is
// fully playable offline (localStorage only) and gains multi-device / teacher
// dashboard sync the moment a project URL + anon key are supplied via .env.

// ---------------------------------------------------------------------------
// Sync status (shown to the student as "☁️ บันทึกแล้ว" / "⚠️ ออฟไลน์")
// ---------------------------------------------------------------------------
export type SyncStatus = 'idle' | 'saving' | 'saved' | 'offline'
let syncStatus: SyncStatus = 'idle'
const listeners = new Set<(s: SyncStatus) => void>()
function setSyncStatus(s: SyncStatus) {
  syncStatus = s
  listeners.forEach((l) => l(s))
}
export function getSyncStatus() {
  return syncStatus
}
export function onSyncStatus(cb: (s: SyncStatus) => void) {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

// ---------------------------------------------------------------------------
// Student row (full state — safe to re-send at any time)
// ---------------------------------------------------------------------------
async function upsertStudentRow(profile: StudentProfile): Promise<boolean> {
  if (!supabase) return true
  const { error } = await supabase.from('students').upsert({
    id: profile.id,
    student_code: profile.studentCode,
    name: profile.name,
    class_name: profile.className,
    avatar: lookValue(profile.avatar, readShop(profile.drafts)),
    xp: profile.xp,
    level: profile.level,
    green_energy: profile.greenEnergy,
    badges: profile.badges,
    missions: profile.missions,
    pre_test: profile.preTest ?? null,
    post_test: profile.postTest ?? null,
    updated_at: profile.updatedAt ?? new Date().toISOString(),
  })
  if (error) console.warn('syncStudent failed:', error.message)
  return !error
}

// Columns added in later phases are written with a separate UPDATE on purpose:
// if the teacher hasn't re-run schema.sql yet they won't exist, and this call
// fails quietly instead of breaking the main student upsert above.
let extrasColumnsMissing = false
async function updateExtras(profile: StudentProfile): Promise<boolean> {
  if (!supabase || extrasColumnsMissing) return true
  const { error } = await supabase
    .from('students')
    .update({
      green_habits: profile.habits ?? null,
      coding_lab: profile.codingLab ?? null,
      drafts: profile.drafts ?? null,
      arcade: profile.arcade ?? null,
    })
    .eq('id', profile.id)
  if (error) {
    if (/green_habits|coding_lab|drafts|arcade|column/i.test(error.message)) {
      extrasColumnsMissing = true
      console.warn('Extra progress columns missing — run supabase/schema.sql again:', error.message)
      return true
    }
    console.warn('syncExtras failed:', error.message)
    return false
  }
  return true
}

export async function syncStudent(profile: StudentProfile): Promise<boolean> {
  if (!supabase) return true
  setSyncStatus('saving')
  try {
    const ok = (await upsertStudentRow(profile)) && (await updateExtras(profile)) && (await flushOutbox())
    setSyncStatus(ok ? 'saved' : 'offline')
    return ok
  } catch (e) {
    console.warn('sync error', e)
    setSyncStatus('offline')
    return false
  }
}

// ---------------------------------------------------------------------------
// Outbox: append-only rows (attempts, reflections). Kept in localStorage until
// the server confirms, so a flaky classroom Wi-Fi never loses a mission result.
// ---------------------------------------------------------------------------
const OUTBOX_KEY = 'cgl_outbox_v1'
interface OutboxItem {
  table: 'mission_attempts' | 'reflections'
  row: Record<string, unknown>
}
function readOutbox(): OutboxItem[] {
  try {
    return JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]') as OutboxItem[]
  } catch {
    return []
  }
}
function writeOutbox(items: OutboxItem[]) {
  localStorage.setItem(OUTBOX_KEY, JSON.stringify(items))
}
export function pendingOutboxCount(studentId?: string) {
  const items = readOutbox()
  return studentId ? items.filter((i) => i.row.student_id === studentId).length : items.length
}

let flushing: Promise<boolean> | null = null
export function flushOutbox(): Promise<boolean> {
  if (!supabase) return Promise.resolve(true)
  if (flushing) return flushing
  flushing = (async () => {
    // Only the logged-in student's rows can be sent (the server checks the
    // session). Rows of another student who used this computer stay queued
    // until they log in here again.
    const me = getStudentSessionId()
    if (!me) return true
    for (;;) {
      const item = readOutbox().find((i) => i.row.student_id === me)
      if (!item) return true
      const { error } = await supabase!.from(item.table).insert(item.row)
      if (error) {
        // a row whose student no longer exists (or that is malformed) can never
        // succeed — drop it. A row-level-security error is kept: it means the
        // session ended, and the row is sent after the next login.
        if (/foreign key|check constraint/i.test(error.message)) {
          console.warn('dropping outbox row:', error.message)
        } else {
          return false
        }
      }
      const rest = readOutbox()
      const idx = rest.findIndex((i) => i.table === item.table && JSON.stringify(i.row) === JSON.stringify(item.row))
      if (idx >= 0) rest.splice(idx, 1)
      writeOutbox(rest)
    }
  })().finally(() => {
    flushing = null
  })
  return flushing
}

function enqueue(item: OutboxItem) {
  writeOutbox([...readOutbox(), item])
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    void flushOutbox().then((ok) => setSyncStatus(ok ? 'saved' : 'offline'))
  })
}

export function syncAttempt(studentId: string, attempt: MissionAttempt) {
  if (!supabase) return
  enqueue({
    table: 'mission_attempts',
    row: {
      student_id: studentId,
      mission_id: attempt.missionId,
      attempt_number: attempt.attemptNumber,
      score: attempt.score,
      max_score: attempt.maxScore,
      correct_count: attempt.correctCount,
      wrong_count: attempt.wrongCount,
      error_types: attempt.errorTypes,
      time_seconds: attempt.timeSeconds,
      completed_at: attempt.completedAt,
    },
  })
}

export function syncReflection(studentId: string, reflection: Reflection) {
  if (!supabase) return
  enqueue({
    table: 'reflections',
    row: {
      student_id: studentId,
      mission_id: reflection.missionId,
      learned: reflection.learned,
      problem: reflection.problem,
      solution: reflection.solution,
      mistake: reflection.mistake,
      improve: reflection.improve,
      real_life_use: reflection.realLifeUse,
      created_at: reflection.createdAt,
    },
  })
}

// ---------------------------------------------------------------------------
// Student login (student number + teacher-assigned password) — see schema.sql
// ---------------------------------------------------------------------------
export type StudentRowFromServer = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

export type LoginResult =
  | { status: 'ok'; studentNo: string; student: StudentRowFromServer }
  | { status: 'invalid' }
  | { status: 'locked'; until: string }
  | { status: 'archived'; term: string; current: string }
  | { status: 'offline' }
  | { status: 'not_setup' }

export async function studentLogin(studentNo: string, password: string): Promise<LoginResult> {
  if (!supabase) return { status: 'offline' }
  try {
    const { data, error } = await supabase.rpc('student_login', { p_student_no: studentNo.trim(), p_password: password })
    if (error) {
      if (/student_login|function/i.test(error.message)) return { status: 'not_setup' }
      return { status: 'offline' }
    }
    const d = data as { status: string; student_no?: string; student?: StudentRowFromServer; token?: string; until?: string; term?: string; current?: string }
    if (d.status === 'ok' && d.student) {
      // schema.sql not re-run yet → no token; the database would refuse every save
      if (!d.token) return { status: 'not_setup' }
      setStudentSession({ token: d.token, studentId: d.student.id as string })
      return { status: 'ok', studentNo: d.student_no ?? studentNo, student: d.student }
    }
    if (d.status === 'locked') return { status: 'locked', until: d.until ?? '' }
    if (d.status === 'archived') return { status: 'archived', term: d.term ?? '', current: d.current ?? '' }
    return { status: 'invalid' }
  } catch {
    return { status: 'offline' }
  }
}

/** Ends the student session on the server and forgets it in this browser. */
export async function studentLogout() {
  const s = studentSession
  if (supabase && s) {
    try {
      await supabase.rpc('cgl_logout', { p_kind: 'student' })
    } catch {
      /* offline: the token is still forgotten locally and expires on its own */
    }
  }
  if (studentSession === s) setStudentSession(null)
}

/** Forget a session the server no longer accepts (expired / logged out elsewhere). */
export function dropStudentSession() {
  setStudentSession(null)
}

export interface WhoAmI {
  student_id: string | null
  teacher: boolean
}
/** null when the server can't be reached (keep playing offline) */
export async function whoami(): Promise<WhoAmI | null> {
  if (!supabase) return null
  try {
    const { data, error } = await supabase.rpc('cgl_whoami')
    if (error) return null
    return data as WhoAmI
  } catch {
    return null
  }
}

export async function fetchStudentById(id: string): Promise<StudentRowFromServer | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('students').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

export async function fetchStudentHistory(studentId: string) {
  if (!supabase) return { attempts: [], reflections: [] }
  const [a, r] = await Promise.all([
    supabase.from('mission_attempts').select('*').eq('student_id', studentId).order('completed_at', { ascending: true }),
    supabase.from('reflections').select('*').eq('student_id', studentId).order('created_at', { ascending: true }),
  ])
  if (a.error) throw a.error
  if (r.error) throw r.error
  return { attempts: a.data ?? [], reflections: r.data ?? [] }
}

// ---------------------------------------------------------------------------
// Teacher account management (all calls verify the teacher PIN server-side)
// ---------------------------------------------------------------------------
function rpcError(e: { message: string }): Error {
  const m = e.message
  if (m.includes('TEACHER_PIN_INVALID')) return new Error('PIN ไม่ถูกต้อง')
  if (m.includes('TEACHER_SESSION_EXPIRED')) return new Error('หมดเวลาเข้าสู่ระบบครู กรุณาใส่ PIN อีกครั้ง')
  if (m.includes('TEACHER_PIN_NOT_SET')) return new Error('ยังไม่ได้ตั้ง PIN ครู')
  if (m.includes('PIN_TOO_SHORT')) return new Error('PIN ใหม่ต้องมีอย่างน้อย 6 ตัว')
  if (m.includes('PASSWORD_TOO_SHORT')) return new Error('รหัสผ่านต้องมีอย่างน้อย 4 ตัว')
  if (m.includes('ACCOUNT_NOT_FOUND')) return new Error('ไม่พบบัญชีนี้ในภาคเรียนปัจจุบัน')
  if (m.includes('TERM_INVALID')) return new Error('รูปแบบภาคเรียนไม่ถูกต้อง ใช้แบบ 2/2569')
  if (m.includes('TERM_NOT_SET')) return new Error('ยังไม่ได้ตั้งภาคเรียนปัจจุบัน')
  if (/function|does not exist/i.test(m)) return new Error('ยังไม่ได้รัน supabase/schema.sql เวอร์ชันล่าสุด')
  return new Error(m)
}

export async function teacherPinStatus(): Promise<boolean> {
  if (!supabase) return false
  const { data, error } = await supabase.rpc('teacher_pin_status')
  if (error) throw rpcError(error)
  return Boolean(data)
}
export async function teacherSetPin(oldPin: string | null, newPin: string) {
  if (!supabase) return
  const { error } = await supabase.rpc('teacher_set_pin', { p_old_pin: oldPin, p_new_pin: newPin })
  if (error) throw rpcError(error)
}
/** PIN → teacher session (12 h). 5 wrong PINs lock teacher login for 5 minutes. */
export async function teacherLogin(pin: string): Promise<void> {
  if (!supabase) return
  const { data, error } = await supabase.rpc('teacher_login', { p_pin: pin })
  if (error) throw rpcError(error)
  const d = data as { status: string; token?: string; until?: string }
  if (d.status === 'ok' && d.token) {
    setTeacherToken(d.token)
    return
  }
  if (d.status === 'locked') {
    const t = d.until ? new Date(d.until).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) : ''
    throw new Error(`ใส่ PIN ผิดหลายครั้ง ระบบพักไว้ชั่วคราว ลองใหม่หลัง ${t} น.`)
  }
  if (d.status === 'not_set') throw new Error('ยังไม่ได้ตั้ง PIN ครู')
  throw new Error('PIN ไม่ถูกต้อง')
}

/** Is the teacher session in this tab still accepted by the server? */
export async function teacherSessionOk(): Promise<boolean> {
  if (!teacherToken) return false
  const w = await whoami()
  if (w === null) throw new Error('offline')
  return w.teacher
}

export async function teacherLogout() {
  const t = teacherToken
  if (supabase && t) {
    try {
      await supabase.rpc('cgl_logout', { p_kind: 'teacher' })
    } catch {
      /* expires on its own */
    }
  }
  // don't wipe a new session started while this request was on its way
  if (teacherToken === t) setTeacherToken(null)
}

/** Classmates of the logged-in student (only public columns: name, avatar, progress). */
export async function fetchClassRoster(term?: string | null) {
  if (!supabase) return []
  const { data, error } = await supabase.rpc('class_roster', { p_term: term ?? null })
  if (error) throw error
  return data ?? []
}

export interface AccountInput {
  student_no: string
  name: string
  class_name: string
  password: string
}
export interface AccountUpsertResult {
  out_student_no: string
  out_name: string
  out_class_name: string
  out_status: 'created' | 'linked' | 'updated' | 'error_missing_fields' | 'error_password'
}
export async function teacherUpsertAccounts(pin: string, rows: AccountInput[]): Promise<AccountUpsertResult[]> {
  if (!supabase) return []
  const { data, error } = await supabase.rpc('teacher_upsert_accounts', { p_pin: pin, p_rows: rows })
  if (error) throw rpcError(error)
  return (data ?? []) as AccountUpsertResult[]
}

export interface AccountRow {
  term: string
  student_no: string
  student_id: string
  name: string
  class_name: string
  last_login_at: string | null
  locked: boolean
  created_at: string
}
export async function teacherListAccounts(pin: string, term?: string | null): Promise<AccountRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase.rpc('teacher_list_accounts', { p_pin: pin, p_term: term ?? null })
  if (error) throw rpcError(error)
  return (data ?? []) as AccountRow[]
}
export async function teacherResetPassword(pin: string, studentNo: string, password: string) {
  if (!supabase) return
  const { error } = await supabase.rpc('teacher_reset_password', { p_pin: pin, p_student_no: studentNo, p_password: password })
  if (error) throw rpcError(error)
}
export interface LeaderRow {
  pos: number
  nick: string
  correct: number
  seconds: number
  is_me: boolean
}
/**
 * Best result per classmate for one mission (top 10 + your own row).
 * null = not available (offline, or the teacher hasn't run the SQL yet).
 */
export async function fetchClassLeaderboard(missionId: string): Promise<LeaderRow[] | null> {
  if (!supabase || !studentSession) return null
  const { data, error } = await supabase.rpc('class_leaderboard', { p_mission: missionId })
  if (error) return null
  return (data ?? []) as LeaderRow[]
}

/** Wipe one student's progress (missions, tests, reflections, arcade…) but keep the login. */
export async function teacherResetProgress(pin: string, studentNo: string) {
  if (!supabase) return
  const { error } = await supabase.rpc('teacher_reset_progress', { p_pin: pin, p_student_no: studentNo })
  if (error) throw rpcError(error)
}
export async function teacherDeleteAccount(pin: string, studentNo: string) {
  if (!supabase) return
  const { error } = await supabase.rpc('teacher_delete_account', { p_pin: pin, p_student_no: studentNo })
  if (error) throw rpcError(error)
}

/** All students, or only those of one ภาคเรียน (e.g. '2/2569'). */
export async function fetchStudents(term?: string | null) {
  if (!supabase) return []
  let query = supabase.from('students').select('*').order('updated_at', { ascending: false })
  if (term) query = query.eq('term', term)
  const { data, error } = await query
  if (error) {
    // schema.sql not re-run yet (no `term` column) → behave like before
    if (term && /term/i.test(error.message)) return fetchStudents(null)
    throw error
  }
  return data ?? []
}

export async function deleteStudent(id: string) {
  if (!supabase) return
  const { error } = await supabase.from('students').delete().eq('id', id)
  if (error) throw error
}

export async function updateStudentClass(id: string, className: string) {
  if (!supabase) return
  const { error } = await supabase.from('students').update({ class_name: className }).eq('id', id)
  if (error) throw error
}

export async function fetchAttempts() {
  if (!supabase) return []
  const { data, error } = await supabase.from('mission_attempts').select('*').order('completed_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function fetchReflections() {
  if (!supabase) return []
  const { data, error } = await supabase.from('reflections').select('*').order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

// ---------------------------------------------------------------------------
// Creator Studio: student-authored projects
// ---------------------------------------------------------------------------

export async function saveProject(project: Record<string, unknown>) {
  if (!supabase) return
  const { error } = await supabase.from('projects').upsert(project)
  if (error) throw error
}

export async function fetchMyProjects(studentId: string) {
  if (!supabase) return []
  const { data, error } = await supabase.from('projects').select('*').eq('student_id', studentId).order('updated_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

/** Every row of a table, newest first (the server sends at most 1,000 rows at a time). */
async function fetchEvery(table: 'projects' | 'peer_feedback') {
  if (!supabase) return []
  const all: Record<string, unknown>[] = []
  for (;;) {
    // ordering by `id` too keeps the order fixed between pages
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .order('created_at', { ascending: false })
      .order('id')
      .range(all.length, all.length + 999)
    if (error) throw error
    all.push(...(data ?? []))
    if ((data ?? []).length < 1000) return all
  }
}
export const fetchAllProjects = () => fetchEvery('projects')

/** Games put on the class arcade in the last `days` days: only what the map page's news needs. */
export async function fetchRecentGames(days = 7) {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('projects')
    .select('id, student_id, project_type, title, created_at')
    .eq('project_type', 'class_game')
    .gte('created_at', new Date(Date.now() - days * 864e5).toISOString())
    .order('created_at', { ascending: false })
    .limit(200)
  if (error) throw error
  return data ?? []
}

export async function fetchProject(id: string) {
  if (!supabase) return null
  const { data, error } = await supabase.from('projects').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

/** Take down a project or one comment. For anyone but the teacher (or owner) the database deletes nothing. */
export async function teacherDelete(table: 'projects' | 'peer_feedback', id: string | number) {
  if (!supabase) return
  const { data, error } = await supabase.from(table).delete().eq('id', id).select('id')
  if (error) throw error
  if (!data?.length) throw new Error('not deleted')
}

export async function deleteProject(id: string) {
  if (!supabase) return
  const { error } = await supabase.from('projects').delete().eq('id', id)
  if (error) throw error
}

// ---------------------------------------------------------------------------
// Peer Feedback
// ---------------------------------------------------------------------------

export async function submitPeerFeedback(feedback: Record<string, unknown>) {
  if (!supabase) return
  const { error } = await supabase.from('peer_feedback').insert(feedback)
  if (error) throw error
}

export async function fetchFeedbackForProject(projectId: string) {
  if (!supabase) return []
  const { data, error } = await supabase.from('peer_feedback').select('*').eq('project_id', projectId).order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export const fetchAllFeedback = () => fetchEvery('peer_feedback')

// ---------------------------------------------------------------------------
// Rubric (teacher-scored, 4-level, per criterion)
// ---------------------------------------------------------------------------

export async function saveRubricScore(row: Record<string, unknown>) {
  if (!supabase) return
  const { error } = await supabase.from('rubric_scores').upsert(row, { onConflict: 'student_id,criterion' })
  if (error) throw error
}

export async function fetchRubricForStudent(studentId: string) {
  if (!supabase) return []
  const { data, error } = await supabase.from('rubric_scores').select('*').eq('student_id', studentId)
  if (error) throw error
  return data ?? []
}

export async function fetchAllRubrics() {
  if (!supabase) return []
  const { data, error } = await supabase.from('rubric_scores').select('*')
  if (error) throw error
  return data ?? []
}

// ---------------------------------------------------------------------------
// Satisfaction Survey
// ---------------------------------------------------------------------------

export async function submitSatisfactionSurvey(row: Record<string, unknown>) {
  if (!supabase) return
  const { error } = await supabase.from('satisfaction_survey').upsert(row, { onConflict: 'student_id' })
  if (error) throw error
}

export async function fetchMySatisfactionSurvey(studentId: string) {
  if (!supabase) return null
  const { data, error } = await supabase.from('satisfaction_survey').select('*').eq('student_id', studentId).maybeSingle()
  if (error) throw error
  return data
}

export async function fetchAllSatisfactionSurveys() {
  if (!supabase) return []
  const { data, error } = await supabase.from('satisfaction_survey').select('*')
  if (error) throw error
  return data ?? []
}


// ---------------------------------------------------------------------------
// Academic terms (ภาคเรียน/ปีการศึกษา)
// ---------------------------------------------------------------------------
export interface TermRow {
  term: string
  is_current: boolean
  students: number
  accounts: number
}
/** Returns [] if schema.sql hasn't been re-run yet (terms not available). */
export async function teacherListTerms(pin: string): Promise<TermRow[]> {
  if (!supabase) return []
  const { data, error } = await supabase.rpc('teacher_list_terms', { p_pin: pin })
  if (error) {
    if (/teacher_list_terms|function/i.test(error.message)) return []
    throw rpcError(error)
  }
  return (data ?? []) as TermRow[]
}
export async function teacherSetCurrentTerm(pin: string, term: string) {
  if (!supabase) return
  const { error } = await supabase.rpc('teacher_set_current_term', { p_pin: pin, p_term: term })
  if (error) throw rpcError(error)
}

// ---------------------------------------------------------------------------
// News from the teacher (table cgl_news, see the end of schema.sql)
// ---------------------------------------------------------------------------
export interface NewsRow {
  id: number
  body: string
  pic: string
  class_name: string | null
  until: string | null
  created_at: string
}
/** null = the table is not there yet (schema.sql not run again) */
export async function fetchNews(): Promise<NewsRow[] | null> {
  if (!supabase) return []
  const { data, error } = await supabase.from('cgl_news').select('*').order('created_at', { ascending: false }).limit(50)
  if (error) {
    if (/cgl_news|does not exist|schema cache/i.test(error.message)) return null
    throw error
  }
  return (data ?? []) as NewsRow[]
}
export async function teacherPostNews(row: { body: string; pic: string; class_name: string | null; until: string | null }) {
  if (!supabase) return
  const { error } = await supabase.from('cgl_news').insert(row)
  if (error) throw error
}
export async function teacherDeleteNews(id: number) {
  if (!supabase) return
  const { error } = await supabase.from('cgl_news').delete().eq('id', id)
  if (error) throw error
}
