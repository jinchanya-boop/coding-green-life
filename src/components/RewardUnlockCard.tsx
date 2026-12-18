import { useNavigate } from 'react-router-dom'
import { useStudent } from '../context/StudentContext'
import { rewardForMission } from '../data/rewardGames'

/** Shown on a mission's result screen once it is passed: "you unlocked this game". */
export function RewardUnlockCard({ missionId }: { missionId: string }) {
  const navigate = useNavigate()
  const { profile } = useStudent()
  const game = rewardForMission(missionId)
  if (!game || !profile) return null
  const tickets = profile.arcade?.tickets ?? 0
  return (
    <div
      className="rounded-3xl p-5 text-left flex gap-4 items-center pop-in"
      style={{ background: `linear-gradient(135deg, ${game.color}33, rgba(20,48,42,0.85))`, border: `1.5px solid ${game.color}` }}
    >
      <div className="text-5xl float-y shrink-0">{game.icon}</div>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-medium tracking-wide" style={{ color: game.color }}>
          🎁 ปลดล็อกเกมรางวัลใหม่!
        </p>
        <p className="font-display text-lg font-semibold leading-tight">{game.title}</p>
        <p className="text-xs text-[var(--color-ink-dim)] mt-0.5">{game.tag} · มีตั๋ว {tickets} ใบ</p>
      </div>
      <button onClick={() => navigate(`/arcade?play=${game.id}`)} disabled={tickets <= 0} className="btn-gold rounded-xl px-4 py-2.5 text-sm shrink-0">
        เล่นเลย 🎟1
      </button>
    </div>
  )
}
