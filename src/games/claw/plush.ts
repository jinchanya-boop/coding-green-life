/**
 * Soft-toy dolls for the claw machine, drawn as SVG. The building blocks (body,
 * paws, head, shine, blush, scarf) come from the teacher's own Christmas claw machine
 * (ระบบสุ่มชื่อ/ตู้คีบโชคคริสต์มาส.html); here they dress for Green City instead
 * of Christmas. Keyed by the doll's `pic`, so saved collections keep working.
 */
const E = (x: number, y: number, a: number, b: number, f: string, o = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${o}/>`
/** a crescent of shadow on the lower right of an ellipse */
const shade = (x: number, y: number, a: number, b: number, f: string) =>
  `<path d="M${x + a * 0.5} ${y - b * 0.866}A${a} ${b} 0 0 1 ${x - a * 0.5} ${y + b * 0.866}A${a * 1.22} ${b * 1.22} 0 0 0 ${x + a * 0.5} ${y - b * 0.866}z" fill="${f}"/>`
const scarf = (c: string, d: string) =>
  `<path d="M48 124q52 26 104 0l5 17q-57 29-114 0z" fill="${c}"/><path d="M118 140l26-6 10 46-26 5z" fill="${c}"/><path d="M130 184l24-4-1-6-25 5z" fill="${d}"/><path d="M60 131l6 18M86 137l3 18M114 137l-2 17" stroke="${d}" stroke-width="7"/>`
const round = (f: string, i: string) => E(46, 40, 22, 22, f) + E(154, 40, 22, 22, f) + E(46, 42, 12, 12, i) + E(154, 42, 12, 12, i)
const stroke = (d: string, c: string, w: number) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`

interface Plush {
  f: string
  d: string
  l: string
  limb?: string
  limbD?: string
  head?: string
  headD?: string
  pad?: string
  nose?: string
  belly?: 0
  back?: string
  mid?: string
  ears?: string
  face?: string
  eyes?: string
  top?: string
}
function plush(o: Plush) {
  const { f, d, l, limb = f, limbD = d, head = f, headD = d } = o
  return (
    (o.back ?? '') +
    E(62, 213, 29, 18, limb) +
    E(138, 213, 29, 18, limb) +
    shade(138, 213, 29, 18, limbD) +
    E(62, 215, 14, 9, o.pad ?? l) +
    E(138, 215, 14, 9, o.pad ?? l) +
    E(100, 166, 57, 53, f) +
    shade(100, 166, 57, 53, d) +
    (o.belly === 0 ? '' : E(98, 174, 35, 36, l)) +
    (o.mid ?? '') +
    `<g transform="rotate(28 44 156)">${E(44, 158, 17, 31, limb)}</g><g transform="rotate(-28 156 156)">${E(156, 158, 17, 31, limb) + shade(156, 158, 17, 31, limbD)}</g>` +
    (o.ears ?? '') +
    E(100, 82, 67, 58, head) +
    shade(100, 82, 67, 58, headD) +
    E(70, 54, 20, 10, '#fff', 'opacity=".28" transform="rotate(-28 70 54)"') +
    (o.face ?? E(100, 101, 29, 21, l) + E(100, 92, 10, 7, o.nose ?? '#4a2418') + stroke('M100 99v5m-12 1q6 8 12 0 6 8 12 0', '#4a2418', 3.5)) +
    (o.eyes ?? '') +
    E(71, 84, 9, 10, '#3a1a16') +
    E(129, 84, 9, 10, '#3a1a16') +
    E(74, 80, 3.4, 3.8, '#fff') +
    E(132, 80, 3.4, 3.8, '#fff') +
    E(53, 102, 12, 8, '#ff7f8e', 'opacity=".6"') +
    E(147, 102, 12, 8, '#ff7f8e', 'opacity=".6"') +
    (o.top ?? '')
  )
}

// scarf colours follow the shelf: coding blue, environment green, discipline yellow, rare purple, secret pink
const CODE = scarf('#3b82f6', '#dbeafe')
const ECO = scarf('#22c55e', '#dcfce7')
const DISC = scarf('#f59e0b', '#fff7ed')
const RARE = scarf('#a855f7', '#fde047')
const SECRET = scarf('#ec4899', '#fce7f3')
const beak = '<path d="M86 96q14-10 28 0-6 16-14 17-8-1-14-17z" fill="#ffa51f"/><path d="M86 96q14 7 28 0" stroke="#d47c00" stroke-width="3" fill="none"/>'
const smile = stroke('M88 108q12 12 24 0', '#4a2418', 4)

const DOLL_ART: Record<string, string> = {
  // coding
  robot: plush({
    f: '#cfd8e3', d: '#9fb0c4', l: '#eef3f8', belly: 0, nose: '#64748b',
    ears: stroke('M100 30V-6', '#64748b', 7) + E(100, -12, 11, 11, '#ef4444') + E(32, 84, 12, 18, '#94a3b8') + E(168, 84, 12, 18, '#94a3b8'),
    mid: '<rect x="70" y="148" width="60" height="40" rx="10" fill="#334155"/><path d="M80 168h10l6-10 8 20 6-10h10" fill="none" stroke="#5eead4" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>',
    face: '<rect x="76" y="100" width="48" height="16" rx="8" fill="#334155"/><path d="M84 108h32" stroke="#5eead4" stroke-width="5" stroke-linecap="round" stroke-dasharray="4 6"/>',
    top: CODE,
  }),
  octopus: plush({
    f: '#ff8fa3', d: '#e0627b', l: '#ffd0da', belly: 0, pad: '#ffd0da',
    back: stroke('M58 196q-34 14-30 40M142 196q34 14 30 40M80 206q-10 26 4 40M120 206q10 26-4 40', '#ff8fa3', 22),
    mid: E(78, 176, 7, 7, '#ffd0da') + E(122, 176, 7, 7, '#ffd0da') + E(100, 194, 7, 7, '#ffd0da'),
    face: smile,
    top: CODE,
  }),
  owl: plush({
    f: '#9b6b43', d: '#7a4f2d', l: '#f3dcb8',
    ears: '<path d="M44 52L36 6l40 30zM156 52l8-46-40 30z" fill="#7a4f2d"/>',
    eyes: E(71, 84, 22, 22, '#fff') + E(129, 84, 22, 22, '#fff'),
    face: '<path d="M90 100l10 16 10-16z" fill="#ffa51f"/>',
    mid: stroke('M78 166q6 6 12 0M100 176q6 6 12 0M84 188q6 6 12 0', '#c9a47a', 4),
    top: CODE,
  }),
  fox: plush({
    f: '#f97316', d: '#c2560c', l: '#fff',
    back: '<path d="M150 196q66-6 64-60-30 4-44 24-14 18-20 36z" fill="#f97316"/><path d="M214 136q-24 4-34 20 26 0 34-20z" fill="#fff"/>',
    ears: '<path d="M40 66Q34 20 44 4q26 8 46 28zM160 66q6-46-4-62-26 8-46 28z" fill="#f97316"/><path d="M50 50q-3-22 0-32 14 6 24 16zM150 50q3-22 0-32-14 6-24 16z" fill="#3a1a16"/>',
    top: CODE,
  }),
  // environment
  panda: plush({
    f: '#fff', d: '#d9dfe4', l: '#fff', limb: '#3d3a45', limbD: '#26232c', pad: '#8a8593',
    ears: round('#3d3a45', '#6d6877'),
    eyes: E(70, 85, 18, 20, '#3d3a45', 'transform="rotate(20 70 85)"') + E(130, 85, 18, 20, '#3d3a45', 'transform="rotate(-20 130 85)"') + E(71, 84, 12, 13, '#fff') + E(129, 84, 12, 13, '#fff'),
    top: ECO,
  }),
  koala: plush({
    f: '#a3adb8', d: '#7d8894', l: '#e6eaee',
    ears: E(36, 54, 32, 30, '#a3adb8') + E(164, 54, 32, 30, '#a3adb8') + E(38, 56, 18, 16, '#f9c9d4') + E(162, 56, 18, 16, '#f9c9d4'),
    face: E(100, 98, 15, 19, '#3d3a45') + E(95, 91, 4, 5, '#fff', 'opacity=".5"') + stroke('M90 122q10 6 20 0', '#3d3a45', 3.5),
    top: ECO,
  }),
  turtle: plush({
    f: '#3f8f46', d: '#2c6b32', l: '#8fd694', head: '#a6e3a0', headD: '#86c47f', limb: '#a6e3a0', limbD: '#86c47f', pad: '#86c47f',
    mid: '<path d="M98 150l14 8v16l-14 8-14-8v-16z" fill="#5fb466" stroke="#2c6b32" stroke-width="3"/>',
    face: smile,
    top: ECO,
  }),
  spouting_whale: plush({
    f: '#4aa3df', d: '#2f7fb8', l: '#dff3ff', limb: '#4aa3df', pad: '#dff3ff',
    back: '<path d="M150 200q50 0 58-36-22-6-30 6 4-26-18-30-6 34-10 60z" fill="#2f7fb8"/>',
    ears: stroke('M100 26V0M100 6q-10-16-26-18M100 6q10-16 26-18', '#7dd3fc', 7) + E(70, -16, 6, 7, '#bae6fd') + E(130, -16, 6, 7, '#bae6fd'),
    face: smile,
    top: ECO,
  }),
  // discipline
  penguin: plush({
    f: '#3f6fb5', d: '#2c5490', l: '#fff', pad: '#ffa51f',
    face: E(76, 88, 28, 32, '#fff') + E(124, 88, 28, 32, '#fff') + E(100, 104, 32, 22, '#fff') + beak,
    top: DISC,
  }),
  honeybee: plush({
    f: '#fcd34d', d: '#e0a91a', l: '#fff3c4', belly: 0, limb: '#3a2a1a', limbD: '#24180c', pad: '#6b5440',
    back: E(42, 132, 30, 20, '#e0f2fe', 'opacity=".9" transform="rotate(-30 42 132)"') + E(158, 132, 30, 20, '#e0f2fe', 'opacity=".9" transform="rotate(30 158 132)"'),
    mid: '<path d="M46 156q54 16 108 0v14q-54 16-108 0zM50 188q50 14 100 0v12q-50 14-100 0z" fill="#3a2a1a"/>',
    ears: stroke('M76 32Q66 6 52 0M124 32q10-26 24-32', '#3a2a1a', 6) + E(52, 0, 8, 8, '#3a2a1a') + E(148, 0, 8, 8, '#3a2a1a'),
    face: smile,
    top: DISC,
  }),
  hatching_chick: plush({
    f: '#fde047', d: '#eab308', l: '#fff7c2', belly: 0, pad: '#ffa51f',
    ears: stroke('M100 28Q94 6 104 0M100 28q8-18 20-16', '#eab308', 7),
    mid: '<path d="M40 172l15-14 15 14 15-14 15 14 15-14 15 14 15-14 15 14v40q-60 26-120 0z" fill="#fff" stroke="#e5e7eb" stroke-width="3" stroke-linejoin="round"/>',
    face: beak,
    top: DISC,
  }),
  dog_face: plush({
    f: '#e8b77d', d: '#c9924f', l: '#fff1dc',
    ears: E(36, 80, 18, 40, '#8b5a2b', 'transform="rotate(18 36 80)"') + E(164, 80, 18, 40, '#8b5a2b', 'transform="rotate(-18 164 80)"'),
    face: E(100, 104, 30, 22, '#fff1dc') + E(100, 94, 12, 9, '#3a1a16') + stroke('M100 103v5m-12 1q6 8 12 0 6 8 12 0', '#3a1a16', 3.5) + '<path d="M94 116q6 14 12 0z" fill="#ff7f8e"/>',
    top: DISC,
  }),
  // rare
  teddy_bear: plush({
    f: '#cf8f4f', d: '#a96c33', l: '#f8dfb8',
    ears: round('#cf8f4f', '#f8dfb8'),
    top: RARE + '<path d="M100 164l7 14 15 2-11 10 3 15-14-7-14 7 3-15-11-10 15-2z" fill="#fde047" stroke="#b45309" stroke-width="2"/>',
  }),
  unicorn: plush({
    f: '#fffafa', d: '#ebe3f5', l: '#fdf2ff', nose: '#f9a8d4',
    back: E(150, 70, 26, 40, '#f9a8d4', 'transform="rotate(20 150 70)"') + E(164, 104, 20, 30, '#c4b5fd', 'transform="rotate(10 164 104)"') + E(46, 48, 20, 26, '#93c5fd', 'transform="rotate(-20 46 48)"'),
    ears: '<path d="M88 34l12-62 12 62z" fill="#fde047" stroke="#eab308" stroke-width="3"/>' + stroke('M92 18l16-6M94 4l12-4', '#eab308', 3) + '<path d="M46 52l-6-34 26 22zM154 52l6-34-26 22z" fill="#fffafa"/>',
    top: RARE,
  }),
  dragon_face: plush({
    f: '#4ade80', d: '#22a55a', l: '#d9f99d',
    back: '<path d="M44 130L-6 96l20 44-14 14 46 6zM156 130l50-34-20 44 14 14-46 6z" fill="#22a55a"/>',
    ears: '<path d="M60 40l-6-40 26 30zM140 40l6-40-26 30z" fill="#fde047"/><path d="M86 26l14-22 14 22z" fill="#16a34a"/>',
    top: RARE,
  }),
  lion: plush({
    f: '#f4b942', d: '#d6951c', l: '#fff1cf',
    back: Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2
      return E(Math.round(100 + Math.cos(a) * 70), Math.round(82 + Math.sin(a) * 62), 26, 26, '#c2692a')
    }).join(''),
    ears: round('#f4b942', '#fff1cf'),
    top: RARE,
  }),
  // secret
  butterfly: plush({
    f: '#c4b5fd', d: '#a78bfa', l: '#ede9fe',
    back: E(34, 120, 42, 54, '#f472b6', 'transform="rotate(-24 34 120)"') + E(166, 120, 42, 54, '#60a5fa', 'transform="rotate(24 166 120)"') + E(34, 116, 16, 20, '#fde047') + E(166, 116, 16, 20, '#fde047'),
    ears: stroke('M80 32Q70 4 58-6M120 32q10-28 22-38', '#6d28d9', 5) + E(58, -6, 7, 7, '#6d28d9') + E(142, -6, 7, 7, '#6d28d9'),
    face: smile,
    top: SECRET,
  }),
  t_rex: plush({
    f: '#34d399', d: '#059669', l: '#d1fae5',
    back: '<path d="M150 200q60 10 74-30-34 8-70 6z" fill="#059669"/>',
    ears: '<path d="M70 30l10-24 10 22 10-24 10 22 10-24 10 26z" fill="#059669"/>',
    face: '<path d="M70 102q30 26 60 0z" fill="#fff" stroke="#3a1a16" stroke-width="3.5" stroke-linejoin="round"/>' + stroke('M80 104l4 6 4-6 4 6 4-6 4 6 4-6 4 6 4-6 4 6 4-6', '#3a1a16', 2),
    top: SECRET,
  }),
  rooster: plush({
    f: '#fff', d: '#e5e7eb', l: '#fff', pad: '#ffa51f', limb: '#fff',
    ears: '<path d="M74 32q-6-24 12-22 4-20 18-10 12-14 22 4 14 0 8 28z" fill="#ef4444"/>',
    face: beak + E(100, 120, 7, 10, '#ef4444'),
    back: '<path d="M150 170q40-40 30-80 20 30 14 60 16-20 18-46 10 40-30 76z" fill="#16a34a"/>',
    top: SECRET,
  }),
  ghost: plush({
    f: '#f8fafc', d: '#dbe4ee', l: '#f8fafc', belly: 0, pad: '#dbe4ee',
    face: E(100, 110, 8, 10, '#3a1a16'),
    mid: '<path d="M46 196q9 16 18 0 9 16 18 0 9 16 18 0 9 16 18 0 9 16 18 0 9 16 18 0" fill="none" stroke="#dbe4ee" stroke-width="6" stroke-linecap="round"/>',
    top: SECRET,
  }),
}

const cache = new Map<string, string>()
/** An image URL for a doll; undefined when there is no drawing for it. */
export function dollArt(pic: string): string | undefined {
  const art = DOLL_ART[pic]
  if (!art) return undefined
  let url = cache.get(pic)
  if (!url) {
    url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-30 -50 260 300">${art}</svg>`)
    cache.set(pic, url)
  }
  return url
}
export const hasDollArt = (pic: string) => pic in DOLL_ART
/** The doll's picture: its plush drawing, or the emoji picture for anything not drawn. */
export const dollPic = (pic: string, fallback: (pic: string) => string) => dollArt(pic) ?? fallback(pic)
