import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { TICKET_REWARDS, useStudent } from '../context/StudentContext'
import { toPlayers, type Player, type RosterRow } from '../lib/classBoard'
import { STAGES, classTree, stageKey, type ClassTree as Tree } from '../lib/classTree'
import { burstConfetti } from '../lib/confetti'
import { fluent } from '../lib/fluent'
import { sfx } from '../lib/sfx'
import { fetchClassRoster } from '../lib/supabase'

type Move = 'sway' | 'flutter' | 'hop' | 'walk' | 'bob'
type Thing = [pic: string, left: number, bottom: number, size: number, move?: Move]
const TREE: Thing = ['deciduous_tree', 31, 9, 38, 'sway']
const PINES: Thing[] = [['evergreen_tree', 3, 17, 25, 'sway'], ['evergreen_tree', 72, 17, 25, 'sway']]
/** left and bottom in % of the picture, size in % of its width; later ones stand in front */
const SCENES: Thing[][] = [
  [],
  [['seedling', 42, 13, 16, 'sway']],
  [['potted_plant', 38, 11, 24, 'sway'], ['snail', 70, 7, 8, 'walk']],
  [TREE, ['snail', 72, 6, 8, 'walk'], ['butterfly', 66, 50, 8, 'flutter']],
  [TREE, ['sunflower', 10, 8, 15, 'sway'], ['sunflower', 23, 3, 12, 'sway'], ['sunflower', 75, 8, 15, 'sway'], ['butterfly', 70, 54, 9, 'flutter'], ['honeybee', 16, 44, 7, 'flutter']],
  [...PINES, TREE, ['owl', 45, 44, 10, 'bob'], ['sunflower', 22, 3, 12, 'sway'], ['sunflower', 67, 3, 12, 'sway'], ['butterfly', 66, 60, 8, 'flutter'], ['honeybee', 24, 42, 6, 'flutter'], ['turtle', 80, 3, 11, 'walk']],
  [['rainbow', 58, 24, 45], ...PINES, TREE, ['owl', 45, 44, 10, 'bob'], ['sunflower', 21, 3, 12, 'sway'], ['sunflower', 64, 3, 12, 'sway'], ['butterfly', 66, 62, 8, 'flutter'], ['honeybee', 24, 42, 6, 'flutter'], ['fox', 6, 3, 13, 'hop'], ['turtle', 80, 3, 12, 'walk']],
]
/** the land gets greener and the sky clearer as the class goes on: sky top, sky bottom, far hills, near hills, grass */
const LAND = [
  ['#64748b', '#cbd5e1', '#8b9a8f', '#9a8f6a', '#8a6b3f'],
  ['#4b86a8', '#cfe8ee', '#86a58f', '#9aa765', '#8c8a45'],
  ['#3b93bd', '#d3f1f5', '#7fb39a', '#8fb55f', '#6f9a3c'],
  ['#2a9fd0', '#d6f6fa', '#6fbf9c', '#7fc25a', '#58a03a'],
  ['#1fa5dc', '#dffaf6', '#5fc59b', '#6fc856', '#4aa33c'],
  ['#159fdc', '#e2fbf3', '#4fc397', '#5cc455', '#3a9a3d'],
  ['#0f97dc', '#fdf3d0', '#45c494', '#52c454', '#2f943c'],
]

/** Moving picture of one stage. All motion is CSS, and stops when the device asks for less motion. */
export function TreePicture({ stage }: { stage: number }) {
  const [sky, low, far, near, grass] = LAND[stage]
  const wait = (i: number) => ({ animationDelay: `${-i * 0.9}s` })
  return (
    <div role="img" aria-label={`ต้นไม้ของห้อง ขั้น${STAGES[stage].name}`} className="scene relative block w-full rounded-2xl overflow-hidden" style={{ aspectRatio: '16 / 10', background: `linear-gradient(180deg, ${sky} 0%, ${low} 72%)` }}>
      {stage > 0 && <img src={fluent('sun')} alt="" className="scene-sun absolute" style={{ left: '5%', top: '6%', width: '15%' }} />}
      {[
        [8, 13, 0],
        [20, 9, 22],
        ...(stage === 0 ? [[2, 16, 11]] : []),
      ].map(([top, w, d]) => (
        <img key={d} src={fluent('cloud')} alt="" className="scene-cloud absolute left-0" style={{ top: `${top}%`, width: `${w}%`, animationDelay: `${-d - 8}s` }} />
      ))}
      <svg viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 w-full h-full">
        <path d="M0 64 Q20 44 42 60 Q62 38 88 58 Q112 42 132 57 Q148 48 160 58 V100 H0Z" fill={far} />
        <path d="M0 74 Q34 58 72 72 Q112 60 160 70 V100 H0Z" fill={near} />
      </svg>
      <img src={fluent('school')} alt="" className="absolute" style={{ left: '26%', bottom: '29%', width: '11%' }} />
      <svg viewBox="0 0 160 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 w-full h-full">
        <path d="M0 82 Q44 75 84 80 Q126 84 160 78 V100 H0Z" fill={grass} />
      </svg>
      {stage === 0 && (
        <>
          <span className="absolute rounded-[50%]" style={{ left: '39%', bottom: '8%', width: '22%', height: '10%', background: '#5b3a1e' }} />
          <span className="scene-hop absolute rounded-[50%]" style={{ left: '47.5%', bottom: '13%', width: '5%', height: '9%', background: '#d9a25f' }} />
          <img src={fluent('cloud')} alt="" className="scene-bob absolute" style={{ left: '37%', top: '8%', width: '26%' }} />
          {[42, 49, 55].map((left, i) => (
            <img key={left} src={fluent('droplet')} alt="" className="scene-drop absolute" style={{ left: `${left}%`, top: '42%', width: '4%', animationDelay: `${-i * 0.55}s` }} />
          ))}
        </>
      )}
      {SCENES[stage].map(([pic, left, bottom, size, move], i) => (
        // position, growing in and moving are separate, since each uses its own transform
        <span key={i} className="grow-in absolute" style={{ left: `${left}%`, bottom: `${bottom}%`, width: `${size}%` }}>
          <img src={fluent(pic)} alt="" className={`block w-full ${move ? `scene-${move}` : ''}`} style={wait(i)} />
        </span>
      ))}
    </div>
  )
}

function Progress({ t }: { t: Tree }) {
  const from = t.goals[t.stage]
  const to = t.goals[t.stage + 1] ?? from
  const pct = t.left ? Math.round(((t.water - from) / (to - from)) * 100) : 100
  return (
    <div>
      <div className="h-3 rounded bg-[var(--color-surface-2)]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="ความคืบหน้าไปขั้นถัดไป">
        <div className="h-full rounded transition-all duration-700" style={{ width: `${pct}%`, background: 'var(--color-mint)' }} />
      </div>
      <p className="text-sm mt-1.5">{t.left ? `ช่วยกันผ่านอีก ${t.left} ด่าน จะโตเป็น “${STAGES[t.stage + 1].name}”` : 'ทุกคนในห้องผ่านครบทุกด่าน ป่าสมบูรณ์แล้ว!'}</p>
    </div>
  )
}

/** The tree of one class. With `mine`, the student sees their own share and can collect the reward. */
export function ClassTreeCard({ players, className, mine }: { players: Player[]; className: string; mine?: string }) {
  const { profile, claimTickets } = useStudent()
  const t = classTree(players, className)
  const my = players.find((p) => p.id === mine)
  const keys = Array.from({ length: t.stage }, (_, i) => stageKey(profile?.term, className, i + 1)).filter((k) => !profile?.arcade?.rewarded.includes(k))
  const claim = () => {
    if (!claimTickets(keys, TICKET_REWARDS.classTree)) return
    burstConfetti(80)
    sfx.levelUp()
  }
  return (
    <section className="glass rounded-3xl p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4 items-center">
      <TreePicture stage={t.stage} />
      <div className="space-y-3">
        <div>
          <h2 className="font-display text-xl font-semibold">ต้นไม้ของ {className}</h2>
          <p className="text-sm text-[var(--color-ink-dim)]">
            ขั้นที่ {t.stage + 1}/{STAGES.length} “{STAGES[t.stage].name}” · ผ่านรวมกัน {t.water} ด่าน จากเพื่อน {t.helpers} คน
          </p>
        </div>
        <Progress t={t} />
        {my && (
          <p className="text-sm rounded-xl px-3 py-2" style={{ background: 'rgba(94,234,212,0.1)' }}>
            💧 {my.passed ? `เธอช่วยรดน้ำไปแล้ว ${my.passed} ด่าน ขอบคุณนะ` : 'ผ่านด่านแรกของเธอ ต้นไม้ของห้องจะโตขึ้นทันที'}
          </p>
        )}
        {my && my.passed > 0 && keys.length > 0 && (
          <button onClick={claim} className="btn-gold rounded-xl px-5 min-h-11 font-display font-semibold">
            🎟 ต้นไม้โตแล้ว รับตั๋วเกม {keys.length * TICKET_REWARDS.classTree} ใบ
          </button>
        )}
      </div>
    </section>
  )
}

/** Every class's tree side by side: no ranking, each class grows its own. */
export function ClassForest({ players, classes, onPick }: { players: Player[]; classes: string[]; onPick: (c: string) => void }) {
  return (
    <section>
      <h2 className="font-display text-xl font-semibold mb-3">ต้นไม้ของแต่ละห้อง</h2>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        {classes.map((c) => {
          const t = classTree(players, c)
          return (
            <button key={c} onClick={() => onPick(c)} className="glass card-hover rounded-2xl p-2.5 text-left">
              <TreePicture stage={t.stage} />
              <span className="block font-display font-semibold mt-2">{c}</span>
              <span className="block text-sm text-[var(--color-ink-dim)]">{t.left ? `อีก ${t.left} ด่าน โตอีกขั้น` : 'ป่าสมบูรณ์แล้ว'}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

// The map page is opened after every game, so the class list is asked for at most every 2 minutes.
let cache: { who: string; at: number; players: Player[] } | null = null

/** Small card on the student's map page. Shows nothing while offline. */
export function ClassTreeBanner() {
  const { profile } = useStudent()
  const navigate = useNavigate()
  const id = profile?.id ?? ''
  const term = profile?.term
  const passed = Object.values(profile?.missions ?? {}).filter((m) => m.status === 'completed').length
  // passing a mission must show up at once
  const who = `${id}:${passed}`
  const [players, setPlayers] = useState<Player[]>(() => (cache?.who === who ? cache.players : []))
  useEffect(() => {
    if (!id || (cache?.who === who && Date.now() - cache.at < 120_000)) return
    let gone = false
    fetchClassRoster(term)
      .then((rows) => {
        const list = toPlayers(rows as RosterRow[])
        cache = { who, at: Date.now(), players: list }
        if (!gone) setPlayers(list)
      })
      .catch(() => {})
    return () => {
      gone = true
    }
  }, [id, who, term])

  if (!profile || !players.some((p) => p.id === id)) return null
  const t = classTree(players, profile.className)
  const gift = passed > 0 && Array.from({ length: t.stage }, (_, i) => stageKey(term, profile.className, i + 1)).some((k) => !profile.arcade?.rewarded.includes(k))
  return (
    <button onClick={() => navigate('/progress')} className="glass card-hover w-full rounded-2xl p-3 mb-6 text-left flex items-center gap-3">
      <span className="w-24 sm:w-28 shrink-0">
        <TreePicture stage={t.stage} />
      </span>
      <span className="flex-1 min-w-0 block">
        <span className="block font-display text-lg font-bold">ต้นไม้ของ {profile.className}</span>
        <Progress t={t} />
        {gift && <span className="chip chip-gold mt-1.5">🎟 มีตั๋วรอรับ</span>}
      </span>
    </button>
  )
}
