import { useNavigate } from 'react-router-dom'
import { useStudent } from '../context/StudentContext'
import { burstConfetti } from '../lib/confetti'
import { fluent } from '../lib/fluent'
import { sfx } from '../lib/sfx'
import { ALL_DONE_TICKETS, QUEST_TICKETS, allDoneKey, questKey, questsOf, readWeek } from '../lib/weekly'

/** This week's three quests on the map page, with their ticket rewards. */
export function WeeklyQuests() {
  const { profile, claimTickets } = useStudent()
  const navigate = useNavigate()
  if (!profile) return null
  const now = new Date()
  const week = readWeek(profile.drafts, now)
  const quests = questsOf(week.id)
  const paid = profile.arcade?.rewarded ?? []
  const done = quests.map((q) => (week.n[q.kind] ?? 0) >= q.need)
  const allDone = done.every(Boolean)
  // Monday to Sunday: the last day is Sunday
  const daysLeft = 7 - ((now.getDay() + 6) % 7)
  const party = () => {
    burstConfetti(70)
    sfx.levelUp()
  }

  return (
    <section className="rounded-3xl p-4 sm:p-5 mb-6" style={{ background: 'linear-gradient(135deg,#1e3a8a 0%,#134e4a 100%)', border: '2px solid #7dd3fc' }}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <h2 className="font-display text-xl font-bold flex items-center gap-2">
            <img src={fluent('calendar')} alt="" className="w-8 h-8" /> ภารกิจประจำสัปดาห์
          </h2>
          <p className="text-xs text-[#bae6fd] mt-0.5">ทุกคนได้โจทย์เดียวกัน เปลี่ยนใหม่ทุกวันจันทร์ · ทำสำเร็จข้อละ 🎟 {QUEST_TICKETS}</p>
        </div>
        <span className="chip shrink-0 !text-[#bae6fd]">{daysLeft === 1 ? 'วันสุดท้าย!' : `เหลือ ${daysLeft} วัน`}</span>
      </div>
      <ul className="space-y-2">
        {quests.map((q, i) => {
          const have = Math.min(q.need, week.n[q.kind] ?? 0)
          const key = questKey(week.id, q)
          const got = paid.includes(key)
          return (
            <li key={q.id} className="rounded-2xl p-3 flex items-center gap-3" style={{ background: 'rgba(8,21,18,0.45)' }}>
              <img src={fluent(q.pic)} alt="" className="w-10 h-10 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold leading-snug">{q.text}</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <div className="flex-1 h-2 rounded bg-white/10" role="progressbar" aria-valuenow={have} aria-valuemin={0} aria-valuemax={q.need} aria-label={q.text}>
                    <div className="h-full rounded transition-all duration-500" style={{ width: `${(have / q.need) * 100}%`, background: done[i] ? 'var(--color-mint)' : '#7dd3fc' }} />
                  </div>
                  <span className="text-xs tabular-nums shrink-0">
                    {have}/{q.need}
                  </span>
                </div>
              </div>
              {got ? (
                <span className="text-sm font-semibold text-[var(--color-mint)] shrink-0">✓ รับแล้ว</span>
              ) : done[i] ? (
                <button
                  onClick={() => claimTickets([key], QUEST_TICKETS) && party()}
                  className="btn-gold rounded-xl px-3 min-h-10 text-sm font-display font-semibold shrink-0"
                >
                  รับ 🎟 {QUEST_TICKETS}
                </button>
              ) : (
                <button onClick={() => navigate(q.to)} className="btn-ghost rounded-xl px-3 min-h-10 text-sm shrink-0">
                  ไปทำ →
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {allDone && !paid.includes(allDoneKey(week.id)) ? (
        <button onClick={() => claimTickets([allDoneKey(week.id)], ALL_DONE_TICKETS) && party()} className="btn-gold w-full rounded-xl min-h-12 mt-3 font-display font-bold">
          🏆 ครบทั้ง 3 ข้อ! รับโบนัสอีก 🎟 {ALL_DONE_TICKETS}
        </button>
      ) : (
        <p className="text-xs text-center text-[#bae6fd] mt-3">{allDone ? '🏆 สัปดาห์นี้ครบทุกข้อแล้ว เก่งมาก! วันจันทร์มีโจทย์ใหม่' : `ทำครบทั้ง 3 ข้อ ได้โบนัสอีก 🎟 ${ALL_DONE_TICKETS}`}</p>
      )}
    </section>
  )
}
