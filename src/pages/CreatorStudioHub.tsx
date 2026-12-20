import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { AmbientBackground } from '../components/AmbientBackground'
import { GameCard, Stars } from '../components/GameShelf'
import { TICKET_REWARDS, useStudent } from '../context/StudentContext'
import { projectType } from '../data/creatorStudioContent'
import { EMPTY_ANSWERS, type CreatorAnswers } from '../games/creator/creatorContent'
import { readMyGame } from '../games/lab/labContent'
import { GAME_TYPE, groupByProject, isChanged, packM5, packM7, readGame, shelfOrder, type FeedbackRow, type GameSource, type ProjectRow, type SharedGame } from '../lib/classArcade'
import { nicknames } from '../lib/classBoard'
import { REVIEWS_PER_TICKET, REVIEW_TICKETS_MAX, reviewKeys } from '../lib/classTree'
import { burstConfetti } from '../lib/confetti'
import { fluent } from '../lib/fluent'
import { sfx } from '../lib/sfx'
import { deleteProject, fetchAllFeedback, fetchAllProjects, fetchClassRoster, saveProject } from '../lib/supabase'

const PAGE = 12
interface Mate {
  id: string
  name: string
  class_name: string
}
interface Data {
  projects: ProjectRow[]
  feedback: FeedbackRow[]
  mates: Mate[]
}
const BTN = 'rounded-xl px-4 min-h-11 text-sm'

interface SlotProps {
  from: GameSource
  /** the game as it is now in this student's account */
  name?: string
  hero?: string
  /** the game on the shelf */
  row?: ProjectRow
  changed: boolean
  stars: ReactNode
  busy: boolean
  onShare: () => void
  onRemove: () => void
}
/** My game from one mission: make it → put it on the shelf → see its stars. */
function MySlot({ from, name, hero, row, changed, stars, busy, onShare, onRemove }: SlotProps) {
  const navigate = useNavigate()
  const [sure, setSure] = useState(false)
  const pic = hero ?? (row && readGame(row)?.game.hero)
  return (
    <div className="rounded-2xl p-4 flex gap-3 items-start border" style={{ background: 'var(--color-surface)', borderColor: row ? 'var(--color-gold)' : 'var(--color-surface-3)' }}>
      <img src={fluent(pic ?? 'video_game')} alt="" className={`w-14 h-14 shrink-0 ${pic ? '' : 'grayscale opacity-50'}`} />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-[var(--color-ink-dim)]">{from === 'm5' ? 'เกมจาก M5 Green Game Lab' : 'เกมจาก M7 Green Game Creator'}</p>
        <p className="font-display font-semibold break-words">{name ?? row?.title ?? 'ยังไม่ได้สร้าง'}</p>
        {row && <p className="text-sm mt-0.5">อยู่บนตู้แล้ว · {stars}</p>}
        <div className="flex flex-wrap gap-2 mt-2.5">
          {!name && !row && (
            <button onClick={() => navigate(`/mission/${from}`)} className={`btn-ghost ${BTN}`}>
              ไปสร้างเกม
            </button>
          )}
          {name && (!row || changed) && !sure && (
            <button disabled={busy} onClick={onShare} className={`btn-gold font-semibold ${BTN}`}>
              {row ? 'อัปเดตเกมบนตู้' : '🚀 ส่งขึ้นตู้เกม'}
            </button>
          )}
          {row && !sure && (
            <>
              <button onClick={() => navigate(`/studio/project/${row.id}`)} className={`btn-primary ${BTN}`}>
                ดูดาวจากเพื่อน
              </button>
              <button onClick={() => setSure(true)} className={`btn-ghost ${BTN}`}>
                เอาลง
              </button>
            </>
          )}
          {row && sure && (
            <>
              <p className="w-full text-sm text-[var(--color-coral)]">ดาวและความเห็นของเกมนี้จะหายไปด้วย เอาลงเลยไหม?</p>
              <button
                disabled={busy}
                onClick={() => {
                  setSure(false)
                  onRemove()
                }}
                className={`btn-ghost ${BTN}`}
              >
                เอาลงเลย
              </button>
              <button onClick={() => setSure(false)} className={`btn-primary ${BTN}`}>
                ไม่เอาลง
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/** ตู้เกมของห้อง: send in your own game, play friends' games, give stars. */
export default function CreatorStudioHub() {
  const { profile, claimTickets } = useStudent()
  const navigate = useNavigate()
  const [data, setData] = useState<Data | null>(null)
  const [failed, setFailed] = useState(false)
  const [tries, setTries] = useState(0)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [myClass, setMyClass] = useState(true)
  const [limit, setLimit] = useState(PAGE)
  const term = profile?.term

  useEffect(() => {
    let gone = false
    Promise.all([fetchAllProjects(), fetchAllFeedback(), fetchClassRoster(term)])
      .then(([projects, feedback, mates]) => {
        if (gone) return
        setData({ projects: projects as unknown as ProjectRow[], feedback: feedback as unknown as FeedbackRow[], mates: mates as Mate[] })
        setFailed(false)
      })
      .catch(() => !gone && setFailed(true))
    return () => {
      gone = true
    }
  }, [term, tries])

  if (!profile) return null
  const me = profile.id
  const feedback = groupByProject(data?.feedback ?? [])
  const mates = new Map((data?.mates ?? []).map((m) => [m.id, m]))
  const nick = nicknames(data?.mates ?? [])
  const by = (id: string) => `${nick.get(id) ?? 'เพื่อน'} · ${mates.get(id)?.class_name ?? ''}`

  // ---- my games
  const myRows = (data?.projects ?? []).filter((p) => p.student_id === me)
  const onShelf = (from: GameSource) => myRows.find((p) => readGame(p)?.from === from)
  const m5 = readMyGame(profile.drafts)
  const raw7 = profile.drafts?.m7Game as Partial<CreatorAnswers> | undefined
  const m7 = raw7?.code && raw7.gameName ? { ...EMPTY_ANSWERS, ...raw7 } : null
  const slots = [
    { from: 'm5' as const, name: m5?.name, hero: m5?.hero, packed: m5 && packM5(m5) },
    { from: 'm7' as const, name: m7?.gameName, hero: m7?.hero, packed: m7 && packM7(m7) },
  ]
  const share = async (from: GameSource, packed: Record<string, unknown>) => {
    setBusy(true)
    setNote(null)
    const old = onShelf(from)
    const row = { id: old?.id ?? crypto.randomUUID(), student_id: me, ...packed, updated_at: new Date().toISOString() }
    try {
      await saveProject(row)
      setData((d) => d && { ...d, projects: [{ ...old, ...row } as unknown as ProjectRow, ...d.projects.filter((p) => p.id !== row.id)] })
      setNote({ ok: true, text: old ? 'อัปเดตเกมบนตู้แล้ว' : 'เกมของเธอขึ้นตู้แล้ว! รอดาวจากเพื่อนๆ ได้เลย' })
      if (!old) burstConfetti(90)
      sfx.levelUp()
    } catch {
      setNote({ ok: false, text: 'ส่งไม่สำเร็จ เกมยังอยู่กับเธอ ไม่หายไปไหน ลองใหม่อีกครั้งนะ' })
    } finally {
      setBusy(false)
    }
  }
  const remove = async (row: ProjectRow) => {
    setBusy(true)
    try {
      await deleteProject(row.id)
      setData((d) => d && { ...d, projects: d.projects.filter((p) => p.id !== row.id) })
      setNote({ ok: true, text: 'เอาลงจากตู้แล้ว ส่งขึ้นใหม่ได้ทุกเมื่อ' })
    } catch {
      setNote({ ok: false, text: 'เอาลงไม่สำเร็จ ลองใหม่อีกครั้งนะ' })
    } finally {
      setBusy(false)
    }
  }

  // ---- friends
  const theirs = (data?.projects ?? []).filter((p) => p.student_id !== me && mates.has(p.student_id) && (!myClass || mates.get(p.student_id)?.class_name === profile.className))
  const games = shelfOrder(
    theirs.map((row) => ({ row, g: readGame(row) })).filter((x): x is { row: ProjectRow; g: SharedGame } => !!x.g),
    feedback,
    me,
  )
  const written = [...myRows, ...theirs].filter((p) => p.project_type !== GAME_TYPE)
  const given = (data?.feedback ?? []).filter((f) => f.reviewer_student_id === me).length

  const gifts = reviewKeys(given).filter((k) => !profile.arcade?.rewarded.includes(k))
  const nextGift = Math.min(REVIEW_TICKETS_MAX, Math.floor(given / REVIEWS_PER_TICKET) + 1) * REVIEWS_PER_TICKET
  const claim = () => {
    if (!claimTickets(gifts, TICKET_REWARDS.review)) return
    burstConfetti(80)
    sfx.levelUp()
  }

  return (
    <div className="min-h-screen eco-grid-bg pb-16 relative">
      <AmbientBackground />
      <header className="relative z-10 max-w-4xl mx-auto px-5 pt-4">
        <button onClick={() => navigate('/world')} className="text-[var(--color-ink-dim)] hover:text-[var(--color-ink)] text-sm">
          ← Green City
        </button>
        <div className="flex items-center gap-3 mt-3">
          <img src={fluent('video_game')} alt="" className="w-14 h-14" />
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold">ตู้เกมของห้อง</h1>
            <p className="text-sm text-[var(--color-ink-dim)]">ส่งเกมที่เธอสร้าง ให้เพื่อนเล่นจริง แล้วให้ดาวกัน</p>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-5 mt-5 space-y-7 relative z-10">
        {failed && (
          <div className="rounded-xl p-4 text-sm flex flex-wrap items-center justify-between gap-3" style={{ border: '1px solid var(--color-gold)' }}>
            <span>ตอนนี้ต่ออินเทอร์เน็ตไม่ได้ จึงยังไม่เห็นตู้เกม ผลงานไม่ได้หายไปไหน</span>
            <button onClick={() => setTries(tries + 1)} className={`btn-ghost ${BTN}`}>
              ลองใหม่
            </button>
          </div>
        )}
        {!data && !failed && <p className="text-sm text-[var(--color-ink-dim)]">กำลังโหลด...</p>}

        {data && (
          <>
            <section>
              <h2 className="font-display text-xl font-semibold mb-3">เกมของฉัน</h2>
              {note && (
                <p role="status" className="rounded-xl px-4 py-3 mb-3 font-semibold" style={{ background: note.ok ? 'rgba(94,234,212,0.14)' : 'rgba(242,118,92,0.14)' }}>
                  {note.ok ? '🎉' : '⚠️'} {note.text}
                </p>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {slots.map((s) => {
                  const row = onShelf(s.from)
                  return (
                    <MySlot
                      key={s.from}
                      from={s.from}
                      name={s.name}
                      hero={s.hero}
                      row={row}
                      changed={!!row && !!s.packed && isChanged(row, s.packed)}
                      stars={row && <Stars list={feedback.get(row.id) ?? []} />}
                      busy={busy}
                      onShare={() => s.packed && void share(s.from, s.packed)}
                      onRemove={() => row && void remove(row)}
                    />
                  )
                })}
              </div>
            </section>

            <section>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
                <h2 className="font-display text-xl font-semibold">เกมของเพื่อน</h2>
                <div className="flex gap-2" role="group" aria-label="เลือกห้อง">
                  {[true, false].map((v) => (
                    <button
                      key={String(v)}
                      aria-pressed={myClass === v}
                      onClick={() => {
                        setMyClass(v)
                        setLimit(PAGE)
                      }}
                      className="rounded-full px-4 min-h-10 text-sm border"
                      style={
                        myClass === v
                          ? { background: 'var(--color-mint)', borderColor: 'var(--color-mint)', color: 'var(--color-bg-deep)', fontWeight: 600 }
                          : { background: 'var(--color-surface)', borderColor: 'var(--color-surface-3)' }
                      }
                    >
                      {v ? profile.className : 'ทุกห้อง'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                <p className="text-sm">
                  {gifts.length > 0 ? `🌟 ให้ดาวเพื่อนครบ ${given} ผลงานแล้ว รับรางวัลได้เลย` : given >= nextGift ? `🌟 ให้ดาวเพื่อนไปแล้ว ${given} ผลงาน ขอบคุณที่ช่วยเพื่อนนะ` : `ภารกิจนักวิจารณ์: เล่นแล้วให้ดาวเพื่อนครบ ${nextGift} ผลงาน รับ 🎟 ${TICKET_REWARDS.review} ใบ (ทำแล้ว ${given}/${nextGift})`}
                </p>
                {gifts.length > 0 && (
                  <button onClick={claim} className={`btn-gold font-semibold ${BTN}`}>
                    🎟 รับตั๋วเกม {gifts.length * TICKET_REWARDS.review} ใบ
                  </button>
                )}
              </div>
              {games.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {games.slice(0, limit).map(({ row, g }) => {
                    const list = feedback.get(row.id) ?? []
                    return <GameCard key={row.id} g={g} by={by(row.student_id)} list={list} done={list.some((f) => f.reviewer_student_id === me)} onOpen={() => navigate(`/studio/project/${row.id}`)} />
                  })}
                </div>
              ) : (
                <div className="glass rounded-2xl p-6 text-center">
                  <img src={fluent('hatching_chick')} alt="" className="w-16 h-16 mx-auto" />
                  <p className="mt-2">{myClass ? 'ยังไม่มีเกมจากเพื่อนในห้องนี้ ลองกด “ทุกห้อง” ดูนะ' : 'ยังไม่มีเกมจากเพื่อนเลย มาเป็นคนแรกกัน!'}</p>
                </div>
              )}
              {games.length > limit && (
                <button onClick={() => setLimit(limit + PAGE)} className="btn-ghost w-full rounded-xl min-h-11 mt-3">
                  ดูเพิ่มอีก {games.length - limit} เกม
                </button>
              )}
            </section>

            <section>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div>
                  <h2 className="font-display text-xl font-semibold">ผลงานแบบเขียน</h2>
                  <p className="text-sm text-[var(--color-ink-dim)]">นิทาน แคมเปญรักษ์โลก หรือไอเดียแก้ปัญหา</p>
                </div>
                <button onClick={() => navigate('/studio/new')} className={`btn-ghost ${BTN}`}>
                  ✏️ เขียนผลงานใหม่
                </button>
              </div>
              <div className="space-y-2">
                {written.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => navigate(`/studio/project/${p.id}`)}
                    className="w-full flex items-center gap-3 rounded-xl p-3.5 border text-left"
                    style={{ background: 'var(--color-surface)', borderColor: 'var(--color-surface-3)' }}
                  >
                    <span className="text-2xl">{projectType(p.project_type).icon}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block font-medium truncate">{p.title}</span>
                      <span className="block text-sm text-[var(--color-ink-dim)]">
                        {p.student_id === me ? 'ของฉัน' : by(p.student_id)} · <Stars list={feedback.get(p.id) ?? []} />
                      </span>
                    </span>
                    <span aria-hidden>→</span>
                  </button>
                ))}
                {written.length === 0 && <p className="text-sm text-[var(--color-ink-dim)]">ยังไม่มีผลงานแบบเขียน</p>}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  )
}
