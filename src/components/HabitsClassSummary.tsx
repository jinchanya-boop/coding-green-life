import type { GreenHabits } from '../types'
import { ECO_ACTIONS, ECO_CATEGORY_LABEL, PLEDGES, bestStreak, checkInStreak, type EcoCategory } from '../data/greenHabits'

interface Row {
  id: string
  student_code: string
  name: string
  class_name: string
  green_habits?: GreenHabits | null
}

function toCsvValue(v: unknown): string {
  const s = typeof v === 'string' ? v : String(v ?? '')
  return `"${s.replace(/"/g, '""')}"`
}
function download(filename: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map(toCsvValue).join(',')).join('\n')
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

/**
 * Behavioural evidence for objective 2.2 / target 3.1.2 — discipline and
 * environmental responsibility — collected from the students' own Green Habits.
 * Complements (doesn't replace) the teacher's Rubric scores.
 */
export function HabitsClassSummary({ students, fileTag = '' }: { students: Row[]; fileTag?: string }) {
  const withData = students.filter((s) => s.green_habits)
  const n = students.length

  if (n === 0) return null

  const h = (s: Row): GreenHabits => ({
    pledgeIds: s.green_habits?.pledgeIds ?? [],
    checkInDays: s.green_habits?.checkInDays ?? [],
    ecoActions: s.green_habits?.ecoActions ?? [],
    pledgeAt: s.green_habits?.pledgeAt,
    tutorialDone: s.green_habits?.tutorialDone,
  })

  const pledged = students.filter((s) => h(s).pledgeAt).length
  const totalCheckIns = students.reduce((sum, s) => sum + h(s).checkInDays.length, 0)
  const totalEco = students.reduce((sum, s) => sum + h(s).ecoActions.length, 0)
  const activeEco = students.filter((s) => h(s).ecoActions.length >= 3).length

  const byCategory: Record<EcoCategory, number> = { reduce: 0, reuse: 0, recycle: 0, energy: 0 }
  const byAction = new Map<string, number>()
  for (const s of students) {
    for (const a of h(s).ecoActions) {
      const def = ECO_ACTIONS.find((e) => e.id === a.actionId)
      if (def) byCategory[def.category]++
      byAction.set(a.actionId, (byAction.get(a.actionId) ?? 0) + 1)
    }
  }
  const maxCat = Math.max(1, ...Object.values(byCategory))
  const topActions = [...byAction.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)

  const exportCsv = () => {
    download(`cgl_green_habits${fileTag}.csv`, [
      ['student_code', 'name', 'class_name', 'pledged', 'pledges', 'check_in_days', 'current_streak', 'best_streak', 'eco_actions', 'eco_reduce', 'eco_reuse', 'eco_recycle', 'eco_energy'],
      ...students.map((s) => {
        const hh = h(s)
        const cat = (c: EcoCategory) => hh.ecoActions.filter((a) => ECO_ACTIONS.find((e) => e.id === a.actionId)?.category === c).length
        return [
          s.student_code,
          s.name,
          s.class_name,
          hh.pledgeAt ? 'yes' : 'no',
          hh.pledgeIds.map((id) => PLEDGES.find((p) => p.id === id)?.text ?? id).join(' | '),
          hh.checkInDays.length,
          checkInStreak(hh.checkInDays),
          bestStreak(hh.checkInDays),
          hh.ecoActions.length,
          cat('reduce'),
          cat('reuse'),
          cat('recycle'),
          cat('energy'),
        ]
      }),
    ])
  }

  const exportLogCsv = () => {
    const rows: (string | number)[][] = [['student_code', 'name', 'date', 'action', 'category', 'note']]
    for (const s of students) {
      for (const a of h(s).ecoActions) {
        const def = ECO_ACTIONS.find((e) => e.id === a.actionId)
        rows.push([s.student_code, s.name, a.date, def?.text ?? a.actionId, def ? ECO_CATEGORY_LABEL[def.category].label : '', a.note])
      }
    }
    download(`cgl_eco_actions_log${fileTag}.csv`, rows)
  }

  return (
    <div className="rounded-xl border border-[var(--color-surface-3)] p-5 space-y-4" style={{ background: 'var(--color-surface)' }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display font-semibold text-[var(--color-ink)]">🌍 วินัยและจิตสำนึกรักษ์สิ่งแวดล้อม (Green Habits)</p>
          <p className="text-xs text-[var(--color-ink-dim)] mt-0.5">
            หลักฐานเชิงพฤติกรรมประกอบเป้าหมายข้อ 3.1.2 — ใช้ร่วมกับ Rubric ด้าน Responsibility / Environmental Awareness
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={exportCsv} className="rounded-lg px-3 py-2 text-xs font-medium border border-[var(--color-surface-3)] text-[var(--color-ink)]">
            ⬇ สรุปรายคน (CSV)
          </button>
          <button onClick={exportLogCsv} className="rounded-lg px-3 py-2 text-xs font-medium border border-[var(--color-surface-3)] text-[var(--color-ink)]">
            ⬇ บันทึกภารกิจรักษ์โลก (CSV)
          </button>
        </div>
      </div>

      {withData.length === 0 ? (
        <p className="text-sm text-[var(--color-ink-dim)]">
          ยังไม่มีข้อมูลในภาคเรียนนี้ — ข้อมูลจะขึ้นเมื่อนักเรียนเริ่มเช็กอิน/ทำภารกิจรักษ์โลก (ถ้านักเรียนใช้งานแล้วแต่ยังไม่ขึ้น ให้รัน <code className="text-[var(--color-mint)]">supabase/schema.sql</code> อีกครั้ง)
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'ให้คำมั่นสัญญารักษ์โลก', value: `${Math.round((pledged / n) * 100)}%`, sub: `${pledged}/${n} คน` },
              { label: 'เช็กอินเฉลี่ย/คน', value: (totalCheckIns / n).toFixed(1), sub: `รวม ${totalCheckIns} ครั้ง` },
              { label: 'ภารกิจรักษ์โลกจริงรวม', value: totalEco, sub: `เฉลี่ย ${(totalEco / n).toFixed(1)} ครั้ง/คน` },
              { label: 'ทำต่อเนื่อง ≥ 3 ครั้ง', value: `${Math.round((activeEco / n) * 100)}%`, sub: `${activeEco}/${n} คน` },
            ].map((s) => (
              <div key={s.label} className="rounded-lg p-3" style={{ background: 'var(--color-surface-2)' }}>
                <p className="text-xl font-display font-semibold text-[var(--color-mint)]">{s.value}</p>
                <p className="text-xs text-[var(--color-ink)] mt-0.5">{s.label}</p>
                <p className="text-[10px] text-[var(--color-ink-faint)]">{s.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <p className="text-xs text-[var(--color-ink-dim)]">ภารกิจรักษ์โลกแยกตามด้าน</p>
              {(Object.keys(byCategory) as EcoCategory[]).map((c) => (
                <div key={c}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-[var(--color-ink)]">{ECO_CATEGORY_LABEL[c].label}</span>
                    <span className="text-[var(--color-ink-dim)]">{byCategory[c]}</span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--color-surface-2)] overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${(byCategory[c] / maxCat) * 100}%`, background: ECO_CATEGORY_LABEL[c].color }} />
                  </div>
                </div>
              ))}
            </div>
            <div>
              <p className="text-xs text-[var(--color-ink-dim)] mb-2">พฤติกรรมที่นักเรียนทำบ่อยที่สุด</p>
              {topActions.length === 0 ? (
                <p className="text-sm text-[var(--color-ink-faint)]">—</p>
              ) : (
                <ol className="space-y-1.5">
                  {topActions.map(([id, count], i) => {
                    const def = ECO_ACTIONS.find((e) => e.id === id)
                    return (
                      <li key={id} className="flex items-center gap-2 text-sm text-[var(--color-ink)]">
                        <span className="text-[var(--color-ink-faint)] w-4">{i + 1}.</span>
                        <span>{def?.icon}</span>
                        <span className="flex-1">{def?.text ?? id}</span>
                        <span className="text-[var(--color-mint)] font-medium">{count}</span>
                      </li>
                    )
                  })}
                </ol>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
