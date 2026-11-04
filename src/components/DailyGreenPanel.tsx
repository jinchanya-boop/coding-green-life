import { useState } from 'react'
import { useStudent } from '../context/StudentContext'
import {
  CHECK_IN_ENERGY,
  ECO_ACTIONS,
  ECO_ACTION_ENERGY,
  ECO_CATEGORY_LABEL,
  MIN_ECO_NOTE,
  checkInStreak,
  didEcoActionToday,
  habitsOf,
  todayKey,
} from '../data/greenHabits'
import { burstConfetti } from '../lib/confetti'

const WEEKDAYS = ['จ', 'อ', 'พ', 'พฤ', 'ศ']

function thisWeekKeys(): string[] {
  const now = new Date()
  const day = now.getDay() // 0 Sun
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((day + 6) % 7))
  return WEEKDAYS.map((_, i) => todayKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)))
}

export function DailyGreenPanel() {
  const { profile, checkInToday, logEcoAction } = useStudent()
  const [pickedAction, setPickedAction] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [justCheckedIn, setJustCheckedIn] = useState(false)

  if (!profile) return null
  const h = habitsOf(profile)
  const today = todayKey()
  const checkedIn = h.checkInDays.includes(today)
  const streak = checkInStreak(h.checkInDays)
  const ecoDone = didEcoActionToday(h)
  const todaysAction = h.ecoActions.find((a) => a.date === today)
  const todaysActionDef = todaysAction ? ECO_ACTIONS.find((a) => a.id === todaysAction.actionId) : undefined
  const week = thisWeekKeys()

  const handleCheckIn = () => {
    if (checkInToday()) {
      setJustCheckedIn(true)
      burstConfetti(24)
    }
  }

  const handleEco = () => {
    if (!pickedAction || note.trim().length < MIN_ECO_NOTE) return
    if (logEcoAction(pickedAction, note)) {
      burstConfetti(40)
      setPickedAction(null)
      setNote('')
    }
  }

  return (
    <section className="glass rounded-3xl p-5 mb-6 pop-in">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <p className="chip chip-gold mb-1.5">ภารกิจประจำวัน · วินัย & รักษ์โลก</p>
          <h2 className="font-display text-lg font-semibold">Green Quest วันนี้</h2>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-bold leading-none" style={{ color: streak > 0 ? 'var(--color-gold)' : 'var(--color-ink-faint)' }}>
            <span className={streak > 0 ? 'flame' : ''}>🔥</span> {streak}
          </p>
          <p className="text-[10px] text-[var(--color-ink-dim)] mt-1">วันเรียนต่อเนื่อง</p>
        </div>
      </div>

      {/* 1) Check-in = discipline: showing up on time, every class */}
      <div className="rounded-2xl p-4 mb-3" style={{ background: 'rgba(8,21,18,0.35)', border: '1px solid var(--color-surface-3)' }}>
        <div className="flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium">① เช็กอินเข้าเรียน</p>
            <div className="flex gap-1.5 mt-2">
              {week.map((k, i) => {
                const on = h.checkInDays.includes(k)
                const isToday = k === today
                return (
                  <div
                    key={k}
                    title={k}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[11px] font-medium"
                    style={{
                      background: on ? 'linear-gradient(135deg,#FFD36E,#F4B942)' : 'var(--color-surface-2)',
                      color: on ? 'var(--color-bg-deep)' : 'var(--color-ink-faint)',
                      outline: isToday ? '2px solid var(--color-mint)' : 'none',
                      outlineOffset: 1,
                    }}
                  >
                    {on ? '✓' : WEEKDAYS[i]}
                  </div>
                )
              })}
            </div>
          </div>
          {checkedIn ? (
            <p className="text-xs text-right" style={{ color: 'var(--color-mint)' }}>
              {justCheckedIn ? `+${CHECK_IN_ENERGY} 🌱 ` : ''}เช็กอินแล้ว ✓
            </p>
          ) : (
            <button onClick={handleCheckIn} className="btn-gold rounded-xl px-4 py-2.5 text-sm shrink-0">
              เช็กอิน +{CHECK_IN_ENERGY}🌱
            </button>
          )}
        </div>
      </div>

      {/* 2) Real-life eco action = environmental responsibility outside the screen */}
      <div className="rounded-2xl p-4" style={{ background: 'rgba(8,21,18,0.35)', border: '1px solid var(--color-surface-3)' }}>
        <p className="text-sm font-medium">② ภารกิจรักษ์โลกในชีวิตจริง</p>
        {ecoDone && todaysAction ? (
          <div className="mt-2 flex items-start gap-3">
            <span className="text-3xl">{todaysActionDef?.icon ?? '🌍'}</span>
            <div className="text-sm">
              <p className="font-medium" style={{ color: 'var(--color-mint)' }}>
                วันนี้ทำแล้ว: {todaysActionDef?.text}
              </p>
              <p className="text-[var(--color-ink-dim)] text-xs mt-0.5">“{todaysAction.note}”</p>
              <p className="text-[var(--color-ink-faint)] text-xs mt-1.5">เยี่ยมมาก! เมืองของเธอสะอาดขึ้นแล้ว กลับมาทำภารกิจใหม่วันพรุ่งนี้นะ</p>
            </div>
          </div>
        ) : (
          <>
            <p className="text-xs text-[var(--color-ink-dim)] mt-1 mb-3">
              วันนี้เธอทำอะไรดี ๆ ให้โลกบ้าง? เลือก 1 อย่างที่ <b>ทำจริง</b> แล้วเล่าสั้น ๆ (วันละ 1 ครั้ง +{ECO_ACTION_ENERGY}🌱)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {ECO_ACTIONS.map((a) => {
                const on = pickedAction === a.id
                const cat = ECO_CATEGORY_LABEL[a.category]
                return (
                  <button
                    key={a.id}
                    onClick={() => setPickedAction(a.id)}
                    aria-pressed={on}
                    className="rounded-xl px-3 py-2 text-left transition-all flex items-center gap-2.5"
                    style={{
                      background: on ? `${cat.color}1F` : 'var(--color-surface-2)',
                      border: `1.5px solid ${on ? cat.color : 'transparent'}`,
                    }}
                  >
                    <span className="text-lg shrink-0">{a.icon}</span>
                    <span className="text-xs leading-snug flex-1">{a.text}</span>
                    <span className="text-[10px] shrink-0 rounded-full px-1.5 py-0.5" style={{ color: cat.color, background: `${cat.color}14` }}>
                      {cat.label}
                    </span>
                  </button>
                )
              })}
            </div>
            {pickedAction && (
              <div className="mt-3 space-y-2 pop-in">
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={2}
                  maxLength={200}
                  placeholder="เล่าสั้น ๆ ว่าทำอะไร ที่ไหน เช่น “แยกขวดพลาสติกในโรงอาหารใส่ถังรีไซเคิล 3 ขวด”"
                  className="input-modern text-sm resize-none"
                />
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[11px] text-[var(--color-ink-faint)]">
                    {note.trim().length < MIN_ECO_NOTE ? `เขียนอีก ${MIN_ECO_NOTE - note.trim().length} ตัวอักษร` : 'ความซื่อสัตย์คือหัวใจของฮีโร่ 💚'}
                  </p>
                  <button onClick={handleEco} disabled={note.trim().length < MIN_ECO_NOTE} className="btn-primary rounded-xl px-4 py-2 text-sm">
                    บันทึกภารกิจ
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  )
}
