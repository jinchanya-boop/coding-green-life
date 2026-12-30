import { parseLook } from '../data/shop'
import { fluent } from '../lib/fluent'
import type { AvatarId } from '../types'
import { HeroFigure } from './HeroFigure'

export const AVATARS: { id: AvatarId; label: string; emoji: string; color: string }[] = [
  { id: 'fern', label: 'เฟิร์น', emoji: '🌿', color: '#5EEAD4' },
  { id: 'coral', label: 'คอรัล', emoji: '🪸', color: '#F2765C' },
  { id: 'moss', label: 'มอส', emoji: '🍃', color: '#8FD694' },
  { id: 'ember', label: 'เอมเบอร์', emoji: '🔥', color: '#F4B942' },
]

/** below this size only the head and shoulders are drawn, inside a coloured circle */
const FULL_FROM = 44

/**
 * A hero (a cartoon kid, see HeroFigure), and what they wear from the shop. `id` is a
 * base avatar, or the whole look as stored for classmates ("fern|crown|cat_face",
 * see data/shop). `hat` / `pet` override the look (the shop's fitting room).
 */
export function Avatar({ id, size = 56, hat, pet }: { id: string; size?: number; hat?: string | null; pet?: string | null }) {
  const look = parseLook(id)
  const a = AVATARS.find((v) => v.id === look.base) ?? AVATARS[0]
  const onHead = hat === undefined ? look.hat : hat
  const withMe = pet === undefined ? look.pet : pet
  const full = size >= FULL_FROM
  return (
    <div
      className={`relative shrink-0 ${full ? '' : 'rounded-full'}`}
      style={{
        width: size,
        height: size,
        background: full ? `radial-gradient(circle at 50% 58%, ${a.color}40, ${a.color}10 62%, transparent 70%)` : `${a.color}26`,
        border: full ? undefined : `2px solid ${a.color}`,
      }}
    >
      <svg viewBox={full ? '-6 -22 112 136' : '14 6 72 72'} className="absolute inset-0 w-full h-full overflow-visible" aria-hidden>
        {full && <ellipse cx={50} cy={109} rx={24} ry={4} fill="rgba(0,0,0,0.28)" />}
        <HeroFigure id={a.id} head={!full} />
        {onHead && <image href={fluent(onHead)} x={29} y={full ? -21 : -20} width={42} height={42} transform="rotate(-8 50 0)" />}
        {withMe && (full ? <image href={fluent(withMe)} x={-6} y={78} width={34} height={34} /> : <image href={fluent(withMe)} x={2} y={48} width={30} height={30} />)}
      </svg>
    </div>
  )
}
