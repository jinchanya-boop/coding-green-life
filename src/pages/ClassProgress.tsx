import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AmbientBackground } from '../components/AmbientBackground'
import { Avatar } from '../components/Avatar'
import { ClassForest, ClassTreeCard } from '../components/ClassTree'
import { TermBar } from '../components/TermBar'
import { useTeacher } from '../components/TeacherGate'
import { useStudent } from '../context/StudentContext'
import { MISSIONS } from '../data/missions'
import { byMission, classesOf, nextGoal, rank, stats, timeAgo, toPlayers, type Player, type Ranked, type RosterRow } from '../lib/classBoard'
import { fluent } from '../lib/fluent'
import { fetchClassRoster } from '../lib/supabase'
import type { AvatarId } from '../types'

const REFRESH_MS = 60_000
const CHIPS_SHOWN = 14
const ALL = 'all'

/** Profiles kept in this browser, for offline/demo use. */
function localRows(): RosterRow[] {
  const rows: RosterRow[] = []
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key?.startsWith('cgl_student_')) continue
    try {
      const p = JSON.parse(localStorage.getItem(key) || '{}')
      if (p.id) rows.push({ id: p.id, name: p.name ?? '', class_name: p.className ?? '', avatar: p.avatar ?? 'fern', xp: p.xp ?? 0, missions: p.missions ?? {}, updated_at: p.updatedAt ?? p.createdAt })
    } catch {
      /* skip a broken local copy */
    }
  }
  return rows
}

function StatTile({ pic, value, of, label }: { pic: string; value: number; of?: number; label: string }) {
  return (
    <div className="glass rounded-2xl p-3.5 flex items-center gap-3">
      <img src={fluent(pic)} alt="" className="w-11 h-11 shrink-0" />
      <div className="min-w-0">
        <p className="font-display text-2xl font-semibold leading-none">
          {value.toLocaleString()}
          {of !== undefined && <span className="text-sm font-normal text-[var(--color-ink-dim)]"> / {of.toLocaleString()}</span>}
        </p>
        <p className="text-xs text-[var(--color-ink-dim)] mt-1 leading-snug">{label}</p>
      </div>
    </div>
  )
}

const MEDALS = ['1st_place_medal', '2nd_place_medal', '3rd_place_medal']

function Podium({ p, meId, showClass, order }: { p: Ranked; meId?: string; showClass: boolean; order: number }) {
  const first = p.pos === 1
  return (
    <li
      className={`rounded-2xl px-2 pb-3 text-center min-w-0 flex flex-col items-center ${first ? 'pt-3 sm:pb-6' : 'pt-3'}`}
      style={{
        order,
        background: first ? 'linear-gradient(180deg, rgba(244,185,66,0.28), rgba(244,185,66,0.06))' : 'rgba(255,255,255,0.04)',
        border: `1.5px solid ${p.id === meId ? 'var(--color-mint)' : first ? 'var(--color-gold)' : 'var(--color-surface-3)'}`,
      }}
    >
      <img src={fluent(MEDALS[p.pos - 1])} alt={`อันดับ ${p.pos}`} className={first ? 'w-14 h-14' : 'w-11 h-11'} />
      <div className="my-1.5">
        <Avatar id={p.avatar as AvatarId} size={first ? 60 : 46} />
      </div>
      <p className={`font-display font-semibold break-words leading-tight w-full ${first ? 'text-lg' : 'text-base'}`}>{p.nick}</p>
      {p.id === meId && <span className="text-xs text-[var(--color-mint)]">เธอเอง!</span>}
      {showClass && <p className="text-xs text-[var(--color-ink-dim)]">{p.className}</p>}
      <p className="text-xs text-[var(--color-ink-dim)] mt-1">
        {p.passed} ด่าน · {p.score} คะแนน
      </p>
    </li>
  )
}

function RankRow({ p, me, showClass }: { p: Ranked; me: boolean; showClass: boolean }) {
  return (
    <li
      className="flex items-center gap-3 rounded-xl px-3 py-2 border"
      style={{ background: me ? 'rgba(94,234,212,0.12)' : 'var(--color-surface)', borderColor: me ? 'var(--color-mint)' : 'var(--color-surface-3)' }}
    >
      {p.pos <= 3 ? (
        <img src={fluent(MEDALS[p.pos - 1])} alt={`อันดับ ${p.pos}`} className="w-7 h-7 shrink-0" />
      ) : (
        <span className="font-display text-lg font-semibold min-w-7 text-center shrink-0 tabular-nums">{p.pos}</span>
      )}
      <Avatar id={p.avatar as AvatarId} size={34} />
      <p className="flex-1 min-w-0 truncate">
        <span className="font-display font-medium">{p.nick}</span>
        {me && <span className="text-xs text-[var(--color-mint)]"> (เธอ)</span>}
        {showClass && <span className="block text-xs leading-tight text-[var(--color-ink-dim)]">{p.className}</span>}
      </p>
      <p className="text-xs text-[var(--color-ink-dim)] shrink-0 text-right tabular-nums">
        {p.passed} ด่าน
        <br />
        {p.score} คะแนน
      </p>
    </li>
  )
}

function Who({ p, me, showClass }: { p: Player; me: boolean; showClass: boolean }) {
  return (
    <li
      title={`${p.className} · เล่นล่าสุด ${timeAgo(p.lastSeen)}`}
      className="flex items-center gap-1.5 rounded-full pl-1 pr-3 py-1 text-sm max-w-full"
      style={me ? { background: 'var(--color-mint)', color: 'var(--color-bg-deep)', fontWeight: 600 } : { background: 'var(--color-surface-2)' }}
    >
      <Avatar id={p.avatar as AvatarId} size={22} />
      <span className="truncate">
        {p.nick}
        {showClass && <span className="text-xs opacity-75"> {p.className}</span>}
      </span>
    </li>
  )
}

/** Where everyone is: one bar (how many) and the names for each mission. */
function MissionMap({ players, meId, showClass }: { players: Player[]; meId?: string; showClass: boolean }) {
  const [open, setOpen] = useState<number | null>(null)
  const groups = byMission(players)
  const most = Math.max(1, ...groups.map((g) => g.length))
  return (
    <ol className="space-y-2.5">
      {groups.map((all, i) => {
        const m = MISSIONS[i]
        // "me" first, so nobody has to hunt for themselves
        const g = [...all].sort((a, b) => Number(b.id === meId) - Number(a.id === meId))
        const shown = open === i ? g : g.slice(0, CHIPS_SHOWN)
        return (
          <li key={m?.id ?? 'done'} className="rounded-2xl p-3 border" style={{ background: 'var(--color-surface)', borderColor: m ? 'var(--color-surface-3)' : 'var(--color-gold)' }}>
            <div className="flex items-center gap-3">
              {m ? <span className="text-2xl w-9 text-center shrink-0">{m.icon}</span> : <img src={fluent('trophy')} alt="" className="w-9 h-9 shrink-0" />}
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="font-display font-medium truncate">{m ? `${m.code} ${m.title}` : `จบครบ ${MISSIONS.length} ด่าน`}</p>
                  <p className="shrink-0 text-sm tabular-nums">{g.length} คน</p>
                </div>
                <div className="h-2 mt-1 rounded bg-[var(--color-surface-2)]" aria-hidden>
                  <div className="h-full rounded" style={{ width: `${(g.length / most) * 100}%`, background: 'var(--color-mint)' }} />
                </div>
              </div>
            </div>
            {g.length > 0 && (
              <ul className="flex flex-wrap gap-1.5 mt-3">
                {shown.map((p) => (
                  <Who key={p.id} p={p} me={p.id === meId} showClass={showClass} />
                ))}
                {g.length > CHIPS_SHOWN && (
                  <li>
                    <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i} className="btn-ghost rounded-full px-3 py-1.5 text-sm">
                      {open === i ? 'ย่อรายชื่อ' : `ดูอีก ${g.length - CHIPS_SHOWN} คน`}
                    </button>
                  </li>
                )}
              </ul>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/** Participation board: who has come in, who is at which mission, and the TOP 10. */
export default function ClassProgress({ teacher = false }: { teacher?: boolean }) {
  const navigate = useNavigate()
  const { profile } = useStudent()
  const session = useTeacher()
  const term = teacher ? session?.viewTerm : profile?.term
  const me = teacher ? undefined : profile?.id

  const [rows, setRows] = useState<RosterRow[] | null>(null)
  const [loadedAt, setLoadedAt] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const [scope, setScope] = useState<string>(teacher ? ALL : (profile?.className ?? ALL))
  const [showAbsent, setShowAbsent] = useState(false)
  const fsRef = useRef<HTMLDivElement>(null)
  const [full, setFull] = useState(false)

  const load = useCallback(async () => {
    try {
      const data = (await fetchClassRoster(term)) as RosterRow[]
      setRows(data.length ? data : localRows())
      setLoadedAt(Date.now())
      setFailed(false)
    } catch {
      setRows((old) => old ?? localRows())
      setFailed(true)
    }
  }, [term])

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === 'visible') void load()
    }
    tick()
    const t = setInterval(tick, REFRESH_MS)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [load])

  useEffect(() => {
    const on = () => setFull(document.fullscreenElement === fsRef.current)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])

  const everyone = useMemo(() => toPlayers(rows ?? []), [rows])
  const classes = useMemo(() => classesOf(everyone), [everyone])
  const pick = scope !== ALL && classes.includes(scope) ? scope : ALL
  const players = useMemo(() => (pick === ALL ? everyone : everyone.filter((p) => p.className === pick)), [everyone, pick])
  const s = stats(players)
  const ranked = useMemo(() => rank(players), [players])
  const top = ranked.filter((p) => p.pos <= 10)
  // more than 3 people can share the first places: the others get their medal in the list
  const podium = top.slice(0, 3).filter((p) => p.pos <= 3)
  const rest = top.slice(podium.length)
  const mine = ranked.find((p) => p.id === me)
  const goal = nextGoal(ranked, me)
  const absent = players.filter((p) => !p.joined)
  const showClass = pick === ALL && classes.length > 1

  return (
    <div ref={fsRef} className="min-h-screen pb-16 relative overflow-y-auto" style={{ background: 'var(--color-bg)' }}>
      <AmbientBackground />
      <header className="border-b border-[var(--color-surface-2)] relative z-10 px-5 py-5">
        <div className="max-w-6xl mx-auto">
          <div className="flex justify-between gap-3">
            <button onClick={() => navigate(teacher ? '/teacher' : '/world')} className="text-[var(--color-ink-dim)] hover:text-[var(--color-ink)] text-sm">
              ← {teacher ? 'Teacher Dashboard' : 'Green City'}
            </button>
            {document.fullscreenEnabled && (
              <button
                onClick={() => void (full ? document.exitFullscreen() : fsRef.current?.requestFullscreen().catch(() => {}))}
                className="btn-ghost rounded-full px-3 py-1.5 text-xs"
              >
                {full ? 'ออกจากเต็มจอ' : '⛶ เต็มจอ'}
              </button>
            )}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold mt-2">เพื่อนๆ ไปถึงไหนกันแล้ว</h1>
          <p className="text-sm text-[var(--color-ink-dim)] mt-1">
            {failed
              ? 'ต่ออินเทอร์เน็ตไม่ได้ตอนนี้ ข้อมูลอาจไม่ใช่ล่าสุด ระบบจะลองใหม่เอง'
              : loadedAt
                ? `อัปเดตเองทุก 1 นาที · ล่าสุด ${new Date(loadedAt).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })} น.`
                : 'กำลังโหลด...'}
          </p>
          {teacher && !full && <TermBar />}
          {classes.length > 1 && (
            <div className="flex flex-wrap gap-2 mt-4" role="group" aria-label="เลือกห้อง">
              {[ALL, ...classes].map((c) => (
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
                  {c === ALL ? 'ทุกห้อง' : c}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {rows && (
        <main className="max-w-6xl mx-auto px-5 mt-5 relative z-10 space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile pic="student" value={s.joined} of={s.total} label="คน เข้ามาเล่นแล้ว" />
            <StatTile pic="high_voltage" value={s.today} label="คน เล่นวันนี้" />
            <StatTile pic="chequered_flag" value={s.passed} label="ด่าน ที่ทุกคนผ่านรวมกัน" />
            <StatTile pic="trophy" value={s.finished} label={`คน จบครบ ${MISSIONS.length} ด่าน`} />
          </div>

          {/* only from the real class list: a copy of one student's data is not the class */}
          {loadedAt && pick !== ALL && <ClassTreeCard key={pick} players={everyone} className={pick} mine={pick === profile?.className ? me : undefined} />}
          {loadedAt && pick === ALL && classes.length === 1 && <ClassTreeCard players={everyone} className={classes[0]} mine={me} />}
          {loadedAt && showClass && <ClassForest players={everyone} classes={classes} onPick={setScope} />}

          {s.joined === 0 ? (
            <div className="glass rounded-2xl p-8 text-center">
              <img src={fluent('hatching_chick')} alt="" className="w-20 h-20 mx-auto" />
              <p className="mt-3">{failed ? 'ยังโหลดข้อมูลเพื่อนไม่ได้ ลองเปิดใหม่อีกครั้งเมื่อต่ออินเทอร์เน็ตแล้ว' : 'ยังไม่มีใครเริ่มเล่นเลย มาเป็นคนแรกกันเถอะ!'}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-6 items-start">
              <section className="glass rounded-3xl p-4 sm:p-5">
                <h2 className="font-display text-xl font-semibold flex items-center gap-2">
                  <img src={fluent('crown')} alt="" className="w-8 h-8" /> TOP 10 {pick === ALL ? 'ทุกห้อง' : pick}
                </h2>
                <p className="text-xs text-[var(--color-ink-dim)] mt-1 mb-3">ดูจำนวนด่านที่ผ่านก่อน ถ้าเท่ากันดูคะแนนรวม แล้วดู XP</p>
                {top.length === 0 && <p className="text-sm text-[var(--color-ink-dim)] py-6 text-center">ยังไม่มีใครผ่านด่านแรก ใครจะเป็นชื่อแรกบนนี้นะ</p>}
                {podium.length > 0 && (
                  <ol className="grid grid-cols-3 gap-2 items-end mb-3">
                    {podium.map((p, i) => (
                      // winner in the middle, as on a real podium; DOM order stays 1-2-3
                      <Podium key={p.id} p={p} meId={me} showClass={showClass} order={podium.length === 3 ? [2, 1, 3][i] : i} />
                    ))}
                  </ol>
                )}
                <ol className="space-y-1.5">
                  {rest.map((p) => (
                    <RankRow key={p.id} p={p} me={p.id === me} showClass={showClass} />
                  ))}
                  {mine && mine.pos > 10 && (
                    <>
                      <li className="text-center text-[var(--color-ink-dim)]" aria-hidden>⋮</li>
                      <RankRow p={mine} me showClass={showClass} />
                    </>
                  )}
                </ol>
                {me && (pick === ALL || pick === profile?.className) && (
                  <p className="mt-3 rounded-xl px-3 py-2.5 text-sm" style={{ background: 'rgba(94,234,212,0.1)' }}>
                    {goal ?? (mine ? 'เธออยู่อันดับ 1 เก่งมาก! ลองไปช่วยเพื่อนที่ยังติดอยู่ดูนะ' : 'ผ่านด่านแรกเมื่อไหร่ ชื่อของเธอจะเริ่มมีอันดับทันที')}
                  </p>
                )}
              </section>

              <section>
                <h2 className="font-display text-xl font-semibold">ใครอยู่ด่านไหน</h2>
                <p className="text-xs text-[var(--color-ink-dim)] mt-1 mb-3">ด่านที่แต่ละคนกำลังทำอยู่ คนที่เล่นล่าสุดอยู่หน้าสุด</p>
                <MissionMap key={pick} players={players} meId={me} showClass={showClass} />
              </section>
            </div>
          )}

          {absent.length > 0 && !teacher && s.joined > 0 && (
            <p className="text-center text-sm text-[var(--color-ink-dim)]">ยังมีเพื่อนอีก {absent.length} คนที่ยังไม่ได้เริ่ม ชวนกันมาเล่นนะ</p>
          )}
          {absent.length > 0 && teacher && !full && (
            <section className="glass rounded-2xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p>
                  ยังไม่ได้เริ่มเล่น {absent.length} คน <span className="text-xs text-[var(--color-ink-dim)]">(นักเรียนเห็นแค่จำนวน ไม่เห็นชื่อ)</span>
                </p>
                <button onClick={() => setShowAbsent((v) => !v)} aria-expanded={showAbsent} className="btn-ghost rounded-full px-4 py-1.5 text-sm">
                  {showAbsent ? 'ซ่อนรายชื่อ' : 'ดูรายชื่อ'}
                </button>
              </div>
              {showAbsent && (
                <p className="text-sm mt-3 leading-relaxed">
                  {classesOf(absent).map((c) => (
                    <span key={c} className="block">
                      <b>{c}</b>: {absent.filter((p) => p.className === c).map((p) => p.nick).join(', ')}
                    </span>
                  ))}
                </p>
              )}
            </section>
          )}
        </main>
      )}
    </div>
  )
}
