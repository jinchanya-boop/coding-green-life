import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ClassTreeBanner } from '../components/ClassTree'
import { FriendFeed } from '../components/FriendFeed'
import { NewsBanner } from '../components/NewsBanner'
import { WeeklyQuests } from '../components/WeeklyQuests'
import { useStudent } from '../context/StudentContext'
import { Avatar } from '../components/Avatar'
import { MissionNode } from '../components/MissionNode'
import { GreenCityBanner } from '../components/GreenCityBanner'
import { AmbientBackground } from '../components/AmbientBackground'
import { AssessmentSummary } from '../components/AssessmentSummary'
import { DailyGreenPanel } from '../components/DailyGreenPanel'
import { NextStepCard } from '../components/NextStepCard'
import { DisciplineBadges } from '../components/DisciplineBadges'
import { OrientationTour } from '../components/OrientationTour'
import { GPAS_STEPS, MISSIONS, missionLockReason, xpToNextLevel } from '../data/missions'
import { checkInStreak, cityHealth, habitsOf } from '../data/greenHabits'
import { supabaseEnabled } from '../lib/supabase'
import { SyncBadge } from '../components/SyncBadge'
import { DOLLS, dollsFound, openQuestions, readClaw } from '../games/claw/clawContent'
import { fluent } from '../lib/fluent'
import { lookValue, readShop } from '../data/shop'

function Tile({ icon, title, text, color, onClick }: { icon: string; title: string; text: string; color: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="glass card-hover rounded-2xl p-4 text-left flex flex-col gap-2 h-full">
      <div className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl" style={{ background: `${color}1A`, border: `1.5px solid ${color}` }}>
        {icon}
      </div>
      <p className="font-display font-semibold leading-tight">{title}</p>
      <p className="text-[11px] text-[var(--color-ink-dim)] leading-snug">{text}</p>
    </button>
  )
}

export default function StudentWorld() {
  const { profile, heroLevelName, logout } = useStudent()
  const navigate = useNavigate()
  const [tourOpen, setTourOpen] = useState(() => !habitsOf(profile).tutorialDone)

  if (!profile) return null

  const h = habitsOf(profile)
  const nextLevel = xpToNextLevel(profile.xp)
  const completedCount = Object.values(profile.missions).filter((m) => m.status === 'completed').length
  const streak = checkInStreak(h.checkInDays)
  const health = cityHealth(profile, MISSIONS.length)
  const xpPct = nextLevel.next ? Math.min(100, nextLevel.pct) : 100

  const handleLogout = async () => {
    const msg = supabaseEnabled
      ? 'ออกจากระบบ? ความคืบหน้าบันทึกออนไลน์แล้ว เข้าสู่ระบบเครื่องไหนก็เล่นต่อได้'
      : 'ออกจากระบบ? (โหมดทดลอง: ข้อมูลอยู่ในเครื่องนี้เท่านั้น)'
    if (!window.confirm(msg)) return
    const res = await logout()
    if (res === 'unsynced') {
      const really = window.confirm(
        '⚠️ ตอนนี้เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ความคืบหน้าล่าสุดยังไม่ถูกบันทึกออนไลน์\n\n' +
          'แนะนำให้กด "ยกเลิก" แล้วรอให้เน็ตกลับมาก่อน\n' +
          'ถ้าออกตอนนี้ ความคืบหน้าล่าสุดอาจหาย — ต้องการออกจริงหรือไม่?'
      )
      if (!really) return
      await logout(true)
    }
    navigate('/', { replace: true })
  }

  return (
    <div className="min-h-screen eco-grid-bg pb-20 relative">
      <AmbientBackground />
      {tourOpen && <OrientationTour onClose={() => setTourOpen(false)} />}

      <header className="sticky top-0 z-20 backdrop-blur-md bg-[var(--color-bg)]/80 border-b border-white/5">
        <div className="max-w-3xl mx-auto px-4 sm:px-5 pt-3.5 pb-3 flex items-center gap-3">
          <div className="relative">
            <Avatar id={lookValue(profile.avatar, readShop(profile.drafts))} size={48} />
            <span className="absolute -bottom-1 -right-1 text-[10px] font-display font-bold rounded-full px-1.5 py-0.5" style={{ background: 'var(--color-gold)', color: 'var(--color-bg-deep)' }}>
              Lv{profile.level}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline gap-2">
              <h1 className="font-display font-semibold truncate">{profile.name}</h1>
              <span className="text-xs text-[var(--color-ink-dim)] shrink-0">{profile.className}</span>
            </div>
            <div className="flex items-center gap-2">
              <p className="text-[11px] font-medium tracking-wide text-gradient">{heroLevelName}</p>
              <SyncBadge />
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2">
            <span className="chip chip-gold" title="วันเรียนต่อเนื่อง">
              🔥 {streak}
            </span>
            <span className="chip" title="Green Energy">
              🌱 {profile.greenEnergy}
            </span>
          </div>
          <button onClick={() => setTourOpen(true)} title="วิธีเล่น" className="w-9 h-9 rounded-full btn-ghost flex items-center justify-center text-sm shrink-0">
            ❓
          </button>
          <button
            onClick={() => navigate('/survey')}
            title="ทำแบบประเมินความพึงพอใจ"
            className="btn-gold px-3 py-1.5 rounded-lg text-xs shrink-0"
          >
            📋 <span className="hidden sm:inline">แบบประเมิน</span>
          </button>
          <button
            title="เปลี่ยนผู้เล่น / ออกจากระบบ"
            onClick={handleLogout}
            className="w-9 h-9 rounded-full flex items-center justify-center text-base shrink-0 hover:opacity-80 transition-opacity"
            style={{ background: 'rgba(255,100,100,0.12)', border: '1px solid var(--color-coral)' }}
          >
            🚪
          </button>
        </div>
        <div className="max-w-3xl mx-auto px-4 sm:px-5 pb-3">
          <div className="flex justify-between text-[11px] mb-1 text-[var(--color-ink-dim)]">
            <span>⭐ {profile.xp} XP</span>
            <span className="sm:hidden">🔥 {streak} · 🌱 {profile.greenEnergy}</span>
            <span className="hidden sm:inline">{nextLevel.next ? `อีก ${nextLevel.remaining} XP → ${nextLevel.next}` : 'ระดับสูงสุดแล้ว!'}</span>
          </div>
          <div className="h-2 rounded-full bg-[var(--color-surface-2)] overflow-hidden">
            <div className="h-full rounded-full transition-all duration-700" style={{ width: `${xpPct}%`, background: 'linear-gradient(90deg,#F4B942,#6EF2DC)' }} />
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-5 mt-6 relative z-10">
        <GreenCityBanner health={health} />

        <NewsBanner />

        <NextStepCard profile={profile} />

        <WeeklyQuests />

        <ClassTreeBanner />

        <FriendFeed />

        <DailyGreenPanel />

        <button
          onClick={() => navigate('/claw')}
          className="card-hover w-full rounded-2xl p-4 mb-8 text-left flex items-center gap-3"
          style={{ background: 'linear-gradient(100deg,#0f766e,#134e4a)', border: '2px solid var(--color-gold)' }}
        >
          <img src={fluent('teddy_bear')} alt="" className="w-16 h-16 shrink-0 float-y" />
          <span className="flex-1 min-w-0">
            <span className="block font-display text-lg font-bold">ตู้คีบรักษ์โลก</span>
            <span className="block text-xs">
              {openQuestions(profile.missions).length ? 'คีบตุ๊กตา ตอบคำถามทบทวน ลุ้นแจ็คพอตและตัวลับ' : '🔒 ผ่านภารกิจ M01 แล้วมาคีบกัน'}
            </span>
          </span>
          <span className="chip chip-gold shrink-0">
            🧸 {dollsFound(readClaw(profile.drafts))}/{DOLLS.length}
          </span>
        </button>

        {/* ---------- Mission map grouped by GPAS 5 Steps ---------- */}
        <section className="mb-8">
          <div className="flex items-end justify-between mb-4">
            <div>
              <h2 className="font-display text-xl font-semibold">แผนที่ภารกิจ</h2>
              <p className="text-xs text-[var(--color-ink-dim)]">GPAS 5 Steps × 3R — ทำตามลำดับ ได้ 60% ขึ้นไปจึงปลดล็อกขั้นถัดไป</p>
            </div>
            <p className="font-display text-sm shrink-0">
              <span className="text-[var(--color-gold)] font-bold text-lg">{completedCount}</span>
              <span className="text-[var(--color-ink-dim)]"> / {MISSIONS.length}</span>
            </p>
          </div>

          <div className="relative space-y-5">
            {GPAS_STEPS.filter((g) => g.missions.length > 0).map((g) => (
              <div key={g.key} className="relative pl-12">
                <div className="absolute left-0 top-0 bottom-0 flex flex-col items-center" aria-hidden>
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center font-display font-bold text-sm" style={{ background: `${g.color}22`, color: g.color, border: `1.5px solid ${g.color}` }}>
                    {g.key}
                  </div>
                  <div className="flex-1 w-0.5 mt-1 rounded-full" style={{ background: `linear-gradient(${g.color}88, transparent)` }} />
                </div>
                <p className="text-sm font-medium mb-2 pt-1.5">
                  <span style={{ color: g.color }}>{g.name}</span>
                  <span className="text-[var(--color-ink-dim)] font-normal"> · {g.th}</span>
                  <span className="text-[var(--color-ink-faint)] text-xs font-normal"> · 3R: {g.threeR}</span>
                </p>
                <div className="space-y-2.5">
                  {g.missions.map((id) => {
                    const mission = MISSIONS.find((m) => m.id === id)!
                    const saved = profile.missions[id] ?? { status: 'locked' as const, bestScore: 0, attempts: 0 }
                    const reason = missionLockReason(profile, id)
                    const state = reason ? { ...saved, status: 'locked' as const } : saved
                    return (
                      <MissionNode
                        key={id}
                        mission={mission}
                        state={state}
                        accent={g.color}
                        lockHint={reason === 'pretest' ? '🔒 ทำ Pre-test ก่อนจึงเริ่มภารกิจได้' : undefined}
                        onClick={() => {
                          if (state.status !== 'locked') navigate(`/mission/${id}`)
                        }}
                      />
                    )
                  })}
                </div>
              </div>
            ))}

            {/* S: Self-Regulating */}
            {(() => {
              const s = GPAS_STEPS.find((g) => g.key === 'S')!
              return (
                <div className="relative pl-12">
                  <div className="absolute left-0 top-0" aria-hidden>
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center font-display font-bold text-sm" style={{ background: `${s.color}22`, color: s.color, border: `1.5px solid ${s.color}` }}>
                      {s.key}
                    </div>
                  </div>
                  <p className="text-sm font-medium mb-2 pt-1.5">
                    <span style={{ color: s.color }}>{s.name}</span>
                    <span className="text-[var(--color-ink-dim)] font-normal"> · {s.th}</span>
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <Tile icon="🧪" title="Coding Lab" text="ฝึกซ้ำ 7 เลเวล ไม่จำกัดครั้ง" color="#5EEAD4" onClick={() => navigate('/lab')} />
                    <Tile icon="📁" title="Green Portfolio" text="รวมผลงาน เหรียญ คำมั่นสัญญา" color="#F4B942" onClick={() => navigate('/portfolio')} />
                    <Tile
                      icon="📝"
                      title={profile.preTest ? (profile.postTest ? 'ผล Pre/Post-test' : 'Post-test') : 'Pre-test'}
                      text={profile.preTest ? (profile.postTest ? 'ดูพัฒนาการของตัวเองด้านล่าง' : 'วัดผลหลังผจญภัย') : 'วัดพื้นฐานก่อนเริ่มภารกิจ'}
                      color="#F2765C"
                      onClick={() => {
                        if (!profile.preTest) navigate('/assessment/pre')
                        else if (!profile.postTest) navigate('/assessment/post')
                        else document.getElementById('assessment-summary')?.scrollIntoView({ behavior: 'smooth' })
                      }}
                    />
                  </div>
                </div>
              )
            })()}
          </div>
        </section>

        <DisciplineBadges profile={profile} compact />

        {/* ---------- Community & creation ---------- */}
        <section className="mb-8">
          <h2 className="font-display text-xl font-semibold mb-3">สร้างสรรค์ & แบ่งปัน</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <Tile
              icon="🕹️"
              title="Green Arcade"
              text={`เกมพักสมอง 4 เกม · มีตั๋ว ${profile.arcade?.tickets ?? 0} ใบ`}
              color="#38BDF8"
              onClick={() => navigate('/arcade')}
            />
            <Tile icon="🛍️" title="ร้านแต่งตัวฮีโร่" text="แลกหมวกและเพื่อนคู่ใจด้วยตั๋ว" color="#F2765C" onClick={() => navigate('/shop')} />
            <Tile icon="🎮" title="ตู้เกมของห้อง" text="ส่งเกมของเธอ เล่นเกมเพื่อน ให้ดาวกัน" color="#7DD3FC" onClick={() => navigate('/studio')} />
            <Tile icon="🏆" title="TOP 10 และเพื่อนๆ" text="ใครเข้ามาแล้ว ใครอยู่ด่านไหน" color="#F4B942" onClick={() => navigate('/progress')} />
            {profile.postTest && (
              <Tile icon="🌟" title="แบบสำรวจความพึงพอใจ" text="บอกความรู้สึกของเธอให้ครูฟัง" color="#5EEAD4" onClick={() => navigate('/survey')} />
            )}
          </div>
        </section>

        {profile.preTest && profile.postTest && (
          <div id="assessment-summary">
            <AssessmentSummary pre={profile.preTest} post={profile.postTest} />
          </div>
        )}
      </main>
    </div>
  )
}
