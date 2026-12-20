import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MissionShell } from '../components/MissionShell'
import { ReflectionForm, type ReflectionAnswers } from '../components/ReflectionForm'
import { DialogueScene, type DialogueLine } from '../components/DialogueScene'
import { RescueCaseGame, type CaseResult } from '../components/RescueCaseGame'
import { BossFight, type BossResult } from '../components/BossFight'
import { BugAlbum } from '../components/BugAlbum'
import { fluent } from '../lib/fluent'
import { RewardUnlockCard } from '../components/RewardUnlockCard'
import { MISSIONS } from '../data/missions'
import { CASES, rankOf } from '../games/rescue/rescueContent'
import { ALBUM_KEY, addCatches, cardsFound, readAlbum } from '../games/rescue/bossContent'
import { useStudent } from '../context/StudentContext'

const mission = MISSIONS.find((m) => m.id === 'm4')!

const INTRO_DIALOGUE: DialogueLine[] = [
  { speaker: 'ระบบเตือนภัย', variant: 'alert', text: 'แจ้งเตือน! แก๊งบั๊กบุก Green City ตู้รับขวด เรือนกระจก และหุ่นยนต์ตรวจเวร ทำงานผิดหมดเลย!', color: '#F87171' },
  { speaker: 'น้องกรีน', variant: 'green', text: 'นักสืบอย่างเธอช่วยได้! ดูว่าเมืองผิดตรงไหน แล้วไล่ดูโค้ดทีละบรรทัดเพื่อหาตัวบั๊ก' },
  { speaker: 'น้องกรีน', variant: 'green', text: 'ค่อย ๆ ดูหลักฐานก่อนชี้ตัวนะ เดาผิดคะแนนคดีจะลด แต่ลองใหม่ได้เสมอ!' },
]

type Stage = 'intro' | 'rematch' | 'case' | 'boss' | 'reflect' | 'done'

export default function Mission4DebugDetective() {
  const navigate = useNavigate()
  const { recordMissionResult, profile, saveDraft } = useStudent()
  const [stage, setStage] = useState<Stage>('intro')
  const [startedAt, setStartedAt] = useState(() => Date.now())
  /** time spent on the three cases only — the boss is a bonus */
  const [timeSeconds, setTimeSeconds] = useState(0)
  const [showAlbum, setShowAlbum] = useState(false)
  const album = readAlbum(profile?.drafts)
  const passedBefore = profile?.missions.m4?.status === 'completed'
  const [results, setResults] = useState<CaseResult[]>([])
  const caseIndex = results.length
  const finalScore = results.length ? Math.round(results.reduce((a, r) => a + r.score, 0) / results.length) : 0

  const handleCaseDone = (r: CaseResult) => {
    const all = [...results, r]
    setResults(all)
    const bug = CASES[caseIndex].bug.id
    saveDraft(ALBUM_KEY, addCatches(album, { [bug]: 1 }, { [bug]: rankOf(r.score).stars }))
    if (all.length === CASES.length) {
      setTimeSeconds(Math.round((Date.now() - startedAt) / 1000))
      setStage('boss')
    }
    window.scrollTo({ top: 0 })
  }

  const handleBossDone = (r: BossResult) => {
    saveDraft(ALBUM_KEY, addCatches(album, { ...r.hits, king: r.won ? 1 : 0 }))
    setShowAlbum(true)
    setStage(stage === 'rematch' ? 'intro' : 'reflect')
    window.scrollTo({ top: 0 })
  }

  const handleReflectionSubmit = (answers: ReflectionAnswers) => {
    const errorTypes = results.flatMap((r) => r.errors)
    recordMissionResult(
      'm4',
      {
        score: finalScore,
        maxScore: 100,
        correctCount: CASES.length,
        wrongCount: errorTypes.length,
        errorTypes,
        timeSeconds,
      },
      answers
    )
    setStage('done')
  }

  return (
    <MissionShell mission={mission} focus={stage !== 'intro'} wide={stage === 'case'}>
      {stage === 'intro' && (
        <div className="space-y-4">
          <DialogueScene
            lines={INTRO_DIALOGUE}
            onDone={() => {
              setStartedAt(Date.now())
              setStage('case')
            }}
            buttonLabel="🚨 ออกไปกู้เมือง!"
          />
          {passedBefore && (
            <button onClick={() => setStage('rematch')} className="btn-gold w-full rounded-xl py-3 font-display font-semibold">
              👾 ท้าสู้ราชาบั๊กอีกครั้ง
            </button>
          )}
          <button onClick={() => setShowAlbum(!showAlbum)} aria-expanded={showAlbum} className="btn-ghost w-full rounded-xl min-h-11 text-sm font-semibold">
            📁 แฟ้มคดีของฉัน ({cardsFound(album)}/4) {showAlbum ? '▲' : '▼'}
          </button>
          {showAlbum && <BugAlbum album={album} />}
        </div>
      )}

      {stage === 'case' && (
        <RescueCaseGame key={CASES[caseIndex].id} c={CASES[caseIndex]} no={caseIndex + 1} total={CASES.length} onDone={handleCaseDone} />
      )}

      {stage === 'boss' && <BossFight onDone={handleBossDone} onSkip={() => setStage('reflect')} />}
      {stage === 'rematch' && <BossFight again onDone={handleBossDone} onSkip={() => setStage('intro')} />}

      {stage === 'reflect' && <ReflectionForm onSubmit={handleReflectionSubmit} />}

      {stage === 'done' && (
        <div className="text-center space-y-5 py-8">
          <div className="text-5xl">{finalScore / 100 >= 0.6 ? '🏅' : '🌱'}</div>
          <p className="font-display text-2xl font-semibold">คะแนน {finalScore} / 100</p>
          <p className="text-sm text-[var(--color-ink-dim)]">
            {finalScore / 100 >= 0.6 ? 'ภารกิจสำเร็จ! ปลดล็อกด่านถัดไปแล้ว' : 'ยังไม่ผ่านเกณฑ์ ลองใหม่อีกครั้งได้เลย'}
          </p>
          <div className="grid grid-cols-3 gap-2">
            {results.map((r, i) => (
              <div key={CASES[i].id} className="rounded-2xl p-3 space-y-1" style={{ background: 'var(--color-surface-2)' }}>
                <img src={fluent(CASES[i].icon)} alt="" className="w-10 h-10 mx-auto" />
                <p className="text-xs font-semibold">{CASES[i].place}</p>
                <p className="text-xs">{'⭐'.repeat(rankOf(r.score).stars)}</p>
              </div>
            ))}
          </div>
          <BugAlbum album={album} />
          {finalScore >= 60 && <RewardUnlockCard missionId="m4" />}
          <button
            onClick={() => navigate('/world')}
            className="rounded-lg px-6 py-3 font-display font-medium text-[var(--color-bg-deep)]"
            style={{ background: 'var(--color-mint)' }}
          >
            กลับสู่ Green City
          </button>
        </div>
      )}
    </MissionShell>
  )
}
