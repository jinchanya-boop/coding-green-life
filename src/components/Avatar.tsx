import { parseLook } from '../data/shop'
import { fluent } from '../lib/fluent'
import type { AvatarId } from '../types'

export const AVATARS: { id: AvatarId; label: string; emoji: string; color: string }[] = [
  { id: 'fern', label: 'เฟิร์น', emoji: '🌿', color: '#5EEAD4' },
  { id: 'coral', label: 'คอรัล', emoji: '🪸', color: '#F2765C' },
  { id: 'moss', label: 'มอส', emoji: '🍃', color: '#8FD694' },
  { id: 'ember', label: 'เอมเบอร์', emoji: '🔥', color: '#F4B942' },
]

/**
 * A hero's face, and what they wear from the shop. `id` is a base avatar, or the
 * whole look as stored for classmates ("fern|crown|cat_face", see data/shop).
 * `hat` / `pet` override the look (the shop's fitting room).
 */
export function Avatar({ id, size = 56, hat, pet }: { id: string; size?: number; hat?: string | null; pet?: string | null }) {
  const look = parseLook(id)
  const a = AVATARS.find((v) => v.id === look.base) ?? AVATARS[0]
  const onHead = hat === undefined ? look.hat : hat
  const withMe = pet === undefined ? look.pet : pet
  return (
    <div
      className="relative flex items-center justify-center rounded-full shrink-0"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.5,
        background: `${a.color}22`,
        border: `2px solid ${a.color}`,
      }}
    >
      {a.emoji}
      {onHead && <img src={fluent(onHead)} alt="" className="absolute pointer-events-none" style={{ width: size * 0.62, left: '50%', top: 0, transform: 'translate(-50%, -58%) rotate(-8deg)' }} />}
      {withMe && <img src={fluent(withMe)} alt="" className="absolute pointer-events-none" style={{ width: size * 0.5, left: -size * 0.2, bottom: -size * 0.12 }} />}
    </div>
  )
}
