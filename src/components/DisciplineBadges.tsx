import type { StudentProfile } from '../types'
import { DISCIPLINE_BADGES, disciplineScore } from '../data/greenHabits'

export function DisciplineBadges({ profile, compact = false }: { profile: StudentProfile; compact?: boolean }) {
  const score = disciplineScore(profile)
  return (
    <section className="glass rounded-3xl p-5 mb-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display text-lg font-semibold">เหรียญวินัย & รักษ์โลก</h2>
          <p className="text-xs text-[var(--color-ink-dim)]">ได้จากการกระทำ ไม่ใช่แค่คะแนน — เช็กอิน สะท้อนคิด ไม่ยอมแพ้ ทำดีต่อโลก</p>
        </div>
        <div className="relative w-14 h-14 shrink-0" title="ดัชนีวินัย">
          <svg viewBox="0 0 36 36" className="w-14 h-14 -rotate-90">
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--color-surface-3)" strokeWidth="3" />
            <circle
              cx="18"
              cy="18"
              r="15.5"
              fill="none"
              stroke="url(#disc-grad)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray={`${(score / 100) * 97.4} 97.4`}
              style={{ transition: 'stroke-dasharray .6s' }}
            />
            <defs>
              <linearGradient id="disc-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#F4B942" />
                <stop offset="100%" stopColor="#5EEAD4" />
              </linearGradient>
            </defs>
          </svg>
          <span className="absolute inset-0 flex items-center justify-center font-display text-sm font-bold">{score}</span>
        </div>
      </div>
      <div className={`grid gap-2 ${compact ? 'grid-cols-4 sm:grid-cols-7' : 'grid-cols-2 sm:grid-cols-3'}`}>
        {DISCIPLINE_BADGES.map((b) => {
          const { value, target } = b.progress(profile)
          const earned = value >= target
          const pct = Math.min(100, Math.round((value / target) * 100))
          return (
            <div
              key={b.id}
              title={`${b.name}: ${b.desc} (${Math.min(value, target)}/${target})`}
              className={`rounded-2xl text-center transition-all ${compact ? 'p-2' : 'p-3'}`}
              style={{
                background: earned ? 'linear-gradient(160deg, rgba(244,185,66,0.18), rgba(94,234,212,0.1))' : 'rgba(8,21,18,0.35)',
                border: `1px solid ${earned ? 'rgba(244,185,66,0.45)' : 'var(--color-surface-3)'}`,
              }}
            >
              <div className={`${compact ? 'text-2xl' : 'text-3xl'} ${earned ? '' : 'grayscale opacity-40'}`}>{b.icon}</div>
              <p className={`font-medium leading-tight mt-1 ${compact ? 'text-[10px]' : 'text-xs'}`}>{b.name}</p>
              {!compact && <p className="text-[10px] text-[var(--color-ink-faint)] mt-0.5">{b.desc}</p>}
              {!earned && (
                <div className="h-1 rounded-full bg-[var(--color-surface-3)] mt-1.5 overflow-hidden">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: 'var(--color-gold)' }} />
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
