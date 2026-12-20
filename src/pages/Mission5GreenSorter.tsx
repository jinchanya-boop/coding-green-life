import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DialogueScene, type DialogueLine } from '../components/DialogueScene'
import { GreenGameLab, MyGamePlay, StyleStep, type LabResult } from '../components/GreenGameLab'
import { MissionShell } from '../components/MissionShell'
import { ReflectionForm, type ReflectionAnswers } from '../components/ReflectionForm'
import { RewardUnlockCard } from '../components/RewardUnlockCard'
import { MISSIONS } from '../data/missions'
import { useStudent } from '../context/StudentContext'
import { MY_GAME_KEY, readMyGame, type MyGame } from '../games/lab/labContent'
import { fluent } from '../lib/fluent'

const mission = MISSIONS.find((m) => m.id === 'm5')!
const INTRO: DialogueLine[] = [
  { speaker: 'น้องกรีน', variant: 'green', text: 'ยินดีต้อนรับสู่ Green Game Lab! วันนี้เธอไม่ได้มาแค่เล่นเกม แต่มาสร้างเกมของตัวเอง' },
  { speaker: 'น้องกรีน', variant: 'green', text: 'ในแล็บมีเกมที่ยังสร้างไม่เสร็จ เล่นแล้วแต้มไม่ขึ้น พลาดก็ไม่เป็นไร เพราะยังไม่มีใครใส่กฎให้' },
  { speaker: 'น้องกรีน', variant: 'green', text: 'ใส่กฎให้ถูก แล้วปรับจนผู้ทดสอบทั้ง 3 คนสนุก คะแนนมาจากการออกแบบ ไม่ใช่ความไวของนิ้ว!' },
]
type Stage = 'intro' | 'mine' | 'restyle' | 'lab' | 'launch' | 'reflect' | 'done'

export default function Mission5GreenSorter() {
  const navigate = useNavigate()
  const { recordMissionResult, profile, saveDraft } = useStudent()
  const [stage, setStage] = useState<Stage>('intro')
  const [startedAt, setStartedAt] = useState(() => Date.now())
  const [timeSeconds, setTimeSeconds] = useState(0)
  const [result, setResult] = useState<LabResult | null>(null)
  const game = readMyGame(profile?.drafts)
  const score = result?.score ?? 0

  const go = (s: Stage) => {
    setStage(s)
    window.scrollTo({ top: 0 })
  }
  const save = (g: MyGame) => saveDraft(MY_GAME_KEY, g)
  const submit = (answers: ReflectionAnswers) => {
    if (!result) return
    recordMissionResult('m5', { score, maxScore: 100, correctCount: result.correct, wrongCount: result.errors.length, errorTypes: result.errors, timeSeconds }, answers)
    go('done')
  }

  return (
    <MissionShell mission={mission} focus={stage !== 'intro'} wide={stage === 'lab' || stage === 'restyle'}>
      {stage === 'intro' && (
        <div className="space-y-4">
          <DialogueScene
            lines={INTRO}
            onDone={() => {
              setStartedAt(Date.now())
              go('lab')
            }}
            buttonLabel="🎮 เข้าแล็บสร้างเกม!"
          />
          {game && (
            <div className="rounded-2xl p-4 flex items-center gap-3" style={{ background: 'var(--color-surface-2)', border: '2px solid var(--color-gold)' }}>
              <img src={fluent(game.hero)} alt="" className="w-14 h-14 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-display font-bold break-words">{game.name}</p>
                <p className="text-xs text-[var(--color-ink-dim)]">เกมของฉัน · สถิติ {game.best} แต้ม</p>
                <div className="flex flex-wrap gap-2 mt-2">
                  <button className="btn-gold rounded-xl px-4 min-h-11 text-sm font-semibold" onClick={() => go('mine')}>
                    ▶ เล่น
                  </button>
                  <button className="btn-ghost rounded-xl px-4 min-h-11 text-sm font-semibold" onClick={() => go('restyle')}>
                    🎨 แต่งใหม่
                  </button>
                  <button className="btn-ghost rounded-xl px-4 min-h-11 text-sm font-semibold" onClick={() => navigate('/studio')}>
                    🚀 ตู้เกมของห้อง
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {stage === 'lab' && (
        <GreenGameLab
          onDone={(r) => {
            setResult(r)
            save(r.game)
            setTimeSeconds(Math.round((Date.now() - startedAt) / 1000))
            go('launch')
          }}
        />
      )}
      {stage === 'launch' && game && <MyGamePlay first game={game} onBest={(best) => save({ ...game, best })} onExit={() => go('reflect')} exitLabel="ไปสะท้อนความคิด →" />}
      {stage === 'mine' && game && <MyGamePlay game={game} onBest={(best) => save({ ...game, best })} onExit={() => go('intro')} exitLabel="← กลับ" />}
      {stage === 'restyle' && game && (
        <StyleStep
          game={game}
          button="💾 บันทึก"
          onDone={(g) => {
            save(g)
            go('mine')
          }}
        />
      )}
      {stage === 'reflect' && <ReflectionForm onSubmit={submit} />}

      {stage === 'done' && result && (
        <div className="text-center space-y-5 py-8">
          <div className="text-5xl">{score >= 60 ? '🏅' : '🌱'}</div>
          <p className="font-display text-2xl font-semibold">คะแนน {score} / 100</p>
          <p className="text-sm text-[var(--color-ink-dim)]">{score >= 60 ? 'ภารกิจสำเร็จ! ปลดล็อกด่านถัดไปแล้ว' : 'ยังไม่ผ่านเกณฑ์ ลองสร้างใหม่อีกครั้งได้เลย'}</p>
          <div className="rounded-2xl p-4 space-y-1" style={{ background: 'var(--color-surface-2)' }}>
            <img src={fluent(result.game.hero)} alt="" className="w-16 h-16 mx-auto" />
            <p className="font-display font-bold break-words">{result.game.name}</p>
            <p className="text-sm">🧩 ใส่กฎครบ 4 ข้อ (ลองผิด {result.errors.length} ครั้ง)</p>
            <p className="text-sm">
              🎚️ ผู้ทดสอบสนุก {result.happy}/3 คน (ทดสอบ {result.tests} ครั้ง)
            </p>
          </div>
          {score >= 60 && <RewardUnlockCard missionId="m5" />}
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button onClick={() => navigate('/studio')} className="btn-gold rounded-xl px-6 py-3 font-display font-semibold">
              🚀 ส่งขึ้นตู้เกมของห้อง
            </button>
            <button onClick={() => navigate('/world')} className="btn-primary rounded-xl px-6 py-3 font-display font-medium">
              กลับสู่ Green City
            </button>
          </div>
        </div>
      )}
    </MissionShell>
  )
}
