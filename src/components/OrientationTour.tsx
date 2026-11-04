import { useState } from 'react'
import { useStudent } from '../context/StudentContext'
import { PLEDGES, habitsOf } from '../data/greenHabits'
import { GPAS_STEPS, MISSIONS } from '../data/missions'
import { CharacterAvatar } from './CharacterAvatar'
import { Avatar, AVATARS } from './Avatar'
import { burstConfetti } from '../lib/confetti'

const RULES = [
  { icon: '⏰', title: 'เช็กอินทุกคาบ', text: 'กดเช็กอินเมื่อเข้าเรียน สะสมวันต่อเนื่อง 🔥 = วินัยของฮีโร่' },
  { icon: '🗺️', title: 'ทำภารกิจตามลำดับ', text: 'ได้ 60% ขึ้นไปจึงปลดล็อกภารกิจถัดไป ไม่มีทางลัด' },
  { icon: '📝', title: 'สะท้อนคิดด้วยความตั้งใจ', text: 'เขียน Reflection ด้วยคำพูดของตัวเอง ครูอ่านทุกคำตอบ' },
  { icon: '💪', title: 'ไม่ยอมแพ้เมื่อเจอบั๊ก', text: 'ไม่ผ่านไม่เป็นไร ไปฝึกใน Coding Lab แล้วกลับมาลองใหม่' },
  { icon: '🌍', title: 'รักษ์โลกในชีวิตจริง', text: 'ทำภารกิจรักษ์โลกวันละ 1 อย่าง เมือง Green City จะสะอาดขึ้นจริง ๆ' },
]

export function OrientationTour({ onClose }: { onClose: () => void }) {
  const { profile, savePledge, completeTutorial, setAvatar } = useStudent()
  const existing = habitsOf(profile).pledgeIds
  const [step, setStep] = useState(0)
  const [pledges, setPledges] = useState<string[]>(existing)
  const totalSteps = 4

  const togglePledge = (id: string) =>
    setPledges((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : prev.length >= 3 ? prev : [...prev, id]))

  const finish = () => {
    savePledge(pledges)
    burstConfetti(60)
    onClose()
  }

  const skip = () => {
    if (!habitsOf(profile).tutorialDone) completeTutorial()
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="วิธีเล่น Green City">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={skip} />
      <div className="relative w-full max-w-lg glass-strong rounded-3xl p-6 pop-in max-h-[92vh] overflow-y-auto" key={step}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex gap-1.5">
            {Array.from({ length: totalSteps }).map((_, i) => (
              <div key={i} className="h-1.5 rounded-full transition-all" style={{ width: i === step ? 28 : 10, background: i <= step ? 'var(--color-mint)' : 'var(--color-surface-3)' }} />
            ))}
          </div>
          <button onClick={skip} className="text-xs text-[var(--color-ink-faint)] hover:text-[var(--color-ink)]">
            ข้าม ✕
          </button>
        </div>

        {step === 0 && (
          <div className="space-y-4 text-center">
            <div className="flex justify-center float-y">
              <CharacterAvatar variant="green" mood="great" size={96} />
            </div>
            <h2 className="font-display text-2xl font-bold">
              ยินดีต้อนรับสู่ <span className="text-gradient">Green City</span>
            </h2>
            <p className="text-sm text-[var(--color-ink-dim)] leading-relaxed">
              เมืองของเรากำลังป่วย ขยะล้นถัง ควันเต็มฟ้า 😷 <br />
              เธอคือ <b className="text-[var(--color-ink)]">Green Hero</b> ที่จะใช้ <b className="text-[var(--color-mint)]">Coding</b> ช่วยกอบกู้เมือง
              ผ่าน {MISSIONS.length} ภารกิจ — ยิ่งทำภารกิจและทำดีต่อโลกจริง ๆ เมืองก็ยิ่งสะอาดขึ้น!
            </p>
            <div>
              <p className="text-xs text-[var(--color-ink-dim)] mb-2">เลือกอวาตาร์ของเธอ</p>
              <div className="flex justify-center gap-3">
                {AVATARS.map((a) => {
                  const on = profile?.avatar === a.id
                  return (
                    <button
                      key={a.id}
                      onClick={() => setAvatar(a.id)}
                      aria-pressed={on}
                      title={a.label}
                      className="rounded-2xl p-1.5 transition-all"
                      style={{ border: `2px solid ${on ? a.color : 'transparent'}`, background: on ? `${a.color}1A` : 'transparent' }}
                    >
                      <Avatar id={a.id} size={44} />
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-center">เส้นทางฮีโร่ GPAS 5 Steps</h2>
            <p className="text-xs text-center text-[var(--color-ink-dim)]">ทุกภารกิจพาเธอเดินทีละขั้น ด้วยหลัก 3R: Re-think · Re-form · Responsibility</p>
            <div className="space-y-2">
              {GPAS_STEPS.map((s) => (
                <div key={s.key} className="flex items-center gap-3 rounded-xl p-2.5" style={{ background: 'rgba(8,21,18,0.4)' }}>
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center font-display font-bold shrink-0" style={{ background: `${s.color}22`, color: s.color, border: `1.5px solid ${s.color}` }}>
                    {s.key}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">
                      {s.name} <span className="text-[var(--color-ink-dim)] font-normal">· {s.th}</span>
                    </p>
                    <p className="text-[11px] text-[var(--color-ink-faint)]">
                      {s.missions.length ? s.missions.map((m) => m.toUpperCase()).join(', ') : 'Coding Lab · Portfolio · Post-test'} · 3R: {s.threeR}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h2 className="font-display text-xl font-bold text-center">กติกาของ Green Hero</h2>
            <div className="space-y-2">
              {RULES.map((r) => (
                <div key={r.title} className="flex gap-3 rounded-xl p-3" style={{ background: 'rgba(8,21,18,0.4)' }}>
                  <span className="text-2xl">{r.icon}</span>
                  <div>
                    <p className="text-sm font-medium">{r.title}</p>
                    <p className="text-xs text-[var(--color-ink-dim)]">{r.text}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="text-center">
              <h2 className="font-display text-xl font-bold">คำมั่นสัญญารักษ์โลก 🤝</h2>
              <p className="text-xs text-[var(--color-ink-dim)] mt-1">เลือก 3 ข้อที่เธอตั้งใจจะทำจริงตลอดภาคเรียนนี้ (จะแสดงใน Green Portfolio)</p>
            </div>
            <div className="space-y-2">
              {PLEDGES.map((p) => {
                const on = pledges.includes(p.id)
                const disabled = !on && pledges.length >= 3
                return (
                  <button
                    key={p.id}
                    onClick={() => togglePledge(p.id)}
                    disabled={disabled}
                    className="w-full flex items-center gap-3 rounded-xl p-3 text-left transition-all disabled:opacity-40"
                    style={{
                      background: on ? 'rgba(94,234,212,0.12)' : 'rgba(8,21,18,0.4)',
                      border: `1.5px solid ${on ? 'var(--color-mint)' : 'transparent'}`,
                    }}
                  >
                    <span className="text-xl">{p.icon}</span>
                    <span className="text-sm flex-1">{p.text}</span>
                    <span className="w-5 h-5 rounded-full flex items-center justify-center text-xs shrink-0" style={{ background: on ? 'var(--color-mint)' : 'var(--color-surface-3)', color: 'var(--color-bg-deep)' }}>
                      {on ? '✓' : ''}
                    </span>
                  </button>
                )
              })}
            </div>
            <p className="text-center text-xs text-[var(--color-ink-faint)]">เลือกแล้ว {pledges.length} / 3</p>
          </div>
        )}

        <div className="flex gap-3 mt-6">
          {step > 0 && (
            <button onClick={() => setStep((s) => s - 1)} className="btn-ghost rounded-xl px-4 py-3 text-sm">
              ← ย้อนกลับ
            </button>
          )}
          {step < totalSteps - 1 ? (
            <button onClick={() => setStep((s) => s + 1)} className="btn-primary flex-1 rounded-xl py-3">
              ถัดไป →
            </button>
          ) : (
            <button onClick={finish} disabled={pledges.length !== 3} className="btn-primary flex-1 rounded-xl py-3">
              ฉันสัญญา! เริ่มภารกิจ 🌱
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
