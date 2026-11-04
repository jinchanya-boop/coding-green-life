import { useState } from 'react'

export interface ReflectionAnswers {
  learned: string
  problem: string
  solution: string
  mistake: string
  improve: string
  realLifeUse: string
}

// Sentence starters lower the barrier for M.2 students who "don't know what
// to write", while still requiring their own words (min length).
const QUESTIONS: { key: keyof ReflectionAnswers; icon: string; label: string; starter: string }[] = [
  { key: 'learned', icon: '💡', label: 'วันนี้ฉันเรียนรู้อะไร?', starter: 'วันนี้ฉันได้รู้ว่า...' },
  { key: 'problem', icon: '🧱', label: 'ฉันพบปัญหาอะไร?', starter: 'ตอนที่ยากที่สุดคือ...' },
  { key: 'solution', icon: '🛠️', label: 'ฉันแก้ปัญหาอย่างไร?', starter: 'ฉันแก้โดย...' },
  { key: 'mistake', icon: '🐞', label: 'ฉันผิดพลาดตรงไหน?', starter: 'ฉันเคยเข้าใจผิดว่า...' },
  { key: 'improve', icon: '📈', label: 'ฉันจะปรับปรุงอะไร?', starter: 'ครั้งหน้าฉันจะ...' },
  { key: 'realLifeUse', icon: '🌍', label: 'ความรู้วันนี้ช่วยโลก/ใช้ในชีวิตจริงได้อย่างไร?', starter: 'ฉันจะนำไปใช้ที่บ้าน/โรงเรียนโดย...' },
]

const MIN_LEN = 5

export function ReflectionForm({ onSubmit }: { onSubmit: (answers: ReflectionAnswers) => void }) {
  const [answers, setAnswers] = useState<ReflectionAnswers>({
    learned: '',
    problem: '',
    solution: '',
    mistake: '',
    improve: '',
    realLifeUse: '',
  })

  const okCount = QUESTIONS.filter((q) => answers[q.key].trim().length >= MIN_LEN).length
  const canSubmit = okCount === QUESTIONS.length

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="font-display text-lg font-semibold">สะท้อนคิด (Reflection)</p>
          <p className="text-xs text-[var(--color-ink-dim)]">เขียนด้วยคำพูดของตัวเอง ครูอ่านทุกคำตอบ — นี่คือวินัยของนักเรียนรู้ 📝</p>
        </div>
        <p className="font-display text-sm shrink-0">
          <span style={{ color: canSubmit ? 'var(--color-mint)' : 'var(--color-gold)' }}>{okCount}</span>
          <span className="text-[var(--color-ink-dim)]"> / {QUESTIONS.length}</span>
        </p>
      </div>
      <div className="h-1.5 rounded-full bg-[var(--color-surface-2)] overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${(okCount / QUESTIONS.length) * 100}%`, background: 'linear-gradient(90deg,#F4B942,#5EEAD4)' }} />
      </div>
      {QUESTIONS.map((q) => {
        const len = answers[q.key].trim().length
        const ok = len >= MIN_LEN
        return (
          <div key={q.key} className="glass rounded-2xl p-3.5">
            <label className="flex items-center gap-2 text-sm font-medium mb-2">
              <span>{q.icon}</span>
              <span className="flex-1">{q.label}</span>
              {ok && <span className="text-[var(--color-mint)] text-xs">✓</span>}
            </label>
            <textarea
              value={answers[q.key]}
              onChange={(e) => setAnswers((prev) => ({ ...prev, [q.key]: e.target.value }))}
              placeholder={q.starter}
              rows={2}
              className="input-modern text-sm resize-none"
            />
          </div>
        )
      })}
      <button onClick={() => onSubmit(answers)} disabled={!canSubmit} className="btn-primary w-full rounded-xl py-3">
        {canSubmit ? 'ส่งคำตอบและบันทึกผล ✓' : `ตอบให้ครบอีก ${QUESTIONS.length - okCount} ข้อ (ข้อละอย่างน้อย ${MIN_LEN} ตัวอักษร)`}
      </button>
    </div>
  )
}
