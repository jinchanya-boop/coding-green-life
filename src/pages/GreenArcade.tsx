import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useStudent, TICKET_REWARDS } from '../context/StudentContext'
import { AmbientBackground } from '../components/AmbientBackground'
import { OceanRescueGame } from '../components/arcade/OceanRescueGame'
import { MergeForestGame } from '../components/arcade/MergeForestGame'
import { SeedDroneGame } from '../components/arcade/SeedDroneGame'
import { GreenRunnerGame } from '../components/arcade/GreenRunnerGame'
import { REWARD_GAMES, isRewardUnlocked, type RewardGame } from '../data/rewardGames'
import { MISSIONS } from '../data/missions'
import { REVIEWS_PER_TICKET, REVIEW_TICKETS_MAX } from '../lib/classTree'
import { ALL_DONE_TICKETS, QUEST_TICKETS } from '../lib/weekly'
import { isMuted, setMuted } from '../lib/sfx'
import { burstConfetti } from '../lib/confetti'

const GAMES = REWARD_GAMES

type GameId = RewardGame['id']

export default function GreenArcade() {
  const { profile, spendTicket, recordArcadeScore } = useStudent()
  const navigate = useNavigate()
  const [playing, setPlaying] = useState<GameId | null>(null)
  const [round, setRound] = useState(0)
  const [result, setResult] = useState<{ game: GameId; score: number; isBest: boolean } | null>(null)
  const [muted, setMutedState] = useState(isMuted())
  const [params, setParams] = useSearchParams()
  const autoStarted = useRef(false)

  // "เล่นเลย" on a mission result screen links here as /arcade?play=<game>
  useEffect(() => {
    const want = params.get('play') as GameId | null
    if (!want || !profile || autoStarted.current) return
    autoStarted.current = true
    setParams({}, { replace: true })
    const g = GAMES.find((x) => x.id === want)
    if (!g || !isRewardUnlocked(profile, g) || !spendTicket()) return
    setPlaying(want)
    setRound((r) => r + 1)
  }, [params, profile, setParams, spendTicket])

  if (!profile) return null
  const arcade = profile.arcade ?? { tickets: 0, best: {}, plays: 0, rewarded: [] }
  const tickets = arcade.tickets

  const start = (id: GameId) => {
    const g = GAMES.find((x) => x.id === id)
    if (!g || !isRewardUnlocked(profile, g)) return
    if (!spendTicket()) return
    setResult(null)
    setPlaying(id)
    setRound((r) => r + 1)
    window.scrollTo({ top: 0 })
  }

  const handleEnd = (id: GameId, score: number) => {
    const { isBest } = recordArcadeScore(id, score)
    if (isBest && score > 0) burstConfetti(50)
    setResult({ game: id, score, isBest })
    setPlaying(null)
  }

  const current = GAMES.find((g) => g.id === (playing ?? result?.game))

  return (
    <div className="min-h-screen eco-grid-bg pb-16 relative">
      <AmbientBackground />
      <header className="border-b border-white/5 relative z-10">
        <div className="max-w-3xl mx-auto px-5 py-4 flex items-center justify-between gap-3">
          <button
            onClick={() => {
              if (playing && !window.confirm('ออกจากเกมนี้? (ตั๋วที่ใช้แล้วจะไม่คืน)')) return
              navigate('/world')
            }}
            className="btn-ghost rounded-full px-3 py-1.5 text-xs"
          >
            ← Green City
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setMuted(!muted)
                setMutedState(!muted)
              }}
              className="btn-ghost rounded-full w-9 h-9 text-sm"
              title={muted ? 'เปิดเสียง' : 'ปิดเสียง'}
            >
              {muted ? '🔇' : '🔊'}
            </button>
            <span className="chip chip-gold text-sm !py-1 !px-3">🎟 {tickets} ตั๋ว</span>
          </div>
        </div>
        {!playing && (
          <div className="max-w-3xl mx-auto px-5 pb-5">
            <h1 className="font-display text-3xl font-bold">
              Green <span className="text-gradient">Arcade</span> 🕹️
            </h1>
            <p className="text-sm text-[var(--color-ink-dim)] mt-1">เกมรางวัลของฮีโร่ — ผ่านภารกิจไหน ปลดล็อกเกมนั้น · เล่นด้วยตั๋วที่ได้จากความมีวินัย 💚</p>
          </div>
        )}
      </header>

      <main className={`${playing === 'runner' ? 'max-w-5xl' : 'max-w-3xl'} mx-auto px-5 mt-5 relative z-10`}>
        {playing && current && (
          // no pop-in here: an animated parent would keep the runner from filling a phone's screen
          <div>
            <p className="font-display font-semibold text-center mb-3">
              {current.icon} {current.title}
            </p>
            {playing === 'runner' && <GreenRunnerGame key={round} onEnd={(s) => handleEnd('runner', s)} />}
            {playing === 'ocean' && <OceanRescueGame key={round} onEnd={(s) => handleEnd('ocean', s)} />}
            {playing === 'forest' && <MergeForestGame key={round} onEnd={(s) => handleEnd('forest', s)} />}
            {playing === 'drone' && <SeedDroneGame key={round} onEnd={(s) => handleEnd('drone', s)} />}
          </div>
        )}

        {!playing && result && current && (
          <section className="glass-strong rounded-3xl p-6 text-center mb-6 pop-in">
            <p className="text-5xl float-y">{result.isBest && result.score > 0 ? '🏆' : current.icon}</p>
            <p className="font-display text-xl font-semibold mt-2">{current.title}</p>
            <p className="font-display text-4xl font-bold text-[var(--color-gold)] mt-1">{result.score}</p>
            <p className="text-sm text-[var(--color-ink-dim)]">
              {result.isBest && result.score > 0 ? 'สถิติใหม่ของเธอ! 🎉' : `สถิติสูงสุด ${arcade.best[result.game] ?? 0}`}
            </p>
            <p className="text-xs mt-3 rounded-xl px-3 py-2 inline-block" style={{ background: 'rgba(34,197,94,0.1)', color: '#A7F3D0' }}>
              🌍 {current.eco}
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center mt-5">
              <button onClick={() => start(result.game)} disabled={tickets <= 0} className="btn-primary rounded-xl px-6 py-3">
                เล่นอีกครั้ง (ใช้ 1 🎟)
              </button>
              <button onClick={() => setResult(null)} className="btn-ghost rounded-xl px-6 py-3 text-sm">
                เลือกเกมอื่น
              </button>
              <button onClick={() => navigate('/world')} className="btn-ghost rounded-xl px-6 py-3 text-sm">
                กลับไปทำภารกิจ
              </button>
            </div>
          </section>
        )}

        {!playing && (
          <>
            {tickets <= 0 && (
              <div className="rounded-2xl px-4 py-3 mb-4 text-sm" style={{ background: 'rgba(242,118,92,0.12)', color: 'var(--color-coral)' }}>
                ตั๋วหมดแล้ว — เช็กอินเข้าเรียน ทำภารกิจรักษ์โลกในชีวิตจริง หรือผ่านภารกิจใหม่ เพื่อรับตั๋วเพิ่ม
              </div>
            )}
            <div className="grid sm:grid-cols-2 gap-3 mb-6">
              {GAMES.map((g) => {
                const unlocked = isRewardUnlocked(profile, g)
                const m = MISSIONS.find((x) => x.id === g.missionId)
                return (
                <div key={g.id} className={`glass rounded-3xl p-4 flex flex-col ${unlocked ? 'card-hover' : 'opacity-60'}`}>
                  <div className="h-24 rounded-2xl flex items-center justify-center text-5xl mb-3" style={{ background: `radial-gradient(circle at 50% 40%, ${g.color}40, ${g.color}10)` }}>
                    <span className={unlocked ? 'float-y' : 'grayscale'}>{unlocked ? g.icon : '🔒'}</span>
                  </div>
                  <p className="font-display font-semibold leading-tight">{g.title}</p>
                  <p className="text-[11px] font-medium mt-0.5" style={{ color: g.color }}>
                    {g.tag}
                  </p>
                  <p className="text-xs text-[var(--color-ink-dim)] mt-2 flex-1">{g.desc}</p>
                  <div className="flex items-center justify-between mt-3">
                    <span className="text-[11px] text-[var(--color-ink-faint)]">🏆 {arcade.best[g.id] ?? 0}</span>
                    {unlocked ? (
                      <button onClick={() => start(g.id)} disabled={tickets <= 0} className="btn-primary rounded-xl px-4 py-2 text-sm">
                        เล่น 🎟1
                      </button>
                    ) : (
                      <span className="text-[11px] text-right text-[var(--color-ink-dim)]">🔒 ผ่าน {m?.code} {m?.title}<br />เพื่อปลดล็อก</span>
                    )}
                  </div>
                </div>
                )
              })}
            </div>

            <section className="glass rounded-3xl p-5">
              <p className="font-display font-semibold mb-1">🎟 รับตั๋วเพิ่มได้จาก...</p>
              <p className="text-xs text-[var(--color-ink-dim)] mb-3">
                ตั๋วได้จากความมีวินัยและการทำดีต่อโลก ไม่ใช่จากการเล่นเกม · ใช้เล่นเกม หรือ
                <button onClick={() => navigate('/shop')} className="underline text-[var(--color-gold)] ml-1">
                  แลกของแต่งตัวที่ร้านแต่งตัวฮีโร่ 🛍️
                </button>
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-center">
                {[
                  { icon: '⏰', text: 'เช็กอินเข้าเรียน', n: TICKET_REWARDS.checkIn, note: 'วันละครั้ง' },
                  { icon: '🌍', text: 'ภารกิจรักษ์โลกจริง', n: TICKET_REWARDS.ecoAction, note: 'วันละครั้ง' },
                  { icon: '🏅', text: 'ผ่านภารกิจหลัก', n: TICKET_REWARDS.missionPass, note: 'ภารกิจละครั้ง' },
                  { icon: '🧪', text: 'ผ่าน Coding Lab', n: TICKET_REWARDS.labPass, note: 'เลเวลละครั้ง' },
                  { icon: '⭐', text: `เล่นและให้ดาวเพื่อนครบ ${REVIEWS_PER_TICKET} ผลงาน`, n: TICKET_REWARDS.review, note: `สูงสุด ${REVIEW_TICKETS_MAX} ใบ` },
                  { icon: '🌳', text: 'ต้นไม้ของห้องโตขึ้น', n: TICKET_REWARDS.classTree, note: 'ขั้นละครั้ง' },
                  { icon: '📅', text: 'ภารกิจประจำสัปดาห์', n: QUEST_TICKETS, note: `ข้อละครั้ง ครบ 3 ข้อแถม ${ALL_DONE_TICKETS}` },
                ].map((r) => (
                  <div key={r.text} className="rounded-2xl p-3" style={{ background: 'rgba(8,21,18,0.35)' }}>
                    <p className="text-2xl">{r.icon}</p>
                    <p className="text-xs mt-1">{r.text}</p>
                    <p className="font-display font-bold text-[var(--color-gold)]">+{r.n} 🎟</p>
                    <p className="text-[10px] text-[var(--color-ink-faint)]">{r.note}</p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  )
}
