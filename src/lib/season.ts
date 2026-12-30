/*
 * Green City dresses up for the days that matter to Thai students.
 * Dates are the student's own (local) calendar days.
 */
export type Effect = 'fireworks' | 'confetti' | 'petals' | 'water' | 'rain' | 'leaves'

export interface Season {
  id: string
  name: string
  pic: string
  /** shown on the Green City picture */
  say: string
  effect: Effect
  /** first and last day, as [month (1-12), day] */
  from: [number, number]
  to: [number, number]
}

/** second Saturday of January: วันเด็กแห่งชาติ */
function childrensDay(year: number): [number, number] {
  const first = new Date(year, 0, 1).getDay() // 0 = Sunday
  const firstSat = 1 + ((6 - first + 7) % 7)
  return [1, firstSat + 7]
}

/** Earlier entries win when two overlap, so short special days come first. */
export function seasonsOf(year: number): Season[] {
  const kid = childrensDay(year)
  return [
    { id: 'children', name: 'วันเด็กแห่งชาติ', pic: 'party_popper', say: 'สุขสันต์วันเด็ก! เด็กวันนี้คือฮีโร่รักษ์โลกของวันพรุ่งนี้', effect: 'confetti', from: [1, kid[1] - 3], to: kid },
    { id: 'teachers', name: 'วันครู', pic: 'lotus', say: 'วันครู 16 มกราคม ขอบคุณคุณครูที่สอนให้เรารักโลก', effect: 'petals', from: [1, 14], to: [1, 16] },
    { id: 'songkran', name: 'สงกรานต์', pic: 'water_pistol', say: 'สุขสันต์วันสงกรานต์ เล่นน้ำอย่างประหยัด ใช้ขันแทนสายยางนะ', effect: 'water', from: [4, 10], to: [4, 16] },
    { id: 'earth', name: 'วันคุ้มครองโลก', pic: 'seedling', say: 'วันคุ้มครองโลก 22 เมษายน ปลูกต้นไม้ 1 ต้น ช่วยโลกได้จริง', effect: 'leaves', from: [4, 20], to: [4, 24] },
    { id: 'environment', name: 'วันสิ่งแวดล้อมโลก', pic: 'hibiscus', say: 'วันสิ่งแวดล้อมโลก 5 มิถุนายน วันนี้ลดขยะได้ 1 ชิ้นไหม?', effect: 'leaves', from: [6, 3], to: [6, 7] },
    { id: 'newyear', name: 'ปีใหม่', pic: 'fireworks', say: 'สวัสดีปีใหม่! ปีนี้มาช่วยกันทำให้ Green City เขียวขึ้นนะ', effect: 'fireworks', from: [12, 26], to: [1, 6] },
    { id: 'rainy', name: 'หน้าฝน', pic: 'umbrella_with_rain_drops', say: 'หน้าฝนมาแล้ว รองน้ำฝนไว้รดต้นไม้ และคว่ำภาชนะกันยุงลายนะ', effect: 'rain', from: [6, 15], to: [10, 15] },
  ]
}

const key = (m: number, d: number) => m * 100 + d

export function seasonOn(date: Date): Season | null {
  const today = key(date.getMonth() + 1, date.getDate())
  for (const s of seasonsOf(date.getFullYear())) {
    const a = key(...s.from)
    const b = key(...s.to)
    // a range across New Year (from > to) holds the days after `from` and before `to`
    if (a <= b ? today >= a && today <= b : today >= a || today <= b) return s
  }
  return null
}

/** The season now. In development `?season=<id>` shows one on any day. */
export function currentSeason(now = new Date()): Season | null {
  if (import.meta.env.DEV && typeof location !== 'undefined') {
    const want = new URLSearchParams(location.search).get('season')
    if (want) return seasonsOf(now.getFullYear()).find((s) => s.id === want) ?? null
  }
  return seasonOn(now)
}
