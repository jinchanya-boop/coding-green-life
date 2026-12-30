// A living Green City: the more missions, real-life eco actions and check-ins
// the student completes, the cleaner the city gets (smog clears, trees grow,
// solar panels and a wind turbine appear). `health` is 0-100.

import { currentSeason } from '../lib/season'
import { SeasonLayer } from './SeasonLayer'

// ordered from the centre outward so narrow (mobile) crops still show growth first
const TREE_SLOTS = [400, 340, 460, 290, 520, 240, 570, 190, 620, 140, 670, 90, 720, 40, 770]

function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16))
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16))
  return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('')
}

function stageLabel(health: number) {
  if (health < 20) return { text: 'เมืองกำลังป่วย — ขยะล้น ควันเต็มฟ้า', color: 'var(--color-coral)' }
  if (health < 45) return { text: 'เริ่มฟื้นตัว — ฟ้าเริ่มใสขึ้นแล้ว', color: 'var(--color-gold)' }
  if (health < 75) return { text: 'เมืองสีเขียว — ต้นไม้เริ่มเต็มเมือง', color: 'var(--color-mint)' }
  return { text: 'GREEN CITY สมบูรณ์แบบ — เธอคือฮีโร่!', color: '#A7F3D0' }
}

export function GreenCityBanner({ health = 0 }: { health?: number }) {
  const t = Math.max(0, Math.min(100, health)) / 100
  const skyTop = mix('#2A2622', '#0F2E36', t)
  const skyBottom = mix('#3B3328', '#1B4A40', t)
  const hillFar = mix('#3A3A2C', '#1E4A3E', t)
  const hillNear = mix('#4A4433', '#256049', t)
  const treeCount = 3 + Math.round(t * (TREE_SLOTS.length - 3))
  const smog = 1 - t
  const stage = stageLabel(health)
  const season = currentSeason()

  return (
    <div className="relative rounded-3xl overflow-hidden mb-6 glass" style={{ height: 210 }}>
      <svg viewBox="0 0 800 210" className="absolute inset-0 w-full h-full" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="gc-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={skyTop} />
            <stop offset="100%" stopColor={skyBottom} />
          </linearGradient>
          <radialGradient id="gc-sun" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FDE68A" stopOpacity={0.35 + 0.55 * t} />
            <stop offset="100%" stopColor="#FDE68A" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="800" height="210" fill="url(#gc-sky)" style={{ transition: 'fill 1s' }} />
        <circle cx="670" cy="55" r="90" fill="url(#gc-sun)" />
        <circle cx="670" cy="55" r="26" fill="#FDE68A" opacity={0.35 + 0.6 * t} />

        {/* clean clouds */}
        <g opacity={0.15 + 0.4 * t} fill="#EAF4EF">
          <ellipse cx="140" cy="45" rx="34" ry="12" />
          <ellipse cx="165" cy="38" rx="24" ry="10" />
          <ellipse cx="430" cy="30" rx="28" ry="10" />
          <ellipse cx="452" cy="24" rx="18" ry="8" />
        </g>

        {/* smog — fades as the city heals */}
        <g opacity={smog * 0.45} fill="#6B6152">
          <ellipse cx="160" cy="55" rx="130" ry="18" />
          <ellipse cx="420" cy="45" rx="150" ry="16" />
          <ellipse cx="660" cy="62" rx="140" ry="18" />
        </g>

        <path d="M0 145 Q100 105 220 135 T480 125 T800 140 V210 H0 Z" fill={hillFar} opacity="0.9" />

        {/* skyline */}
        <g fill={mix('#1E1B17', '#0F2721', t)}>
          <rect x="60" y="110" width="26" height="70" rx="3" />
          <rect x="95" y="90" width="22" height="90" rx="3" />
          <rect x="125" y="125" width="30" height="55" rx="3" />
          <rect x="560" y="100" width="24" height="80" rx="3" />
          <rect x="592" y="120" width="30" height="60" rx="3" />
          <rect x="630" y="85" width="20" height="95" rx="3" />
          <rect x="700" y="115" width="26" height="65" rx="3" />
          {/* central district — visible on narrow screens */}
          <rect x="255" y="112" width="24" height="68" rx="3" />
          <rect x="285" y="96" width="20" height="84" rx="3" />
          <rect x="500" y="104" width="26" height="76" rx="3" />
          <rect x="532" y="124" width="20" height="56" rx="3" />
        </g>
        {/* factory chimney smoke when unhealthy */}
        {smog > 0.35 && (
          <g opacity={smog} fill="#7A6E5C">
            <rect x="540" y="104" width="8" height="20" />
            <circle cx="544" cy="95" r="8" />
            <circle cx="552" cy="83" r="10" />
            <circle cx="562" cy="69" r="12" />
          </g>
        )}
        <g fill="#FDE68A" opacity={0.4 + 0.5 * t}>
          {[[67, 120], [77, 120], [67, 135], [102, 103], [102, 120], [567, 113], [599, 133], [636, 100], [707, 127], [262, 122], [270, 138], [291, 108], [291, 126], [507, 116], [516, 132], [538, 136]].map(([x, y], i) => (
            <rect key={i} x={x} y={y} width="5" height="6" />
          ))}
        </g>
        {/* roof gardens + solar */}
        {t > 0.3 && (
          <g fill="#4ADE80" opacity="0.9">
            <rect x="93" y="87" width="26" height="6" rx="2" />
            <rect x="283" y="93" width="24" height="6" rx="2" />
            <rect x="628" y="82" width="24" height="6" rx="2" />
          </g>
        )}
        {t > 0.5 && (
          <g className="grow-in">
            <rect x="500" y="97" width="26" height="6" fill="#38BDF8" opacity="0.85" />
            <rect x="255" y="105" width="24" height="6" fill="#38BDF8" opacity="0.85" />
            <rect x="560" y="93" width="24" height="7" fill="#38BDF8" opacity="0.85" transform="skewX(-12)" />
            <rect x="700" y="108" width="26" height="7" fill="#38BDF8" opacity="0.85" transform="skewX(-12) translate(22 0)" />
          </g>
        )}
        {/* wind turbine */}
        {t > 0.7 && (
          <g transform="translate(420 72)" className="grow-in">
            <rect x="-1.5" y="0" width="3" height="70" fill="#E5F4EE" />
            <g style={{ transformOrigin: '0 0', animation: 'spin 4s linear infinite' }}>
              <path d="M0 0 L-3 -28 L3 -28 Z" fill="#E5F4EE" />
              <path d="M0 0 L24 14 L21 19 Z" fill="#E5F4EE" />
              <path d="M0 0 L-21 19 L-24 14 Z" fill="#E5F4EE" />
            </g>
            <circle r="3" fill="#E5F4EE" />
          </g>
        )}

        <path d="M0 170 Q120 140 260 165 T520 155 T800 170 V210 H0 Z" fill={hillNear} />

        {/* trash piles while unhealthy */}
        {smog > 0.45 && (
          <g opacity={smog}>
            {[310, 445, 560].map((x) => (
              <g key={x} transform={`translate(${x} 182)`}>
                <ellipse cx="0" cy="8" rx="18" ry="6" fill="#5B4E3A" />
                <rect x="-10" y="-2" width="8" height="10" fill="#9CA3AF" transform="rotate(-15)" />
                <rect x="2" y="-4" width="7" height="12" fill="#F2765C" opacity="0.8" transform="rotate(12)" />
              </g>
            ))}
          </g>
        )}

        {/* trees grow with health */}
        <g>
          {TREE_SLOTS.slice(0, treeCount).map((x, i) => (
            <g key={x} transform={`translate(${x} ${178 + (i % 3) * 4})`}>
              <g className="grow-in" style={{ animationDelay: `${i * 40}ms` }}>
                <rect x="-2" y="10" width="4" height="12" fill="#0F2721" />
                <circle cx="0" cy="4" r="11" fill="#22C55E" opacity="0.92" />
                <circle cx="-6" cy="8" r="8" fill="#16A34A" opacity="0.92" />
                <circle cx="6" cy="8" r="8" fill="#16A34A" opacity="0.92" />
              </g>
            </g>
          ))}
        </g>

        {t > 0.3 && (
          <g stroke="#EAF4EF" strokeWidth="1.5" fill="none" opacity="0.65">
            <path d="M330 50 q6 -8 12 0 q6 -8 12 0" />
            <path d="M360 65 q5 -7 10 0 q5 -7 10 0" />
          </g>
        )}
      </svg>

      {season && <SeasonLayer season={season} />}

      <div
        className="absolute inset-0 flex items-end justify-between gap-3 p-4"
        style={{ background: 'linear-gradient(180deg, transparent 35%, rgba(8,21,18,0.75) 100%)' }}
      >
        <div>
          <p className="font-display text-2xl font-bold text-white drop-shadow tracking-wide">GREEN CITY</p>
          <p className="text-xs mt-0.5 font-medium" style={{ color: stage.color }}>
            {stage.text}
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[10px] uppercase tracking-wider text-white/70">สุขภาพเมือง</p>
          <p className="font-display text-2xl font-bold text-white leading-none">{health}%</p>
          <div className="w-28 h-1.5 rounded-full bg-white/15 mt-1.5 overflow-hidden">
            <div className="h-full rounded-full transition-all duration-700" style={{ width: `${health}%`, background: 'linear-gradient(90deg,#F4B942,#5EEAD4)' }} />
          </div>
        </div>
      </div>
    </div>
  )
}
