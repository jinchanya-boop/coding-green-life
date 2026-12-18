import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MissionShell } from '../components/MissionShell'
import { ReflectionForm, type ReflectionAnswers } from '../components/ReflectionForm'
import type { CollectorResult } from '../components/GreenCollectorGame'
import { TruckRallyGame } from '../components/TruckRallyGame'
import { MISSIONS } from '../data/missions'
import { ANALYSIS_QUESTIONS, CATEGORY_LABEL, WASTE_ITEMS, WEEKLY_DATA, type WasteCategory } from '../data/mission1Content'
import { RewardUnlockCard } from '../components/RewardUnlockCard'
import { AnswerFeedbackModal } from '../components/AnswerFeedbackModal'
import { useStudent } from '../context/StudentContext'
import { shuffleOptions } from '../lib/shuffle'

const mission = MISSIONS.find((m) => m.id === 'm1')!

type Stage = 'intro' | 'collect' | 'analysis' | 'reflect' | 'done'

export default function Mission1GreenDetective() {
  const navigate = useNavigate()
  const { recordMissionResult, profile } = useStudent()
  const [stage, setStage] = useState<Stage>('intro')

  const [gameResult, setGameResult] = useState<CollectorResult | null>(null)

  const [analysisIndex, setAnalysisIndex] = useState(0)
  const [analysisCorrect, setAnalysisCorrect] = useState(0)
  const [analysisSelected, setAnalysisSelected] = useState<number | null>(null)
  const [analysisFeedback, setAnalysisFeedback] = useState<{ correct: boolean; text: string } | null>(null)

  const [finalScore, setFinalScore] = useState(0)

  const currentQ = ANALYSIS_QUESTIONS[analysisIndex]
  const { options: shuffledOptions, correctIndex: shuffledCorrectIndex } = useMemo(
    () => shuffleOptions(currentQ.options, currentQ.correctIndex),
    [currentQ]
  )

  const maxBar = useMemo(() => Math.max(...WEEKLY_DATA.map((d) => d.count)), [])

  // bring the activity into view on small school screens
  useEffect(() => {
    if (stage !== 'intro') document.querySelector('main')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [stage])

  const handleGameComplete = (result: CollectorResult) => {
    setGameResult(result)
    setStage('analysis')
  }

  const handleAnalysisAnswer = () => {
    if (analysisFeedback || analysisSelected === null) return
    const correct = analysisSelected === shuffledCorrectIndex
    if (correct) setAnalysisCorrect((c) => c + 1)
    setAnalysisFeedback({ correct, text: correct ? 'วิเคราะห์ถูกต้อง!' : 'ลองทบทวนข้อมูลอีกครั้ง' })
  }

  const nextAnalysis = () => {
    setAnalysisFeedback(null)
    setAnalysisSelected(null)
    if (analysisIndex + 1 < ANALYSIS_QUESTIONS.length) {
      setAnalysisIndex((i) => i + 1)
    } else {
      const classifyCorrect = gameResult?.correctCount ?? 0
      const score = Math.round((classifyCorrect / WASTE_ITEMS.length) * 50 + (analysisCorrect / ANALYSIS_QUESTIONS.length) * 50)
      setFinalScore(score)
      setStage('reflect')
    }
  }

  const handleReflectionSubmit = (answers: ReflectionAnswers) => {
    const classifyCorrect = gameResult?.correctCount ?? 0
    const classifyWrong = gameResult?.wrongCount ?? 0
    const timeSeconds = (gameResult?.timeSeconds ?? 0)
    recordMissionResult(
      'm1',
      {
        score: finalScore,
        maxScore: 100,
        correctCount: classifyCorrect + analysisCorrect,
        wrongCount: classifyWrong + (ANALYSIS_QUESTIONS.length - analysisCorrect),
        errorTypes: gameResult?.errorTypes ?? [],
        timeSeconds,
      },
      answers
    )
    setStage('done')
  }

  return (
    <MissionShell mission={mission} focus={stage !== 'intro'}>
      {stage === 'intro' && (
        <div className="space-y-5">
          <p className="text-sm leading-relaxed text-[var(--color-ink-dim)]">{mission.storyIntro}</p>
          <div className="bg-[var(--color-surface)] rounded-xl p-4 border border-[var(--color-surface-3)]">
            <p className="text-sm font-medium mb-1">เป้าหมายการเรียนรู้</p>
            <p className="text-sm text-[var(--color-ink-dim)]">{mission.learningGoal}</p>
          </div>
          <div className="bg-[var(--color-surface)] rounded-xl p-4 border border-[var(--color-surface-3)]">
            <p className="text-sm font-medium mb-1">🏁 Green Truck Rally</p>
            <p className="text-sm text-[var(--color-ink-dim)]">
              เลือกรถ เลือกสนาม แล้วแข่งกับเพื่อนที่ออนไลน์อยู่ (หรือแข่งกับบอท) เก็บขยะ 8 ชิ้นไปทิ้งให้ถูกถังตามสีมาตรฐาน
              ทิ้งผิดถังโดนบวกเวลา 5 วินาที — นักสืบตัวจริงต้องแม่นก่อนเร็ว!
            </p>
          </div>
          <button
            onClick={() => setStage('collect')}
            className="w-full rounded-lg py-3 font-display font-medium text-[var(--color-bg-deep)]"
            style={{ background: 'var(--color-mint)' }}
          >
            เริ่มขับรถ
          </button>
        </div>
      )}

      {stage === 'collect' && profile && (
        <TruckRallyGame
          player={{ id: profile.id, name: profile.name, className: profile.className, term: profile.term }}
          onComplete={handleGameComplete}
        />
      )}

      {stage === 'analysis' && currentQ && (
        <div className="space-y-5">
          {gameResult && gameResult.log.length > 0 && analysisIndex === 0 && <EvidenceCard log={gameResult.log} />}
          <p className="text-sm text-[var(--color-ink-dim)]">
            📊 นี่คือ<b className="text-[var(--color-ink)]">ข้อมูลรวมของทีมนักสืบทั้งโรงเรียนตลอด 1 สัปดาห์</b> (หลักฐานที่เธอเพิ่งเก็บก็เป็นส่วนหนึ่งในนี้) วิเคราะห์ให้ดีก่อนตอบ
          </p>
          <div className="bg-[var(--color-surface)] rounded-xl p-5 border border-[var(--color-surface-3)] space-y-3">
            {WEEKLY_DATA.map((d) => (
              <div key={d.category} className="flex items-center gap-3">
                <span className="text-xs w-24 shrink-0 text-[var(--color-ink-dim)]">{d.category}</span>
                <div className="flex-1 h-5 rounded bg-[var(--color-surface-2)] overflow-hidden">
                  <div
                    className="h-full rounded"
                    style={{ width: `${(d.count / maxBar) * 100}%`, background: 'var(--color-gold)' }}
                  />
                </div>
                <span className="text-xs w-8 text-right">{d.count}</span>
              </div>
            ))}
          </div>

          <div className="bg-[var(--color-surface)] rounded-xl p-4 border border-[var(--color-surface-3)]">
            <p className="text-xs text-[var(--color-mint)] mb-1">
              คำถามที่ {analysisIndex + 1} / {ANALYSIS_QUESTIONS.length}
            </p>
            <p className="text-sm font-medium">{currentQ.prompt}</p>
          </div>
          <div className="space-y-2.5">
            {shuffledOptions.map((opt, idx) => {
              const isChosenCorrect = analysisFeedback && idx === shuffledCorrectIndex
              const isPicked = analysisSelected === idx
              return (
                <button
                  key={idx}
                  onClick={() => !analysisFeedback && setAnalysisSelected(idx)}
                  disabled={!!analysisFeedback}
                  className="w-full text-left rounded-lg py-2.5 px-3.5 text-sm border disabled:cursor-default"
                  style={{
                    borderColor: isChosenCorrect ? 'var(--color-mint)' : isPicked ? 'var(--color-gold)' : 'var(--color-surface-3)',
                    background: 'var(--color-surface-2)',
                  }}
                >
                  {opt}
                </button>
              )
            })}
          </div>
          {!analysisFeedback && (
            <button
              onClick={handleAnalysisAnswer}
              disabled={analysisSelected === null}
              className="w-full rounded-lg py-3 font-display font-medium text-[var(--color-bg-deep)] disabled:opacity-40"
              style={{ background: 'var(--color-mint)' }}
            >
              ยืนยันคำตอบ
            </button>
          )}
          {analysisFeedback && (
            <AnswerFeedbackModal
              key={analysisIndex}
              correct={analysisFeedback.correct}
              explain={currentQ.explain}
              correctAnswer={currentQ.options[currentQ.correctIndex]}
              onNext={nextAnalysis}
              nextLabel={analysisIndex + 1 < ANALYSIS_QUESTIONS.length ? 'ข้อต่อไป →' : 'ไปต่อ →'}
            />
          )}
        </div>
      )}

      {stage === 'reflect' && <ReflectionForm onSubmit={handleReflectionSubmit} />}

      {stage === 'done' && (
        <div className="text-center space-y-5 py-6 pop-in">
          <div className="text-6xl">{finalScore >= 60 ? '🏅' : '🌱'}</div>
          <div>
            <p className="font-display text-3xl font-bold">{finalScore} / 100</p>
            <p className="text-sm text-[var(--color-ink-dim)] mt-1">
              {finalScore >= 60 ? 'ภารกิจสำเร็จ! นักสืบสิ่งแวดล้อมตัวจริง — ปลดล็อกภารกิจถัดไปแล้ว' : 'ยังไม่ถึง 60 คะแนน ไม่เป็นไร ทบทวนสรุปความรู้ด้านบนแล้วลองใหม่ได้เลย'}
            </p>
          </div>
          {finalScore >= 60 && <RewardUnlockCard missionId="m1" />}
          <div className="glass rounded-2xl p-4 text-left text-sm">
            <p className="font-medium">🏠 ภารกิจต่อเนื่องในชีวิตจริง (วินัย + รักษ์โลก)</p>
            <p className="text-[var(--color-ink-dim)] mt-1">
              คืนนี้ลองเป็นนักสืบที่บ้าน: นับว่าขยะที่บ้านมีประเภทไหนมากที่สุด แล้วพรุ่งนี้เช็กอินและเล่าใน <b>Green Quest วันนี้</b> ที่หน้า Green City
            </p>
          </div>
          <div className="flex flex-wrap gap-2 justify-center">
            {finalScore < 60 && (
              <button onClick={() => window.location.reload()} className="btn-primary rounded-xl px-6 py-3">
                ลองใหม่อีกครั้ง
              </button>
            )}
            <button onClick={() => navigate('/world')} className={finalScore < 60 ? 'btn-ghost rounded-xl px-6 py-3' : 'btn-primary rounded-xl px-6 py-3'}>
              กลับสู่ Green City
            </button>
          </div>
        </div>
      )}
    </MissionShell>
  )
}

const BIN_ORDER: WasteCategory[] = ['organic', 'recycle', 'general', 'hazardous']
const BIN_COLORS: Record<WasteCategory, string> = { organic: '#22C55E', recycle: '#EAB308', general: '#2563EB', hazardous: '#EF4444' }

/** The student's own data from the driving game, shown before the class-wide chart. */
function EvidenceCard({ log }: { log: CollectorResult['log'] }) {
  const right = log.filter((e) => e.correct === e.chosen).length
  const wrong = log.filter((e) => e.correct !== e.chosen)
  return (
    <div className="rounded-2xl p-4 border" style={{ background: 'rgba(125,211,252,0.06)', borderColor: 'rgba(125,211,252,0.35)' }}>
      <p className="text-sm font-medium">🔎 หลักฐานที่เธอเก็บได้: {log.length} ชิ้น · แยกถูก {right} ชิ้น</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
        {BIN_ORDER.map((c) => {
          const items = log.filter((e) => e.correct === c)
          return (
            <div key={c} className="rounded-xl p-2.5" style={{ background: `${BIN_COLORS[c]}14`, border: `1px solid ${BIN_COLORS[c]}55` }}>
              <p className="text-[11px]" style={{ color: BIN_COLORS[c] }}>{CATEGORY_LABEL[c]}</p>
              <p className="font-display text-xl font-bold">{items.length}</p>
              <p className="text-base leading-none">{items.map((e) => e.emoji).join(' ') || '–'}</p>
            </div>
          )
        })}
      </div>
      {wrong.length > 0 && (
        <p className="text-xs text-[var(--color-coral)] mt-2.5">
          ⚠ ทิ้งผิดถัง: {wrong.map((e) => `${e.name} (ควรเป็น${CATEGORY_LABEL[e.correct]})`).join(', ')}
        </p>
      )}
    </div>
  )
}
