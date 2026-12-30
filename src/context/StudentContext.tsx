import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type {
  ArcadeState,
  AvatarId,
  Badge,
  LabLevelState,
  MissionAttempt,
  Reflection,
  StudentProfile,
  AssessmentSkill,
  GreenHabits,
} from '../types'
import { MISSIONS, getHeroLevel, missionLockReason } from '../data/missions'
import {
  syncStudent,
  supabaseEnabled,
  syncAttempt,
  syncReflection,
  studentLogin,
  fetchStudentById,
  fetchStudentHistory,
  getStudentSessionId,
  studentLogout,
  dropStudentSession,
  whoami,
  type LoginResult,
  type StudentRowFromServer,
} from '../lib/supabase'
import { CHECK_IN_ENERGY, ECO_ACTION_ENERGY, didEcoActionToday, habitsOf, todayKey } from '../data/greenHabits'
import { LAB_LEVELS } from '../data/codingLab'
import { SHOP_KEY, itemOf, onSale, parseLook, readShop, type Slot } from '../data/shop'
import { currentSeason } from '../lib/season'
import { WEEK_KEY, bump, readWeek, type WeekKind } from '../lib/weekly'
import { clearActiveProfile, loadActiveProfile, newId, saveProfile } from '../lib/storage'

// Reward games unlock by passing missions, so nobody starts with free plays
export const ARCADE_START_TICKETS = 0
export const TICKET_REWARDS = {
  checkIn: 1,
  ecoAction: 1,
  missionPass: 2,
  labPass: 1,
  review: 1,
  classTree: 1,
}

export type LoginOutcome = LoginResult['status']

interface StudentContextValue {
  profile: StudentProfile | null
  /** Offline/demo mode only (no Supabase configured) */
  createProfile: (name: string, className: string, avatar: AvatarId) => Promise<void>
  loginWithPassword: (studentNo: string, password: string) => Promise<{ status: LoginOutcome; until?: string; term?: string; current?: string }>
  /** Returns 'unsynced' (and stays logged in) if the latest progress could not be saved, unless force=true */
  logout: (force?: boolean) => Promise<'ok' | 'unsynced'>
  recordMissionResult: (
    missionId: string,
    result: { score: number; maxScore: number; correctCount: number; wrongCount: number; errorTypes: string[]; timeSeconds: number },
    reflection: Omit<Reflection, 'missionId' | 'createdAt'>
  ) => void
  recordLabLevel: (levelId: string, fraction: number) => void
  recordAssessment: (type: 'pre' | 'post', scoreBySkill: Record<AssessmentSkill, { correct: number; total: number }>) => void
  checkInToday: () => boolean
  logEcoAction: (actionId: string, note: string) => boolean
  savePledge: (pledgeIds: string[]) => void
  completeTutorial: () => void
  setAvatar: (avatar: AvatarId) => void
  saveDraft: (key: string, value: unknown | null) => void
  spendTicket: () => boolean
  /** Pay `each` tickets for every key not paid before; false when there was nothing new */
  claimTickets: (rewardKeys: string[], each: number) => boolean
  recordArcadeScore: (gameId: string, score: number) => { isBest: boolean }
  /** one more towards this week's quests */
  countWeek: (kind: WeekKind) => void
  /** false when it is not for sale, already owned or too expensive */
  buyItem: (itemId: string) => boolean
  /** null takes it off */
  wearItem: (slot: Slot, itemId: string | null) => void
  heroLevelName: string
  isMissionUnlocked: (missionId: string) => boolean
  resetProfile: () => void
}

const StudentContext = createContext<StudentContextValue | null>(null)

// ---------------------------------------------------------------------------
// Defaults & normalisation (rows created by the teacher start with empty maps)
// ---------------------------------------------------------------------------
function initialMissionsMap(): StudentProfile['missions'] {
  const map: StudentProfile['missions'] = {}
  for (const m of MISSIONS) {
    map[m.id] = { status: m.unlockRequires ? 'locked' : 'unlocked', bestScore: 0, attempts: 0 }
  }
  return map
}

function initialLabMap(): StudentProfile['codingLab'] {
  const map: StudentProfile['codingLab'] = {}
  LAB_LEVELS.forEach((lvl, i) => {
    map[lvl.id] = { status: i === 0 ? 'unlocked' : 'locked', bestScore: 0, attempts: 0 }
  })
  return map
}

function emptyArcade(): ArcadeState {
  return { tickets: ARCADE_START_TICKETS, best: {}, plays: 0, rewarded: [] }
}

function normalize(p: StudentProfile): StudentProfile {
  const missions = { ...initialMissionsMap(), ...(p.missions ?? {}) }
  for (const m of MISSIONS) {
    if (m.unlockRequires && missions[m.id].status === 'locked' && missions[m.unlockRequires]?.status === 'completed') {
      missions[m.id] = { ...missions[m.id], status: 'unlocked' }
    }
  }
  const codingLab = { ...initialLabMap(), ...(p.codingLab ?? {}) }
  LAB_LEVELS.forEach((lvl, i) => {
    const prev = LAB_LEVELS[i - 1]
    if (prev && codingLab[lvl.id].status === 'locked' && codingLab[prev.id]?.status === 'completed') {
      codingLab[lvl.id] = { ...codingLab[lvl.id], status: 'unlocked' }
    }
  })
  return {
    ...p,
    missions,
    codingLab,
    badges: p.badges ?? [],
    attempts: p.attempts ?? [],
    reflections: p.reflections ?? [],
    arcade: { ...emptyArcade(), ...(p.arcade ?? {}) },
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function profileFromServer(
  row: StudentRowFromServer,
  history: { attempts: any[]; reflections: any[] },
  studentNo: string | undefined
): StudentProfile {
  return normalize({
    id: row.id,
    studentCode: row.student_code,
    studentNo: studentNo ?? row.student_code,
    term: row.term ?? undefined,
    name: row.name,
    className: row.class_name,
    // the column also holds what is worn (see data/shop); the profile keeps only the base
    avatar: parseLook(row.avatar).base,
    xp: row.xp ?? 0,
    level: row.level ?? 1,
    greenEnergy: row.green_energy ?? 0,
    badges: row.badges ?? [],
    missions: row.missions ?? {},
    codingLab: row.coding_lab ?? {},
    attempts: history.attempts.map((a) => ({
      missionId: a.mission_id,
      attemptNumber: a.attempt_number,
      score: a.score,
      maxScore: a.max_score,
      correctCount: a.correct_count,
      wrongCount: a.wrong_count,
      errorTypes: a.error_types ?? [],
      timeSeconds: a.time_seconds,
      completedAt: a.completed_at,
    })),
    reflections: history.reflections.map((r) => ({
      missionId: r.mission_id,
      learned: r.learned ?? '',
      problem: r.problem ?? '',
      solution: r.solution ?? '',
      mistake: r.mistake ?? '',
      improve: r.improve ?? '',
      realLifeUse: r.real_life_use ?? '',
      createdAt: r.created_at,
    })),
    preTest: row.pre_test ?? undefined,
    postTest: row.post_test ?? undefined,
    habits: row.green_habits ?? undefined,
    drafts: row.drafts ?? undefined,
    arcade: row.arcade ?? undefined,
    updatedAt: row.updated_at,
    createdAt: row.created_at,
  })
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function initialProfile(): StudentProfile | null {
  const loaded = loadActiveProfile()
  if (!loaded) return null
  // With online accounts every session must come from a password login that
  // returned a session token (the database refuses saves without one).
  // Sessions from older versions of the app are signed out once.
  if (supabaseEnabled && (!loaded.studentNo || getStudentSessionId() !== loaded.id)) {
    clearActiveProfile()
    return null
  }
  return normalize(loaded)
}

const SYNC_DELAY_MS = 800

export function StudentProvider({ children }: { children: ReactNode }) {
  // Load synchronously so the very first render already knows who's logged in
  // (otherwise RequireProfile redirects every page refresh to the map).
  const [profile, setProfile] = useState<StudentProfile | null>(initialProfile)
  const profileRef = useRef(profile)
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const pushNow = () => {
    if (syncTimer.current) {
      clearTimeout(syncTimer.current)
      syncTimer.current = null
    }
    const p = profileRef.current
    return p ? syncStudent(p) : Promise.resolve(true)
  }

  const scheduleSync = () => {
    if (!supabaseEnabled) return
    if (syncTimer.current) clearTimeout(syncTimer.current)
    syncTimer.current = setTimeout(() => void pushNow(), SYNC_DELAY_MS)
  }

  const replace = (p: StudentProfile | null) => {
    profileRef.current = p
    setProfile(p)
    if (p) saveProfile(p)
  }

  /** Every change goes through here: always based on the latest state. */
  const mutate = (fn: (p: StudentProfile) => StudentProfile | null) => {
    const cur = profileRef.current
    if (!cur) return
    const next = fn(cur)
    if (!next) return
    replace({ ...next, updatedAt: new Date().toISOString() })
    scheduleSync()
  }

  // On start: whichever copy is newer wins (another device may have played).
  useEffect(() => {
    const local = profileRef.current
    if (!local || !supabaseEnabled) return
    let cancelled = false
    ;(async () => {
      try {
        // The session may have expired or been ended on another device.
        const who = await whoami()
        if (cancelled) return
        if (who && who.student_id !== local.id) {
          dropStudentSession()
          clearActiveProfile()
          profileRef.current = null
          setProfile(null)
          return
        }
        const row = await fetchStudentById(local.id)
        if (cancelled) return
        if (!row) return
        const serverTime = row.updated_at ? Date.parse(row.updated_at) : 0
        const localTime = local.updatedAt ? Date.parse(local.updatedAt) : 0
        if (serverTime > localTime) {
          const history = await fetchStudentHistory(local.id)
          if (!cancelled) replace(profileFromServer(row, history, local.studentNo))
        } else if (localTime > serverTime) {
          void pushNow()
        }
      } catch {
        // offline: keep playing on the local copy, it will sync later
      }
    })()
    const onHide = () => {
      if (document.visibilityState === 'hidden' && syncTimer.current) void pushNow()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onHide)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---- Auth ----------------------------------------------------------------
  const loginWithPassword: StudentContextValue['loginWithPassword'] = async (studentNo, password) => {
    const res = await studentLogin(studentNo, password)
    if (res.status === 'locked') return { status: res.status, until: res.until }
    if (res.status === 'archived') return { status: res.status, term: res.term, current: res.current }
    if (res.status !== 'ok') return { status: res.status }
    let history: { attempts: unknown[]; reflections: unknown[] } = { attempts: [], reflections: [] }
    try {
      history = await fetchStudentHistory(res.student.id)
    } catch {
      /* progress still loads; history fills in next time */
    }
    replace(profileFromServer(res.student, history as never, res.studentNo))
    return { status: 'ok' }
  }

  const logout = async (force = false): Promise<'ok' | 'unsynced'> => {
    const ok = await pushNow().catch(() => false)
    if (!ok && !force && supabaseEnabled) return 'unsynced'
    const p = profileRef.current
    // shared school computers: don't leave a copy of this student's data behind
    if (p && supabaseEnabled) localStorage.removeItem('cgl_student_' + p.id)
    if (supabaseEnabled) await studentLogout()
    clearActiveProfile()
    profileRef.current = null
    setProfile(null)
    return 'ok'
  }

  // Offline / demo mode only — no accounts, data stays in this browser.
  const createProfile = async (name: string, className: string, avatar: AvatarId) => {
    const p: StudentProfile = normalize({
      id: newId(),
      studentCode: name.trim().slice(0, 2).toUpperCase() + Math.floor(1000 + Math.random() * 9000),
      name: name.trim().replace(/\s+/g, ' '),
      className: className.trim(),
      avatar,
      xp: 0,
      level: 1,
      greenEnergy: 0,
      badges: [],
      missions: {},
      codingLab: {},
      attempts: [],
      reflections: [],
      createdAt: new Date().toISOString(),
    })
    replace(p)
  }

  // ---- helpers -------------------------------------------------------------
  const grantTickets = (p: StudentProfile, rewardKey: string, n: number): ArcadeState => {
    const a = { ...emptyArcade(), ...(p.arcade ?? {}) }
    if (a.rewarded.includes(rewardKey)) return a
    return { ...a, tickets: a.tickets + n, rewarded: [...a.rewarded, rewardKey] }
  }

  /** drafts with one more `kind` this week */
  const counted = (p: StudentProfile, kind: WeekKind) => ({ ...(p.drafts ?? {}), [WEEK_KEY]: bump(readWeek(p.drafts), kind) })
  const countWeek = (kind: WeekKind) => mutate((p) => ({ ...p, drafts: counted(p, kind) }))

  // ---- shop -----------------------------------------------------------------
  const buyItem = (itemId: string) => {
    const cur = profileRef.current
    const item = itemOf(itemId)
    if (!cur || !item || !onSale(item, currentSeason()?.id ?? null)) return false
    const shop = readShop(cur.drafts)
    const a = { ...emptyArcade(), ...(cur.arcade ?? {}) }
    if (shop.own.includes(itemId) || a.tickets < item.price) return false
    mutate((p) => {
      const s = readShop(p.drafts)
      const arc = { ...emptyArcade(), ...(p.arcade ?? {}) }
      // wear it at once: that is why it was bought
      return { ...p, arcade: { ...arc, tickets: arc.tickets - item.price }, drafts: { ...(p.drafts ?? {}), [SHOP_KEY]: { ...s, own: [...s.own, itemId], [item.slot]: itemId } } }
    })
    return true
  }
  const wearItem = (slot: Slot, itemId: string | null) =>
    mutate((p) => {
      const s = readShop(p.drafts)
      if (itemId && (!s.own.includes(itemId) || itemOf(itemId)?.slot !== slot)) return null
      return { ...p, drafts: { ...(p.drafts ?? {}), [SHOP_KEY]: { ...s, [slot]: itemId ?? undefined } } }
    })

  const isMissionUnlocked = (missionId: string) => {
    if (!profile) return false
    return missionLockReason(profile, missionId) === null
  }

  const recordMissionResult: StudentContextValue['recordMissionResult'] = (missionId, result, reflectionInput) => {
    mutate((profile) => {
      const prevState = profile.missions[missionId] ?? { status: 'unlocked', bestScore: 0, attempts: 0 }
      const attemptNumber = prevState.attempts + 1
      const attempt: MissionAttempt = {
        missionId,
        attemptNumber,
        score: result.score,
        maxScore: result.maxScore,
        correctCount: result.correctCount,
        wrongCount: result.wrongCount,
        errorTypes: result.errorTypes,
        timeSeconds: result.timeSeconds,
        completedAt: new Date().toISOString(),
      }
      const reflection: Reflection = { missionId, createdAt: new Date().toISOString(), ...reflectionInput }

      const passed = result.score / result.maxScore >= 0.6
      const xpGain = Math.round(result.score * 0.6)
      const energyGain = Math.round(result.score * 0.3)

      const newBadges: Badge[] = [...profile.badges]
      const def = MISSIONS.find((m) => m.id === missionId)
      if (passed && !newBadges.find((b) => b.id === `badge_${missionId}`)) {
        newBadges.push({ id: `badge_${missionId}`, name: `${def?.title ?? missionId} สำเร็จ`, icon: '🏅', earnedAt: new Date().toISOString() })
      }

      const newMissions = { ...profile.missions }
      newMissions[missionId] = {
        status: passed ? 'completed' : prevState.status === 'completed' ? 'completed' : 'in_progress',
        bestScore: Math.max(prevState.bestScore, result.score),
        attempts: attemptNumber,
        lastAttemptAt: attempt.completedAt,
      }
      if (passed) {
        const nextDef = MISSIONS.find((m) => m.unlockRequires === def?.id)
        if (nextDef && newMissions[nextDef.id]?.status === 'locked') {
          newMissions[nextDef.id] = { ...newMissions[nextDef.id], status: 'unlocked' }
        }
      }

      syncAttempt(profile.id, attempt)
      syncReflection(profile.id, reflection)

      const newXp = profile.xp + xpGain
      return {
        ...profile,
        xp: newXp,
        level: Math.floor(newXp / 150) + 1,
        greenEnergy: profile.greenEnergy + energyGain,
        badges: newBadges,
        missions: newMissions,
        attempts: [...profile.attempts, attempt],
        reflections: [...profile.reflections, reflection],
        arcade: passed ? grantTickets(profile, `mission:${missionId}`, TICKET_REWARDS.missionPass) : profile.arcade,
        drafts: passed ? counted(profile, 'mission') : profile.drafts,
      }
    })
  }

  const recordLabLevel = (levelId: string, fraction: number) => {
    mutate((profile) => {
      const lab = profile.codingLab ?? initialLabMap()
      const prevState: LabLevelState = lab[levelId] ?? { status: 'unlocked', bestScore: 0, attempts: 0 }
      const score = Math.round(fraction * 100)
      const passed = fraction >= 0.7

      const newLab = { ...lab }
      newLab[levelId] = {
        status: passed ? 'completed' : prevState.status === 'completed' ? 'completed' : 'unlocked',
        bestScore: Math.max(prevState.bestScore, score),
        attempts: prevState.attempts + 1,
      }
      if (passed) {
        const idx = LAB_LEVELS.findIndex((l) => l.id === levelId)
        const next = LAB_LEVELS[idx + 1]
        if (next && (!newLab[next.id] || newLab[next.id].status === 'locked')) {
          newLab[next.id] = { status: 'unlocked', bestScore: 0, attempts: 0 }
        }
      }
      const newXp = profile.xp + (passed ? 15 : 5)
      return {
        ...profile,
        xp: newXp,
        level: Math.floor(newXp / 150) + 1,
        greenEnergy: profile.greenEnergy + (passed ? 10 : 3),
        codingLab: newLab,
        arcade: passed ? grantTickets(profile, `lab:${levelId}`, TICKET_REWARDS.labPass) : profile.arcade,
        drafts: passed ? counted(profile, 'lab') : profile.drafts,
      }
    })
  }

  const recordAssessment: StudentContextValue['recordAssessment'] = (type, scoreBySkill) => {
    mutate((profile) => {
      const totalCorrect = Object.values(scoreBySkill).reduce((sum, s) => sum + s.correct, 0)
      const totalQuestions = Object.values(scoreBySkill).reduce((sum, s) => sum + s.total, 0)
      const result = { type, totalScore: totalCorrect, maxScore: totalQuestions, scoreBySkill, takenAt: new Date().toISOString() }
      return { ...profile, ...(type === 'pre' ? { preTest: result } : { postTest: result }) }
    })
  }

  // ---- Green Habits -------------------------------------------------------
  const checkInToday = () => {
    const cur = profileRef.current
    if (!cur) return false
    const t = todayKey()
    if (habitsOf(cur).checkInDays.includes(t)) return false
    mutate((p) => {
      const h = habitsOf(p)
      return {
        ...p,
        greenEnergy: p.greenEnergy + CHECK_IN_ENERGY,
        habits: { ...h, checkInDays: [...h.checkInDays, t] },
        arcade: grantTickets(p, `checkin:${t}`, TICKET_REWARDS.checkIn),
        drafts: counted(p, 'checkin'),
      }
    })
    return true
  }

  const logEcoAction = (actionId: string, note: string) => {
    const cur = profileRef.current
    if (!cur || didEcoActionToday(habitsOf(cur))) return false
    const t = todayKey()
    const entry = { id: newId(), actionId, note: note.trim(), date: t, createdAt: new Date().toISOString() }
    mutate((p) => {
      const h = habitsOf(p)
      return {
        ...p,
        greenEnergy: p.greenEnergy + ECO_ACTION_ENERGY,
        habits: { ...h, ecoActions: [...h.ecoActions, entry] },
        arcade: grantTickets(p, `eco:${t}`, TICKET_REWARDS.ecoAction),
        drafts: counted(p, 'eco'),
      }
    })
    return true
  }

  const updateHabits = (fn: (h: GreenHabits) => GreenHabits) => mutate((p) => ({ ...p, habits: fn(habitsOf(p)) }))

  const savePledge = (pledgeIds: string[]) => {
    // also closes the orientation — both must land in one update
    updateHabits((cur) => ({ ...cur, pledgeIds, tutorialDone: true, pledgeAt: cur.pledgeAt ?? new Date().toISOString() }))
  }
  const completeTutorial = () => updateHabits((cur) => ({ ...cur, tutorialDone: true }))

  const setAvatar = (avatar: AvatarId) => mutate((p) => ({ ...p, avatar }))

  const saveDraft = (key: string, value: unknown | null) =>
    mutate((p) => {
      const drafts = { ...(p.drafts ?? {}) }
      if (value === null) delete drafts[key]
      else drafts[key] = value
      return { ...p, drafts }
    })

  // ---- Green Arcade ---------------------------------------------------------
  const spendTicket = () => {
    const cur = profileRef.current
    const a = { ...emptyArcade(), ...(cur?.arcade ?? {}) }
    if (!cur || a.tickets <= 0) return false
    mutate((p) => {
      const arc = { ...emptyArcade(), ...(p.arcade ?? {}) }
      return { ...p, arcade: { ...arc, tickets: arc.tickets - 1, plays: arc.plays + 1 }, drafts: counted(p, 'arcade') }
    })
    return true
  }

  const claimTickets = (rewardKeys: string[], each: number) => {
    const paid = profileRef.current?.arcade?.rewarded ?? []
    const fresh = rewardKeys.filter((k) => !paid.includes(k))
    if (!profileRef.current || !fresh.length) return false
    mutate((p) => ({ ...p, arcade: fresh.reduce((a, k) => grantTickets({ ...p, arcade: a }, k, each), { ...emptyArcade(), ...(p.arcade ?? {}) }) }))
    return true
  }

  const recordArcadeScore = (gameId: string, score: number) => {
    const cur = profileRef.current
    const prevBest = cur?.arcade?.best?.[gameId] ?? 0
    const isBest = score > prevBest
    if (isBest) {
      mutate((p) => {
        const arc = { ...emptyArcade(), ...(p.arcade ?? {}) }
        return { ...p, arcade: { ...arc, best: { ...arc.best, [gameId]: score } } }
      })
    }
    return { isBest }
  }

  const resetProfile = () => {
    clearActiveProfile()
    profileRef.current = null
    setProfile(null)
  }

  const heroLevelName = useMemo(() => (profile ? getHeroLevel(profile.xp) : 'GREEN ROOKIE'), [profile])

  return (
    <StudentContext.Provider
      value={{
        profile,
        createProfile,
        loginWithPassword,
        logout,
        recordMissionResult,
        recordLabLevel,
        recordAssessment,
        checkInToday,
        logEcoAction,
        savePledge,
        completeTutorial,
        setAvatar,
        saveDraft,
        spendTicket,
        claimTickets,
        recordArcadeScore,
        countWeek,
        buyItem,
        wearItem,
        heroLevelName,
        isMissionUnlocked,
        resetProfile,
      }}
    >
      {children}
    </StudentContext.Provider>
  )
}

export function useStudent() {
  const ctx = useContext(StudentContext)
  if (!ctx) throw new Error('useStudent must be used within StudentProvider')
  return ctx
}
