import { useEffect, useRef, useState } from 'react'
import { burstConfetti } from '../lib/confetti'
import { sfx } from '../lib/sfx'

interface Props {
  correct: boolean
  /** replaces the usual praise */
  title?: string
  /** short knowledge note shown under the verdict (เกร็ดความรู้) */
  explain?: string
  /** shown only when the answer was wrong */
  correctAnswer?: string
  onNext: () => void
  nextLabel?: string
}

const CORRECT_TITLES = ['เยี่ยมมาก! ตอบถูก', 'สุดยอดนักสืบ!', 'ถูกต้อง! เก่งมาก']

/** Full-screen answer popup: celebrates a right answer, gently explains a wrong one. */
export function AnswerFeedbackModal({ correct, title: ownTitle, explain, correctAnswer, onNext, nextLabel = 'ถัดไป →' }: Props) {
  const btn = useRef<HTMLButtonElement>(null)
  const [title] = useState(() => (correct ? CORRECT_TITLES[Math.floor(Math.random() * CORRECT_TITLES.length)] : 'ยังไม่ใช่นะ ลองดูอีกนิด'))

  useEffect(() => {
    btn.current?.focus()
    if (correct) {
      sfx.good()
      burstConfetti(36)
    } else sfx.bad()
  }, [correct])

  const accent = correct ? 'var(--color-mint)' : 'var(--color-coral)'
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5" style={{ background: 'rgba(4,16,13,0.72)', backdropFilter: 'blur(3px)' }} role="dialog" aria-modal="true">
      <div
        className="pop-in w-full max-w-md rounded-3xl p-6 text-center space-y-4 shadow-2xl"
        style={{ background: 'linear-gradient(180deg, #17352f, #10241f)', border: `2px solid ${accent}` }}
      >
        <div
          className="grow-in mx-auto w-20 h-20 rounded-full flex items-center justify-center text-4xl"
          style={{ background: correct ? 'linear-gradient(135deg,#5eead4,#22c55e)' : 'linear-gradient(135deg,#fdba74,#f2765c)', boxShadow: `0 0 0 8px ${correct ? 'rgba(94,234,212,0.18)' : 'rgba(242,118,92,0.18)'}` }}
        >
          {correct ? '✓' : '💡'}
        </div>
        <p className="font-display text-2xl font-bold" style={{ color: accent }}>
          {ownTitle ?? title}
        </p>
        {!correct && correctAnswer && (
          <p className="text-sm text-[var(--color-ink)]">
            คำตอบที่ถูกคือ <span className="font-semibold text-[var(--color-mint)]">“{correctAnswer}”</span>
          </p>
        )}
        {explain && (
          <div className="rounded-2xl p-3.5 text-left text-sm leading-relaxed" style={{ background: 'rgba(255,255,255,0.06)' }}>
            <p className="text-[11px] font-medium text-[var(--color-gold)] mb-1">🌱 รู้ไหม?</p>
            <p className="text-[var(--color-ink)]">{explain}</p>
          </div>
        )}
        <button
          ref={btn}
          onClick={onNext}
          className="w-full rounded-xl py-3 font-display font-semibold text-[var(--color-bg-deep)]"
          style={{ background: accent }}
        >
          {nextLabel}
        </button>
      </div>
    </div>
  )
}
