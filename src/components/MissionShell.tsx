import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { ReactNode } from 'react'
import type { MissionDef } from '../types'
import { AmbientBackground } from './AmbientBackground'
import { GPAS_STEPS, gpasOfMission } from '../data/missions'
import { useStudent } from '../context/StudentContext'

/**
 * focus: the student is playing/answering — fold the knowledge box away so the
 * activity fits a 1366×768 school screen (the student can still open it).
 * wide: the activity needs more room than a reading column (e.g. flowchart + tools).
 */
export function MissionShell({ mission, children, focus = false, wide = false }: { mission: MissionDef; children: ReactNode; focus?: boolean; wide?: boolean }) {
  const navigate = useNavigate()
  const { profile } = useStudent()
  const firstTime = (profile?.missions[mission.id]?.attempts ?? 0) === 0
  const [openChoice, setConceptsOpen] = useState<boolean | null>(null)
  const conceptsOpen = openChoice ?? (firstTime && !focus)
  const current = gpasOfMission(mission.id)
  const accent = current?.color ?? 'var(--color-mint)'
  const width = wide ? 'max-w-5xl' : 'max-w-2xl'

  return (
    <div className="min-h-screen eco-grid-bg pb-16 relative">
      <AmbientBackground />
      <header className="border-b border-white/5 relative z-10" style={{ background: `linear-gradient(180deg, ${accent}14, transparent)` }}>
        <div className={`${width} mx-auto px-5 py-4 flex items-center justify-between gap-3`}>
          <button
            onClick={() => navigate('/world')}
            className="btn-ghost rounded-full px-3 py-1.5 text-xs"
            aria-label="กลับไป Green City"
          >
            ← Green City
          </button>
          {/* GPAS rail: where this mission sits in the 5 steps */}
          <div className="flex items-center gap-1" aria-label="ขั้นตอน GPAS">
            {GPAS_STEPS.map((s, i) => {
              const active = s.key === current?.key
              return (
                <div key={s.key} className="flex items-center gap-1">
                  {i > 0 && <span className="w-2 h-px" style={{ background: 'var(--color-surface-3)' }} />}
                  <span
                    title={`${s.name} · ${s.th}`}
                    className="text-[10px] font-display font-bold rounded-md px-1.5 py-0.5"
                    style={{
                      background: active ? s.color : 'transparent',
                      color: active ? 'var(--color-bg-deep)' : 'var(--color-ink-faint)',
                      border: `1px solid ${active ? s.color : 'var(--color-surface-3)'}`,
                    }}
                  >
                    {s.key}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
        <div className={`${width} mx-auto px-5 pb-5`}>
          <div className="flex flex-wrap gap-1.5 mb-2">
            <span className="chip" style={{ color: accent, borderColor: `${accent}55`, background: `${accent}14` }}>
              {mission.code} · {mission.gpas}
            </span>
            <span className="chip chip-gold">3R: {mission.threeR}</span>
          </div>
          <div className="flex items-center gap-3">
            {mission.icon && <span className="text-3xl">{mission.icon}</span>}
            <div>
              <h1 className="font-display text-2xl font-semibold leading-tight">{mission.title}</h1>
              <p className="text-sm text-[var(--color-ink-dim)]">บทบาท: {mission.role}</p>
            </div>
          </div>

          {mission.keyConcepts && mission.keyConcepts.length > 0 && (
            <div className="mt-4 glass rounded-2xl overflow-hidden">
              <button
                onClick={() => setConceptsOpen(!conceptsOpen)}
                className="w-full flex items-center justify-between px-4 py-2.5 text-sm font-medium"
                aria-expanded={conceptsOpen}
              >
                <span>📘 สรุปความรู้ที่ต้องใช้ในภารกิจนี้</span>
                <span className="text-[var(--color-ink-dim)] text-xs">{conceptsOpen ? 'ซ่อน ▲' : 'แสดง ▼'}</span>
              </button>
              {conceptsOpen && (
                <div className="px-4 pb-4 space-y-2 pop-in">
                  <ul className="space-y-1.5">
                    {mission.keyConcepts.map((k, i) => (
                      <li key={i} className="flex gap-2.5 text-sm">
                        <span className="w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5" style={{ background: `${accent}26`, color: accent }}>
                          {i + 1}
                        </span>
                        <span>{k}</span>
                      </li>
                    ))}
                  </ul>
                  {mission.ecoLink && (
                    <p className="text-xs rounded-xl px-3 py-2 mt-2" style={{ background: 'rgba(34,197,94,0.1)', color: '#A7F3D0' }}>
                      🌍 เชื่อมโยงสิ่งแวดล้อม: {mission.ecoLink}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </header>
      <main className={`${width} mx-auto px-5 mt-6 relative z-10`}>{children}</main>
    </div>
  )
}
