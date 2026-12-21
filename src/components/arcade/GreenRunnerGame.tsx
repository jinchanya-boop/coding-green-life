import { useEffect, useMemo, useRef, useState } from 'react'
import type Phaser from 'phaser'
import type { RunnerScene, RunnerStats } from '../../games/runner/RunnerScene'
import { CATEGORY_INFO, RUNNER_QUIZ, RUNNER_TIPS, type RunnerCategory, type RunnerQuiz } from '../../games/runner/runnerContent'
import coachImg from '../../assets/characters/coach.png'
import { fitStage, isPhone } from '../../lib/phaserStage'
import { sfx } from '../../lib/sfx'
import { GameStage } from '../GameStage'

type Phase = 'loading' | 'playing' | 'quiz' | 'over'

/**
 * M1 reward game. Phaser (≈1 MB) is downloaded only when this component
 * mounts, so it never slows down the rest of the platform.
 */
export function GreenRunnerGame({ onEnd }: { onEnd: (score: number) => void }) {
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<RunnerScene | null>(null)
  const gameRef = useRef<Phaser.Game | null>(null)
  const [phase, setPhase] = useState<Phase>('loading')
  const [score, setScore] = useState(0)
  const [reviveUsed, setReviveUsed] = useState(false)
  const [quiz, setQuiz] = useState<RunnerQuiz | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const [stats, setStats] = useState<RunnerStats | null>(null)
  // a phone lying down is low, so the question card is wide there
  const [phone] = useState(isPhone)
  const tip = useMemo(() => RUNNER_TIPS[Math.floor(Math.random() * RUNNER_TIPS.length)], [])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      // Thai text is drawn onto the canvas, so the web fonts must be ready first
      await Promise.all([document.fonts.load('20px Kanit'), document.fonts.load('bold 20px Kanit')]).catch(() => {})
      const [{ default: PhaserLib }, { RunnerScene: Scene, W, H }] = await Promise.all([import('phaser'), import('../../games/runner/RunnerScene')])
      if (cancelled || !hostRef.current) return
      const scene = new Scene()
      sceneRef.current = scene
      if (import.meta.env.DEV) (window as unknown as { __runner?: RunnerScene }).__runner = scene // for automated play-tests
      gameRef.current = new PhaserLib.Game({
        type: PhaserLib.AUTO,
        parent: hostRef.current,
        width: W,
        height: H,
        backgroundColor: '#BFE8F5',
        physics: { default: 'arcade', arcade: { debug: false } },
        scale: { mode: PhaserLib.Scale.FIT, autoCenter: PhaserLib.Scale.CENTER_BOTH },
        audio: { noAudio: true },
        scene: [],
      })
      fitStage(gameRef.current)
      gameRef.current.scene.add('runner', scene, true, {
        onScore: (s: number) => setScore(s),
        onFall: (s: number) => {
          setScore(s)
          setPhase('quiz')
        },
      })
      setPhase('playing')
    })()
    return () => {
      cancelled = true
      gameRef.current?.destroy(true)
      gameRef.current = null
    }
  }, [])

  // pick a question when the runner falls (only one revive per run)
  useEffect(() => {
    if (phase !== 'quiz') return
    if (reviveUsed) {
      finish()
      return
    }
    setQuiz(RUNNER_QUIZ[Math.floor(Math.random() * RUNNER_QUIZ.length)])
    setPicked(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase])

  const finish = () => {
    const s = sceneRef.current
    setStats(s ? { ...s.stats, collected: { ...s.stats.collected }, wrong: [...s.stats.wrong] } : null)
    setPhase('over')
    sfx.end()
    gameRef.current?.destroy(true)
    gameRef.current = null
  }

  const answer = (i: number) => {
    if (picked !== null || !quiz) return
    setPicked(i)
    if (i === quiz.answer) sfx.good()
    else sfx.bad()
  }

  const afterAnswer = () => {
    setReviveUsed(true)
    if (quiz && picked === quiz.answer) {
      setPhase('playing')
      sceneRef.current?.revive()
    } else finish()
  }

  if (phase === 'over') return <RunSummary score={score} stats={stats} tip={tip} onDone={() => onEnd(score)} />

  return (
    <GameStage hostRef={hostRef} gameRef={gameRef} background="#0b2a24" onQuit={finish} quitText="จบการวิ่งรอบนี้เลยไหม? คะแนนที่ทำได้จะถูกบันทึก">
      {phase === 'loading' && <p className="absolute inset-0 flex items-center justify-center text-sm text-[#0b2a24]">กำลังโหลดเกม...</p>}

      {phase === 'quiz' && quiz && (
        <div className="absolute inset-0 flex items-center justify-center p-3" style={{ background: 'rgba(11,42,36,0.6)' }}>
          <div className={`glass-strong rounded-3xl w-full pop-in ${phone ? 'p-3 max-w-2xl' : 'p-5 max-w-lg'}`}>
            <div className="flex gap-3 items-start">
              <img src={coachImg} alt="โค้ชโค้ด" className={`${phone ? 'w-10' : 'w-16'} h-auto shrink-0 float-y`} />
              <div>
                <p className="text-xs text-[var(--color-gold)] font-medium">โค้ชโค้ด: ตอบถูกเพื่อวิ่งต่อ! (ได้ 1 ครั้งต่อรอบ)</p>
                <p className="font-display font-semibold mt-1">{quiz.q}</p>
              </div>
            </div>
            <div className={phone ? 'grid grid-cols-2 gap-2 mt-2' : 'space-y-2 mt-4'}>
              {quiz.options.map((o, i) => {
                const show = picked !== null
                const isAns = i === quiz.answer
                return (
                  <button
                    key={o}
                    onClick={() => answer(i)}
                    disabled={show}
                    className="w-full text-left rounded-xl px-4 py-2.5 text-sm border transition-colors"
                    style={{
                      borderColor: show && isAns ? 'var(--color-mint)' : show && i === picked ? 'var(--color-coral)' : 'var(--color-surface-3)',
                      background: show && isAns ? 'rgba(94,234,212,0.15)' : 'var(--color-surface-2)',
                    }}
                  >
                    {o}
                  </button>
                )
              })}
            </div>
            {picked !== null && (
              <div className={`pop-in ${phone ? 'mt-2 space-y-2' : 'mt-3 space-y-3'}`}>
                <p className="text-sm rounded-xl px-3 py-2" style={{ background: 'rgba(34,197,94,0.1)', color: '#A7F3D0' }}>
                  {picked === quiz.answer ? '✅ ถูกต้อง! ' : '❌ ยังไม่ถูก — '}
                  {quiz.explain}
                </p>
                <button onClick={afterAnswer} className="btn-primary w-full rounded-xl py-2.5">
                  {picked === quiz.answer ? 'วิ่งต่อ! ▶' : 'ดูผลการวิ่ง'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </GameStage>
  )
}

const ORDER: RunnerCategory[] = ['recycle', 'organic', 'hazardous']

/** End of run: the run's own data as a bar chart (links back to M1: data = evidence). */
function RunSummary({ score, stats, tip, onDone }: { score: number; stats: RunnerStats | null; tip: string; onDone: () => void }) {
  const collected = stats?.collected ?? { recycle: 0, organic: 0, hazardous: 0 }
  const max = Math.max(1, ...ORDER.map((c) => collected[c]))
  const top = ORDER.reduce((a, b) => (collected[b] > collected[a] ? b : a), ORDER[0])
  const total = ORDER.reduce((n, c) => n + collected[c], 0)
  return (
    <div className="glass-strong rounded-3xl p-6 pop-in">
      <p className="text-center text-4xl">🏃‍♀️</p>
      <p className="text-center font-display text-4xl font-bold text-[var(--color-gold)] mt-1">{score}</p>
      <p className="text-center text-sm text-[var(--color-ink-dim)]">
        วิ่ง {stats?.seconds ?? 0} วินาที · คอมโบสูงสุด x{stats?.bestCombo ?? 0}
      </p>

      <div className="mt-5 rounded-2xl p-4" style={{ background: 'rgba(8,21,18,0.35)' }}>
        <p className="text-sm font-medium mb-3">📊 ข้อมูลจากรอบนี้: เก็บขยะถูกประเภท {total} ชิ้น</p>
        <div className="space-y-2">
          {ORDER.map((c) => (
            <div key={c} className="flex items-center gap-3">
              <span className="text-xs w-24 shrink-0" style={{ color: CATEGORY_INFO[c].css }}>
                {CATEGORY_INFO[c].label}
              </span>
              <div className="flex-1 h-4 rounded bg-[var(--color-surface-2)] overflow-hidden">
                <div className="h-full rounded transition-all duration-700" style={{ width: `${(collected[c] / max) * 100}%`, background: CATEGORY_INFO[c].css }} />
              </div>
              <span className="text-xs w-6 text-right">{collected[c]}</span>
            </div>
          ))}
        </div>
        {total > 0 && (
          <p className="text-xs text-[var(--color-ink-dim)] mt-3">
            นักสืบสรุป: รอบนี้เธอเก็บ<b style={{ color: CATEGORY_INFO[top].css }}>{CATEGORY_INFO[top].label}</b>ได้มากที่สุด
          </p>
        )}
        {stats && stats.wrong.length > 0 && (
          <p className="text-xs text-[var(--color-coral)] mt-2">
            ⚠ เก็บผิดประเภท {stats.wrong.length} ครั้ง เช่น {stats.wrong.slice(0, 3).map((w) => `${w.name} (${CATEGORY_INFO[w.category].label})`).join(', ')}
          </p>
        )}
      </div>

      <p className="text-sm mt-4 rounded-xl px-3 py-2" style={{ background: 'rgba(34,197,94,0.1)', color: '#A7F3D0' }}>
        💡 เกร็ดความรู้: {tip}
      </p>
      <button onClick={onDone} className="btn-primary w-full rounded-xl py-3 mt-5">
        ไปต่อ
      </button>
    </div>
  )
}
