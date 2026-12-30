import type { AvatarId } from '../types'

/**
 * The four heroes, drawn as small cartoon kids (big head, round cheeks) in the
 * same spirit as the teacher's น้องกรีน art. Pure SVG, so it is sharp at every
 * size and costs no download. Coordinates: the head sits at (50, 40), feet at y≈110.
 */
const OL = '#4a2c21'
const SKIN = '#ffe2cc'

type Look = { hair: string; hairStyle: 'short' | 'bun' | 'spiky' | 'pigtails'; top: string; topDark: string; bottom?: string; mark: 'leaf' | 'heart' | 'sprout' | 'flame'; eyes: 'open' | 'happy' }
const LOOKS: Record<AvatarId, Look> = {
  fern: { hair: '#5a3826', hairStyle: 'short', top: '#5EEAD4', topDark: '#0f766e', bottom: '#1e3a5f', mark: 'leaf', eyes: 'open' },
  coral: { hair: '#b9814f', hairStyle: 'bun', top: '#F2765C', topDark: '#b4432c', mark: 'heart', eyes: 'happy' },
  moss: { hair: '#2e2522', hairStyle: 'spiky', top: '#8FD694', topDark: '#3f8f46', bottom: '#6b4a2f', mark: 'sprout', eyes: 'open' },
  ember: { hair: '#8a4b2a', hairStyle: 'pigtails', top: '#F4B942', topDark: '#b7791f', mark: 'flame', eyes: 'open' },
}

const line = { stroke: OL, strokeWidth: 2, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }

function Arm({ from, to, color }: { from: [number, number]; to: [number, number]; color: string }) {
  const d = `M${from[0]},${from[1]} L${to[0]},${to[1]}`
  return (
    <>
      <path d={d} stroke={OL} strokeWidth={9} strokeLinecap="round" />
      <path d={d} stroke={color} strokeWidth={5.5} strokeLinecap="round" />
      <circle cx={to[0]} cy={to[1]} r={4.2} fill={SKIN} {...line} strokeWidth={1.8} />
    </>
  )
}

function Mark({ kind }: { kind: Look['mark'] }) {
  if (kind === 'leaf') return <path d="M50,70 Q57,74 50,83 Q43,74 50,70 Z M50,72 L50,81" fill="#16a34a" stroke="#14532d" strokeWidth={1.2} />
  if (kind === 'heart') return <path d="M50,82 L44.5,76 A3.4,3.4 0 0 1 50,72 A3.4,3.4 0 0 1 55.5,76 Z" fill="#fff" stroke="#b4432c" strokeWidth={1.2} />
  if (kind === 'sprout') return <path d="M50,83 L50,76 M50,77 Q44,77 44,71 Q50,71 50,77 M50,76 Q56,75 56,70 Q50,70 50,76" fill="#16a34a" stroke="#14532d" strokeWidth={1.2} />
  return <path d="M50,70 Q57,76 54,81 Q50,84 46,81 Q43,76 47,73 Q48,76 50,76 Q49,73 50,70 Z" fill="#ef4444" stroke="#7f1d1d" strokeWidth={1.2} />
}

function HairBack({ look }: { look: Look }) {
  if (look.hairStyle === 'bun')
    return (
      <>
        <circle cx={69} cy={17} r={10} fill={look.hair} {...line} />
        <path d="M60,22 L55,16 L55,27 Z M60,22 L66,27 L64,31 Z" fill="#f97316" {...line} strokeWidth={1.5} />
      </>
    )
  if (look.hairStyle === 'pigtails')
    return (
      <>
        <ellipse cx={20} cy={48} rx={8} ry={11} fill={look.hair} {...line} />
        <ellipse cx={80} cy={48} rx={8} ry={11} fill={look.hair} {...line} />
        <circle cx={25} cy={38} r={3.5} fill="#ef4444" {...line} strokeWidth={1.5} />
        <circle cx={75} cy={38} r={3.5} fill="#ef4444" {...line} strokeWidth={1.5} />
      </>
    )
  return null
}

function HairFront({ look }: { look: Look }) {
  const p = { fill: look.hair, ...line }
  if (look.hairStyle === 'short')
    return (
      <>
        <path d="M25,42 C23,18 37,12 50,12 C66,12 78,20 75,42 C72,33 66,28 60,27 C57,32 50,33 44,29 C39,33 31,35 25,42 Z" {...p} />
        <path d="M50,13 Q52,4 59,5 Q53,8 53,13" {...p} />
      </>
    )
  if (look.hairStyle === 'bun')
    return (
      <>
        <path d="M25,45 C22,20 36,13 50,13 C65,13 78,21 75,45 C73,36 70,31 64,29 C60,34 52,34 47,30 C42,34 34,35 28,38 Z" {...p} />
        <path d="M26,40 Q23,52 27,57 L30,44 Z M74,40 Q77,52 73,57 L70,44 Z" {...p} />
      </>
    )
  if (look.hairStyle === 'spiky')
    return <path d="M25,43 L23,31 L30,27 L30,18 L39,18 L44,9 L51,16 L59,9 L63,18 L72,19 L71,28 L77,33 L75,43 C70,34 62,31 55,32 C48,35 38,32 25,43 Z" {...p} />
  return <path d="M25,43 C24,19 38,13 50,13 C63,13 77,19 75,43 C70,37 61,34 50,34 C39,34 30,37 25,43 Z" {...p} />
}

function Face({ look }: { look: Look }) {
  return (
    <>
      {look.eyes === 'happy' ? (
        <path d="M37,46 Q41,41 45,46 M55,46 Q59,41 63,46" fill="none" {...line} strokeWidth={2.4} />
      ) : (
        <>
          <ellipse cx={41} cy={45.5} rx={2.9} ry={3.7} fill="#3b2418" />
          <ellipse cx={59} cy={45.5} rx={2.9} ry={3.7} fill="#3b2418" />
          <circle cx={42} cy={44} r={1.1} fill="#fff" />
          <circle cx={60} cy={44} r={1.1} fill="#fff" />
        </>
      )}
      <ellipse cx={35} cy={52} rx={4.3} ry={2.5} fill="#fb9a9a" opacity={0.75} />
      <ellipse cx={65} cy={52} rx={4.3} ry={2.5} fill="#fb9a9a" opacity={0.75} />
      <path d="M45,52 Q50,59.5 55,52 Z" fill="#c2453b" {...line} strokeWidth={1.4} />
    </>
  )
}

/** The hero itself, without a frame. `head` draws the head and shoulders only, for small spots. */
export function HeroFigure({ id, head = false }: { id: AvatarId; head?: boolean }) {
  const look = LOOKS[id] ?? LOOKS.fern
  const dress = !look.bottom
  return (
    <g>
      <HairBack look={look} />
      {!head && (
        <>
          {/* legs and shoes */}
          <rect x={41} y={88} width={7} height={17} rx={3} fill={SKIN} {...line} strokeWidth={1.6} />
          <rect x={52} y={88} width={7} height={17} rx={3} fill={SKIN} {...line} strokeWidth={1.6} />
          <ellipse cx={44} cy={106} rx={5.8} ry={3.6} fill="#3b2418" />
          <ellipse cx={56} cy={106} rx={5.8} ry={3.6} fill="#3b2418" />
          <Arm from={[38, 68]} to={[29, 84]} color={look.top} />
          <Arm from={[62, 68]} to={[75, 58]} color={look.top} />
        </>
      )}
      {/* body */}
      {dress ? (
        <path d="M38,63 Q50,59 62,63 L70,96 Q50,101 30,96 Z" fill={look.top} {...line} />
      ) : (
        <>
          {!head && <path d="M37,85 L63,85 L64,97 L52,97 L50,92 L48,97 L36,97 Z" fill={look.bottom} {...line} />}
          <path d="M37,63 Q50,59 63,63 L65,89 Q50,92 35,89 Z" fill={look.top} {...line} />
        </>
      )}
      <path d="M44,62 L50,68 L56,62" fill="#fff" {...line} strokeWidth={1.6} />
      <Mark kind={look.mark} />
      {/* head */}
      <circle cx={50} cy={40} r={25} fill={SKIN} {...line} />
      <HairFront look={look} />
      <Face look={look} />
    </g>
  )
}
