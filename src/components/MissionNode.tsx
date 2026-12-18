import type { MissionDef, MissionState } from '../types'

const STATUS: Record<MissionState['status'], { label: string; color: string }> = {
  locked: { label: 'ยังไม่ปลดล็อก', color: 'var(--color-ink-faint)' },
  unlocked: { label: 'พร้อมเล่น', color: 'var(--color-mint)' },
  in_progress: { label: 'ยังไม่ผ่าน · ลองใหม่', color: 'var(--color-coral)' },
  completed: { label: 'สำเร็จแล้ว', color: 'var(--color-gold)' },
}

function stars(score: number) {
  if (score >= 90) return 3
  if (score >= 75) return 2
  if (score >= 60) return 1
  return 0
}

export function MissionNode({
  mission,
  state,
  accent,
  onClick,
  lockHint,
}: {
  mission: MissionDef
  state: MissionState
  accent: string
  onClick: () => void
  /** Shown instead of "ยังไม่ปลดล็อก" (e.g. "ทำ Pre-test ก่อน") */
  lockHint?: string
}) {
  const s = STATUS[state.status]
  const locked = state.status === 'locked'
  const isNext = state.status === 'unlocked'
  const starCount = state.status === 'completed' ? stars(state.bestScore) : 0

  return (
    <button
      onClick={onClick}
      disabled={locked}
      className={`group w-full flex items-center gap-4 rounded-2xl p-3.5 text-left disabled:cursor-not-allowed ${locked ? '' : 'card-hover'}`}
      style={{
        background: locked ? 'rgba(20,48,42,0.35)' : isNext ? `linear-gradient(135deg, ${accent}24, rgba(20,48,42,0.75))` : 'rgba(20,48,42,0.7)',
        border: `1.5px solid ${isNext ? accent : locked ? 'var(--color-surface-2)' : 'var(--color-surface-3)'}`,
        opacity: locked ? 0.6 : 1,
      }}
    >
      <div
        className={`relative w-14 h-14 rounded-2xl flex items-center justify-center text-2xl shrink-0 ${isNext ? 'pulse-ring' : ''}`}
        style={{ background: locked ? 'var(--color-surface)' : `${accent}1F`, border: `2px solid ${locked ? 'var(--color-surface-3)' : accent}` }}
      >
        {locked ? '🔒' : mission.icon ?? mission.order}
        {state.status === 'completed' && <span className="absolute -top-2 -right-2 text-base">🏅</span>}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-medium tracking-wide" style={{ color: locked ? 'var(--color-ink-faint)' : accent }}>
          {mission.code} · {mission.role}
        </p>
        <p className="font-display font-semibold leading-tight truncate" style={{ color: locked ? 'var(--color-ink-faint)' : 'var(--color-ink)' }}>
          {mission.title}
        </p>
        <p className="text-xs mt-0.5" style={{ color: s.color }}>
          {locked && lockHint ? lockHint : s.label}
          {state.attempts > 0 && <span className="text-[var(--color-ink-faint)]"> · ดีที่สุด {state.bestScore} · ลอง {state.attempts} ครั้ง</span>}
        </p>
      </div>
      <div className="shrink-0 text-right">
        {state.status === 'completed' ? (
          <p className="text-sm tracking-tighter" aria-label={`${starCount} ดาว`}>
            {[0, 1, 2].map((i) => (
              <span key={i} style={{ opacity: i < starCount ? 1 : 0.2 }}>
                ⭐
              </span>
            ))}
          </p>
        ) : !locked ? (
          <span className="text-[var(--color-ink-dim)] group-hover:translate-x-0.5 transition-transform inline-block">▶</span>
        ) : null}
      </div>
    </button>
  )
}
