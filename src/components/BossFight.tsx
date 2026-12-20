import { useEffect, useRef, useState } from 'react'
import { BOSS_HP, BUG_CARDS, CITY_LIGHTS, SECONDS_PER_QUESTION, nextQuestion, shuffledFamilies, type BossQuestion, type BugId } from '../games/rescue/bossContent'
import { burstConfetti } from '../lib/confetti'
import { fluent } from '../lib/fluent'
import { sfx } from '../lib/sfx'

export interface BossResult {
  won: boolean
  hits: Record<BugId, number>
}
type Phase = 'intro' | 'ask' | 'hit' | 'miss' | 'won' | 'lost'

const TAUNTS = ['ฮ่า ๆ หาข้าให้เจอสิ!', 'เมืองนี้ต้องมืดสนิท!', 'อ่านโค้ดไม่ทันล่ะสิ!', 'ยังมีลูกน้องข้าอีกเพียบ!', 'อ๊ากก เจ็บนะ!', 'เป็นไปไม่ได้! เหลืออีกนิดเดียว!']
const BUILDINGS = [78, 112, 92, 126, 84]

function City({ lights, hp, shake, taunt, won }: { lights: number; hp: number; shake: boolean; taunt: string; won: boolean }) {
  return (
    <div className="relative rounded-2xl overflow-hidden transition-all duration-700" style={{ height: 210, background: won ? 'linear-gradient(180deg,#38bdf8,#bae6fd)' : 'linear-gradient(180deg,#1e1038,#3b1d5e)', border: `2px solid ${won ? '#facc15' : '#a855f7'}` }}>
      <div className="absolute inset-x-[3%] bottom-0 flex items-end gap-[2%]" role="img" aria-label={`ตึกที่ไฟยังสว่าง ${lights} จาก ${CITY_LIGHTS}`}>
        {BUILDINGS.map((h, b) => {
          const on = b < lights
          return (
            <div key={b} className="flex-1 grid grid-cols-3 gap-1 p-1.5 content-start rounded-t-md transition-colors duration-500" style={{ height: h, background: on ? '#334155' : '#0f0a1a' }}>
              {Array.from({ length: Math.floor(h / 18) * 3 }, (_, w) => (
                <span key={w} className="h-2.5 rounded-sm transition-colors duration-500" style={{ background: on ? (w % 4 === 1 ? '#64748b' : '#fde047') : '#1e1730' }} />
              ))}
            </div>
          )
        })}
      </div>
      {won ? (
        <img src={fluent('sun')} alt="" className="absolute right-5 top-3 w-14 h-14 float-y" />
      ) : (
        <>
          <div className={`absolute left-1/2 -translate-x-1/2 top-1 w-28 ${shake ? 'robot-stuck' : ''}`}>
            <div className={shake ? '' : 'float-y'}>
              <img src={fluent('crown')} alt="" className="w-11 h-11 mx-auto -mb-5 relative z-10" />
              <img src={fluent('alien_monster')} alt="ราชาบั๊ก" className="w-24 h-24 mx-auto" style={{ filter: shake ? 'brightness(1.8)' : 'drop-shadow(0 0 14px #c084fc)' }} />
            </div>
          </div>
          {shake && <img src={fluent('collision')} alt="" className="absolute left-1/2 top-6 w-20 h-20 grow-in" />}
          <p className="absolute left-2 top-2 max-w-[34%] rounded-xl rounded-br-none px-2.5 py-1.5 text-xs font-semibold pop-in" key={taunt} style={{ background: '#fff', color: '#3b0764' }}>
            {taunt}
          </p>
          <div className="absolute right-2 top-2 w-[30%]">
            <p className="text-[11px] font-bold text-right">พลังบอส {hp}/{BOSS_HP}</p>
            <div className="flex gap-0.5">
              {Array.from({ length: BOSS_HP }, (_, i) => (
                <span key={i} className="h-3 flex-1 rounded-sm" style={{ background: i < hp ? '#ef4444' : 'rgba(255,255,255,0.15)' }} />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

/** Bonus fight after the three cases. Never changes the mission score. */
export function BossFight({ onDone, onSkip, again = false }: { onDone: (r: BossResult) => void; onSkip: () => void; again?: boolean }) {
  const [phase, setPhase] = useState<Phase>('intro')
  const [timed, setTimed] = useState(true)
  const [order, setOrder] = useState<BugId[]>(() => shuffledFamilies())
  const [turn, setTurn] = useState(0)
  const [recent, setRecent] = useState<string[]>([])
  const [q, setQ] = useState<BossQuestion | null>(null)
  const [hp, setHp] = useState(BOSS_HP)
  const [lights, setLights] = useState(CITY_LIGHTS)
  const [left, setLeft] = useState(SECONDS_PER_QUESTION)
  const [tried, setTried] = useState<number[]>([])
  const [late, setLate] = useState(false)
  /** hits in every attempt of this visit, so a lost fight still fills the album */
  const [hits, setHits] = useState<Record<BugId, number>>({ zero: 0, edge: 0, loop: 0 })
  const topRef = useRef<HTMLDivElement>(null)

  const ask = (t: number, ord: BugId[], rec: string[]) => {
    const n = nextQuestion(t, ord, rec)
    setQ(n)
    setRecent([...rec, n.key].slice(-3))
    setTurn(t + 1)
    setTried([])
    setLate(false)
    setLeft(SECONDS_PER_QUESTION)
    setPhase('ask')
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const start = (withTimer: boolean) => {
    const ord = shuffledFamilies()
    setTimed(withTimer)
    setOrder(ord)
    setHp(BOSS_HP)
    setLights(CITY_LIGHTS)
    ask(0, ord, recent)
  }
  const loseLight = () => {
    sfx.bad()
    setLights((n) => Math.max(0, n - 1))
  }

  useEffect(() => {
    if (phase !== 'ask' || !timed) return
    const id = setTimeout(() => {
      if (left > 1) {
        setLeft(left - 1)
        return
      }
      setLeft(0)
      setLate(true)
      setLights((n) => Math.max(0, n - 1))
      setPhase('miss')
      sfx.bad()
    }, 1000)
    return () => clearTimeout(id)
  }, [phase, timed, left])

  const choose = (i: number) => {
    if (phase !== 'ask' || !q || tried.includes(i)) return
    if (i === q.bugLine) {
      setHp(hp - 1)
      setHits({ ...hits, [q.family]: hits[q.family] + 1 })
      setPhase('hit')
      sfx.combo(BOSS_HP - hp + 2)
      return
    }
    loseLight()
    const t = [...tried, i]
    setTried(t)
    // second wrong guess: show the answer instead of letting them tap everything
    if (t.length >= 2 || lights <= 1) setPhase('miss')
  }
  const goOn = () => {
    if (hp <= 0) {
      setPhase('won')
      sfx.levelUp()
      burstConfetti(110)
    } else if (lights <= 0) {
      setPhase('lost')
      sfx.end()
    } else ask(turn, order, recent)
  }

  const shown = phase === 'hit' || phase === 'miss'
  const taunt = phase === 'hit' ? TAUNTS[4] : hp === 1 ? TAUNTS[5] : TAUNTS[turn % 4]

  if (phase === 'intro') {
    return (
      <div className="space-y-4 pop-in">
        <City lights={CITY_LIGHTS} hp={BOSS_HP} shake={false} taunt={again ? 'กล้ากลับมาอีกเรอะ!' : 'ข้าคือราชาบั๊ก!'} won={false} />
        <div className="rounded-2xl p-4 space-y-3" style={{ background: 'var(--color-surface-2)' }}>
          <p className="font-display text-xl font-bold">👾 ราชาบั๊กบุกเมือง!</p>
          <ul className="text-sm space-y-1.5">
            <li>🎯 อ่าน “ที่ถูกต้อง” กับ “อาการ” แล้ว <b>แตะบรรทัดที่ผิด</b></li>
            <li>⚔️ แตะถูก บอสเสียพลัง 1 ขีด ครบ {BOSS_HP} ขีดชนะ</li>
            <li>💡 แตะผิด ไฟตึกดับ 1 หลัง ถ้าดับครบ {CITY_LIGHTS} หลัง บอสหนีไปได้ แต่สู้ใหม่ได้เสมอ</li>
            <li>🎁 เป็นด่านโบนัส แพ้ก็ไม่เสียคะแนนภารกิจ</li>
          </ul>
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <button onClick={() => start(true)} className="btn-gold rounded-xl py-3 font-display font-semibold">
            ⚡ สู้แบบจับเวลา ({SECONDS_PER_QUESTION} วินาที/ข้อ)
          </button>
          <button onClick={() => start(false)} className="btn-primary rounded-xl py-3 font-display font-semibold">
            🐢 สู้แบบไม่จับเวลา
          </button>
        </div>
        <button onClick={onSkip} className="btn-ghost w-full rounded-xl min-h-11 text-sm">
          {again ? '← กลับ' : 'ข้ามไปก่อน กลับมาสู้ทีหลังได้'}
        </button>
      </div>
    )
  }

  if (phase === 'won' || phase === 'lost') {
    const won = phase === 'won'
    return (
      <div className="space-y-4 pop-in text-center">
        <City lights={won ? lights : 0} hp={hp} shake={false} taunt="ฮ่า ๆ ไว้เจอกันใหม่!" won={won} />
        <p className="font-display text-2xl font-bold">{won ? '🎉 ปราบราชาบั๊กสำเร็จ!' : 'ราชาบั๊กหนีไปได้!'}</p>
        <p className="text-sm">
          {won ? `ช่วยไฟเมืองไว้ได้ ${lights} จาก ${CITY_LIGHTS} หลัง และได้การ์ด “ราชาบั๊ก” เข้าแฟ้มคดี` : `โจมตีได้ ${BOSS_HP - hp} จาก ${BOSS_HP} ครั้ง บั๊กที่จับได้เก็บเข้าแฟ้มแล้ว ลองใหม่โจทย์จะไม่เหมือนเดิมนะ`}
        </p>
        <div className="grid sm:grid-cols-2 gap-3">
          <button onClick={() => onDone({ won, hits })} className={`rounded-xl py-3 font-display font-semibold ${won ? 'btn-primary sm:col-span-2' : 'btn-ghost'}`}>
            ไปต่อ →
          </button>
          {!won && (
            <button onClick={() => start(timed)} className="btn-gold rounded-xl py-3 font-display font-semibold">
              ⚔️ สู้ใหม่อีกครั้ง
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-3 scroll-mt-3" ref={topRef}>
      <City lights={lights} hp={hp} shake={phase === 'hit'} taunt={taunt} won={false} />
      {timed && (
        <div className="flex items-center gap-2 text-sm font-bold" role="timer">
          ⏱ <span className="w-6 text-right">{left}</span>
          <span className="flex-1 h-2.5 rounded-full overflow-hidden" style={{ background: 'var(--color-surface-3)' }}>
            <span className="block h-full transition-all duration-1000 ease-linear" style={{ width: `${(left / SECONDS_PER_QUESTION) * 100}%`, background: left > 20 ? '#5eead4' : left > 10 ? '#fbbf24' : '#ef4444' }} />
          </span>
        </div>
      )}
      <div className="rounded-xl px-4 py-2.5 text-sm space-y-1" style={{ background: 'var(--color-surface-2)' }}>
        <p>🎯 <b>ที่ถูกต้อง:</b> {q!.goal}</p>
        <p>🚨 <b>อาการ:</b> {q!.symptom}</p>
        {!shown && <p className="text-[var(--color-gold)] font-bold">👉 {tried.length ? 'บรรทัดนั้นไม่ผิด เหลือโอกาสอีก 1 ครั้ง' : 'แตะบรรทัดที่ผิด 1 บรรทัด'}</p>}
      </div>
      <div className="rounded-2xl p-2 font-mono text-sm" style={{ background: '#0b1715', border: '1px solid var(--color-surface-3)' }}>
        {q!.lines.map((l, i) => {
          const bug = shown && i === q!.bugLine
          const wrong = tried.includes(i)
          return (
            <button
              key={`${q!.key}-${turn}-${i}`}
              disabled={shown || wrong}
              onClick={() => choose(i)}
              data-line={i}
              className="w-full text-left flex items-center gap-2 rounded-lg px-2 min-h-11 enabled:hover:bg-white/10"
              style={{ background: bug ? 'rgba(34,197,94,0.22)' : wrong ? 'rgba(239,68,68,0.18)' : undefined }}
            >
              <span className="w-5 text-[var(--color-ink-dim)] shrink-0">{i + 1}</span>
              <span style={{ paddingLeft: l.indent * 16 }}>
                {bug ? (
                  <>
                    <s className="opacity-60">{l.text}</s>
                    <b className="block text-[#86efac]">{q!.fixed}</b>
                  </>
                ) : (
                  l.text
                )}
              </span>
              {wrong && <span className="ml-auto">❌</span>}
              {bug && <span className="ml-auto">🔧</span>}
            </button>
          )
        })}
      </div>
      {shown && (
        <div role="status" className="rounded-2xl p-3 space-y-3 pop-in" style={{ background: phase === 'hit' ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)', border: `1px solid ${phase === 'hit' ? '#4ade80' : '#f87171'}` }}>
          <div className="flex items-center gap-3">
            <img src={fluent(BUG_CARDS[q!.family].pic)} alt="" className="w-11 h-11 shrink-0" />
            <p className="text-sm">
              <b>{phase === 'hit' ? `โดนเต็ม ๆ! จับ “${BUG_CARDS[q!.family].name}” ได้` : late ? `หมดเวลา! นี่คือฝีมือ “${BUG_CARDS[q!.family].name}”` : `ที่แท้คือฝีมือ “${BUG_CARDS[q!.family].name}”`}</b>
              <br />
              {q!.why}
            </p>
          </div>
          <button onClick={goOn} className={`${phase === 'hit' ? 'btn-gold' : 'btn-primary'} w-full rounded-xl py-3 font-display font-semibold`}>
            {hp <= 0 ? '💥 ปิดฉากราชาบั๊ก!' : lights <= 0 ? 'ดูผลการต่อสู้' : phase === 'hit' ? '⚔️ โจมตีต่อ' : 'สู้ต่อ →'}
          </button>
        </div>
      )}
    </div>
  )
}
