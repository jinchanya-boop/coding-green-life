import { fluent } from '../lib/fluent'
import type { Season } from '../lib/season'

const COLORS = ['#fde047', '#f472b6', '#5eead4', '#f97316', '#a78bfa', '#4ade80']
// fixed "random" spread, so the picture does not jump between renders
const spread = (i: number, n: number) => ((i * 37) % n) / n

/** The festive layer over the Green City picture. Pure decoration: all of it is aria-hidden. */
export function SeasonLayer({ season }: { season: Season }) {
  const fall = (count: number, piece: (i: number) => React.ReactNode, slow = 1) =>
    Array.from({ length: count }, (_, i) => (
      <span key={i} className="season-fall absolute top-0" style={{ left: `${spread(i, count) * 100}%`, animationDuration: `${(3 + spread(i * 7, count) * 3) * slow}s`, animationDelay: `${-spread(i * 3, count) * 6}s` }}>
        {piece(i)}
      </span>
    ))
  const fx = season.effect
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
      {fx === 'fireworks' &&
        [
          [12, 14],
          [38, 8],
          [62, 18],
          [84, 6],
          [26, 30],
        ].map(([x, y], i) => (
          // a burst: 12 thin sparks turned around one centre, drawn in CSS (no square picture behind it)
          <span key={i} className="season-pop absolute w-14 h-14" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.7}s` }}>
            {Array.from({ length: 12 }, (_, k) => (
              <span
                key={k}
                className="absolute left-1/2 top-0 w-[3px] h-1/2 rounded-full origin-bottom"
                style={{ marginLeft: -1.5, transform: `rotate(${k * 30}deg)`, background: `linear-gradient(to top, transparent 30%, ${COLORS[(i + k) % COLORS.length]})` }}
              />
            ))}
          </span>
        ))}
      {fx === 'confetti' && fall(26, (i) => <span className="block w-2 h-3 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} />)}
      {fx === 'petals' && fall(14, () => <img src={fluent('cherry_blossom')} alt="" className="w-5 h-5" />, 1.6)}
      {fx === 'leaves' && fall(12, (i) => <img src={fluent(i % 3 ? 'seedling' : 'fallen_leaf')} alt="" className="w-6 h-6" />, 1.6)}
      {fx === 'water' && fall(18, () => <img src={fluent('droplet')} alt="" className="w-4 h-4" />, 0.5)}
      {fx === 'rain' && fall(40, () => <span className="block w-px h-4 rounded" style={{ background: 'rgba(186,230,253,0.7)' }} />, 0.25)}
      <p className="absolute left-3 top-3 right-3 sm:right-auto sm:max-w-[70%] rounded-xl px-2.5 py-1.5 flex items-center gap-2 text-xs font-semibold text-white" style={{ background: 'rgba(8,21,18,0.6)', backdropFilter: 'blur(2px)' }}>
        <img src={fluent(season.pic)} alt="" className="w-7 h-7 shrink-0" />
        <span>{season.say}</span>
      </p>
    </div>
  )
}
