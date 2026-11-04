import { useNavigate } from 'react-router-dom'
import type { StudentProfile } from '../types'
import { MISSIONS } from '../data/missions'
import { LAB_LEVELS } from '../data/codingLab'

interface Suggestion {
  icon: string
  tone: 'mint' | 'gold' | 'coral'
  title: string
  text: string
  primary: { label: string; to: string }
  secondary?: { label: string; to: string }
}

function suggest(p: StudentProfile): Suggestion {
  if (!p.preTest) {
    return {
      icon: '📝',
      tone: 'gold',
      title: 'เริ่มต้นด้วย Pre-test',
      text: 'ทำแบบประเมินก่อนเรียน 16 ข้อ เพื่อดูว่าตอนนี้เธอเก่งด้านไหน แล้วค่อยเริ่มภารกิจแรก',
      primary: { label: 'ทำ Pre-test', to: '/assessment/pre' },
    }
  }

  // Stuck: attempted but not yet passed → targeted practice first (remedial loop)
  const stuck = MISSIONS.find((m) => p.missions[m.id]?.status === 'in_progress')
  if (stuck) {
    const st = p.missions[stuck.id]
    const lab = LAB_LEVELS.find((l) => stuck.practiceLabs?.includes(l.id) && p.codingLab?.[l.id]?.status !== 'locked')
    return {
      icon: '💪',
      tone: 'coral',
      title: `${stuck.code} ยังไม่ผ่าน — ไม่ยอมแพ้นะ!`,
      text: `คะแนนดีที่สุด ${st.bestScore}/${stuck.maxScore} (ต้องได้ 60 ขึ้นไป) ลองไปฝึกทักษะที่เกี่ยวข้อง${lab ? `ใน Coding Lab “${lab.title}”` : ''} แล้วกลับมาสู้ใหม่ ฮีโร่ที่ลองซ้ำจนผ่านจะได้เหรียญ “ไม่ยอมแพ้” 💪`,
      primary: { label: `ลอง ${stuck.code} อีกครั้ง`, to: `/mission/${stuck.id}` },
      secondary: lab ? { label: `ฝึก ${lab.title}`, to: `/lab/${lab.id}` } : { label: 'ไป Coding Lab', to: '/lab' },
    }
  }

  const next = MISSIONS.find((m) => p.missions[m.id]?.status === 'unlocked')
  if (next) {
    return {
      icon: next.icon ?? '🎯',
      tone: 'mint',
      title: `ภารกิจถัดไป: ${next.code} ${next.title}`,
      text: next.learningGoal,
      primary: { label: 'เริ่มภารกิจ', to: `/mission/${next.id}` },
    }
  }

  if (!p.postTest) {
    return {
      icon: '🏁',
      tone: 'gold',
      title: 'ผ่านครบทุกภารกิจแล้ว!',
      text: 'ทำ Post-test เพื่อดูว่าตัวเองพัฒนาขึ้นแค่ไหน แล้วฝึกต่อใน Coding Lab ได้ไม่จำกัด',
      primary: { label: 'ทำ Post-test', to: '/assessment/post' },
      secondary: { label: 'Coding Lab', to: '/lab' },
    }
  }

  return {
    icon: '🌟',
    tone: 'mint',
    title: 'เธอคือ Green Hero ตัวจริง',
    text: 'ลองสร้างผลงานใหม่ใน Creator Studio หรือให้ Feedback ผลงานเพื่อนเพื่อช่วยกันพัฒนา',
    primary: { label: 'Creator Studio', to: '/studio' },
    secondary: { label: 'ผลงานเพื่อน', to: '/studio/browse' },
  }
}

const TONE: Record<Suggestion['tone'], string> = {
  mint: 'var(--color-mint)',
  gold: 'var(--color-gold)',
  coral: 'var(--color-coral)',
}

export function NextStepCard({ profile }: { profile: StudentProfile }) {
  const navigate = useNavigate()
  const s = suggest(profile)
  const c = TONE[s.tone]
  return (
    <section className="rounded-3xl p-5 mb-6 pop-in glass" style={{ borderColor: `${c}55` }}>
      <p className="text-[11px] tracking-wide font-medium mb-2" style={{ color: c }}>
        แนะนำสำหรับเธอตอนนี้
      </p>
      <div className="flex items-start gap-4">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl shrink-0 float-y" style={{ background: `${c}1A`, border: `1.5px solid ${c}` }}>
          {s.icon}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-display text-lg font-semibold leading-snug">{s.title}</p>
          <p className="text-sm text-[var(--color-ink-dim)] mt-1">{s.text}</p>
          <div className="flex flex-wrap gap-2 mt-3">
            <button onClick={() => navigate(s.primary.to)} className="btn-primary rounded-xl px-4 py-2 text-sm">
              {s.primary.label} →
            </button>
            {s.secondary && (
              <button onClick={() => navigate(s.secondary!.to)} className="btn-ghost rounded-xl px-4 py-2 text-sm">
                {s.secondary.label}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
