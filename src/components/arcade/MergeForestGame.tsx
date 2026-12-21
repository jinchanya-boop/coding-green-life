import { useCallback, useEffect, useRef, useState } from 'react'
import { sfx } from '../../lib/sfx'
import { FullBox, FullButton, useFullScreen } from '../FullBox'

// A calm, untimed merge puzzle: swipe to slide every tile; two equal plants
// grow into the next stage. Litter (🗑️) sometimes drops in and blocks space —
// slide two litter tiles together to recycle them away (♻️ bonus).

const N = 4
const STAGES = [
  { ch: '🌱', name: 'เมล็ดพันธุ์', bg: '#1E4D3A' },
  { ch: '🌿', name: 'ต้นกล้า', bg: '#256049' },
  { ch: '🪴', name: 'ต้นอ่อน', bg: '#2E7356' },
  { ch: '🌳', name: 'ต้นไม้ใหญ่', bg: '#3B8A5F' },
  { ch: '🌲', name: 'ดงสน', bg: '#4C9E5E' },
  { ch: '🍎', name: 'สวนผลไม้', bg: '#7FA548' },
  { ch: '🦋', name: 'ป่ามีชีวิต', bg: '#B59B36' },
  { ch: '🏞️', name: 'ผืนป่าต้นน้ำ', bg: '#C98A2E' },
  { ch: '🦜', name: 'ป่าสมบูรณ์', bg: '#D06D3A' },
  { ch: '🌏', name: 'โลกสีเขียว', bg: '#C2415A' },
]
const LITTER = -1

// shown the first time each stage is reached
const FACTS: Record<number, string> = {
  1: 'ต้นกล้าต้องการน้ำ แสงแดด และเวลา — เหมือนการเรียนรู้ที่ต้องฝึกสม่ำเสมอ',
  2: 'รากต้นไม้ช่วยยึดดิน ลดการพังทลายของหน้าดินเมื่อฝนตกหนัก',
  3: 'ต้นไม้ดูดซับคาร์บอนไดออกไซด์และปล่อยออกซิเจน ช่วยให้อากาศสะอาดขึ้น',
  4: 'ร่มเงาต้นไม้ช่วยลดอุณหภูมิรอบบ้านและโรงเรียน ประหยัดพลังงานจากแอร์และพัดลม',
  5: 'ใบไม้และเศษอาหารนำไปทำปุ๋ยหมักได้ ลดขยะอินทรีย์ที่ต้องทิ้ง',
  6: 'ป่าที่สมบูรณ์เป็นบ้านของแมลงผสมเกสร ซึ่งจำเป็นต่อการปลูกพืชอาหาร',
  7: 'ป่าต้นน้ำทำหน้าที่เหมือนฟองน้ำ เก็บน้ำฝนแล้วค่อย ๆ ปล่อยลงลำธาร',
  8: 'ความหลากหลายทางชีวภาพทำให้ระบบนิเวศแข็งแรงและฟื้นตัวได้เร็ว',
  9: 'เธอปลูกโลกสีเขียวได้สำเร็จ! ทุกการกระทำเล็ก ๆ รวมกันเปลี่ยนโลกได้จริง',
}

interface Tile {
  id: number
  level: number // -1 = litter
  r: number
  c: number
  pop?: boolean
  isNew?: boolean
}

let nextId = 1
const emptyCells = (tiles: Tile[]) => {
  const out: [number, number][] = []
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!tiles.some((t) => t.r === r && t.c === c)) out.push([r, c])
  return out
}

function addRandom(tiles: Tile[], score: number): Tile[] {
  const cells = emptyCells(tiles)
  if (cells.length === 0) return tiles
  const [r, c] = cells[Math.floor(Math.random() * cells.length)]
  const litterChance = score > 150 ? 0.1 : 0
  const level = Math.random() < litterChance ? LITTER : Math.random() < 0.88 ? 0 : 1
  return [...tiles, { id: nextId++, level, r, c, isNew: true }]
}

type Dir = 'up' | 'down' | 'left' | 'right'

function move(tiles: Tile[], dir: Dir) {
  const clean = tiles.map((t) => ({ ...t, pop: false, isNew: false }))
  const result: Tile[] = []
  let gained = 0
  let recycled = 0
  let maxMerged = -1
  let moved = false

  for (let line = 0; line < N; line++) {
    const inLine = clean
      .filter((t) => (dir === 'left' || dir === 'right' ? t.r === line : t.c === line))
      .sort((a, b) => {
        const ka = dir === 'left' || dir === 'right' ? a.c : a.r
        const kb = dir === 'left' || dir === 'right' ? b.c : b.r
        return dir === 'left' || dir === 'up' ? ka - kb : kb - ka
      })
    let pos = 0
    for (let i = 0; i < inLine.length; i++) {
      const cur = inLine[i]
      const nxt = inLine[i + 1]
      const place = (t: Tile) => {
        const idx = dir === 'left' || dir === 'up' ? pos : N - 1 - pos
        const r = dir === 'left' || dir === 'right' ? line : idx
        const c = dir === 'left' || dir === 'right' ? idx : line
        if (t.r !== r || t.c !== c) moved = true
        t.r = r
        t.c = c
        pos++
        return t
      }
      if (nxt && nxt.level === cur.level) {
        moved = true
        if (cur.level === LITTER) {
          // two litter tiles = recycled, both disappear
          recycled++
          gained += 30
          i++
          continue
        }
        const lvl = Math.min(STAGES.length - 1, cur.level + 1)
        gained += 2 ** (lvl + 1)
        maxMerged = Math.max(maxMerged, lvl)
        result.push(place({ ...cur, level: lvl, pop: true }))
        i++
      } else {
        result.push(place(cur))
      }
    }
  }
  return { tiles: result, gained, recycled, maxMerged, moved }
}

function canMove(tiles: Tile[]) {
  if (emptyCells(tiles).length > 0) return true
  for (const t of tiles) {
    if (tiles.some((o) => o.level === t.level && ((o.r === t.r && Math.abs(o.c - t.c) === 1) || (o.c === t.c && Math.abs(o.r - t.r) === 1)))) return true
  }
  return false
}

export function MergeForestGame({ onEnd }: { onEnd: (score: number) => void }) {
  const [tiles, setTiles] = useState<Tile[]>(() => addRandom(addRandom([], 0), 0))
  const [score, setScore] = useState(0)
  const [best, setBest] = useState(0)
  const [fact, setFact] = useState<{ stage: number; text: string } | null>(null)
  const [over, setOver] = useState(false)
  const seen = useRef(new Set<number>([0]))
  const touch = useRef<{ x: number; y: number } | null>(null)
  const ended = useRef(false)

  // refs hold the authoritative state so a move is computed exactly once
  const tilesRef = useRef(tiles)
  const scoreRef = useRef(0)
  const overRef = useRef(false)

  const doMove = useCallback((dir: Dir) => {
    if (overRef.current) return
    const res = move(tilesRef.current, dir)
    if (!res.moved) return
    const newScore = scoreRef.current + res.gained
    scoreRef.current = newScore
    setScore(newScore)
    if (res.recycled) sfx.good()
    else if (res.maxMerged >= 0) sfx.merge(res.maxMerged)
    else sfx.pop()
    if (res.maxMerged >= 0) {
      setBest((b) => Math.max(b, res.maxMerged))
      if (!seen.current.has(res.maxMerged)) {
        seen.current.add(res.maxMerged)
        if (FACTS[res.maxMerged]) {
          setFact({ stage: res.maxMerged, text: FACTS[res.maxMerged] })
          sfx.levelUp()
        }
      }
    }
    const next = addRandom(res.tiles, newScore)
    tilesRef.current = next
    setTiles(next)
    if (!canMove(next)) {
      overRef.current = true
      setOver(true)
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' }
      const d = map[e.code]
      if (d) {
        e.preventDefault()
        doMove(d)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [doMove])

  useEffect(() => {
    if (over && !ended.current) {
      ended.current = true
      sfx.end()
      setTimeout(() => onEnd(score), 1200)
    }
  }, [over, score, onEnd])

  const fs = useFullScreen({ autoOnPhone: true })
  const finishNow = () => {
    overRef.current = true
    setOver(true)
  }

  return (
    <div className="space-y-3">
      <FullBox fs={fs} background="#0b1f19" inlineStyle={{ maxWidth: '24rem', margin: '0 auto' }}>
        <div className={fs.full ? 'forest-full' : 'space-y-3'}>
          <div className={`flex items-center justify-between gap-2 ${fs.full ? 'forest-head' : ''}`}>
            <div>
              <p className="text-[11px] text-[var(--color-ink-dim)]">คะแนน</p>
              <p className="font-display text-2xl font-bold text-[var(--color-gold)] leading-none">{score}</p>
            </div>
            <div className="text-center">
              <p className="text-[11px] text-[var(--color-ink-dim)]">ปลูกได้สูงสุด</p>
              <p className="text-sm font-medium">
                {STAGES[best].ch} {STAGES[best].name}
              </p>
            </div>
            <button onClick={finishNow} disabled={over} className="btn-ghost rounded-lg px-3 py-1.5 text-xs">
              จบเกม
            </button>
          </div>

          <div
            className="forest-board relative rounded-2xl p-2 touch-none select-none"
            style={{ background: 'rgba(8,21,18,0.6)', aspectRatio: '1 / 1', border: '1px solid var(--color-surface-3)' }}
            onPointerDown={(e) => (touch.current = { x: e.clientX, y: e.clientY })}
            onPointerUp={(e) => {
              const s = touch.current
              touch.current = null
              if (!s) return
              const dx = e.clientX - s.x
              const dy = e.clientY - s.y
              if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return
              doMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up')
            }}
            role="application"
            aria-label="เกมปลูกป่า: ปัดหรือกดลูกศรเพื่อเลื่อน"
          >
            <div className="relative w-full h-full">
              {Array.from({ length: N * N }).map((_, i) => (
                <div
                  key={i}
                  className="absolute rounded-xl"
                  style={{ width: `calc(25% - 8px)`, height: `calc(25% - 8px)`, left: `calc(${(i % N) * 25}% + 4px)`, top: `calc(${Math.floor(i / N) * 25}% + 4px)`, background: 'rgba(94,234,212,0.06)' }}
                />
              ))}
              {tiles.map((t) => {
                const st = t.level === LITTER ? { ch: '🗑️', name: 'ขยะ', bg: '#57534E' } : STAGES[t.level]
                return (
                  <div
                    key={t.id}
                    className={`absolute rounded-xl flex flex-col items-center justify-center ${t.pop ? 'tile-pop' : ''} ${t.isNew ? 'tile-new' : ''}`}
                    style={{
                      width: `calc(25% - 8px)`,
                      height: `calc(25% - 8px)`,
                      left: `calc(${t.c * 25}% + 4px)`,
                      top: `calc(${t.r * 25}% + 4px)`,
                      background: `linear-gradient(160deg, ${st.bg}, ${st.bg}cc)`,
                      boxShadow: t.level >= 5 ? `0 0 18px ${st.bg}` : '0 4px 10px rgba(0,0,0,0.3)',
                      transition: 'left 110ms ease, top 110ms ease',
                    }}
                  >
                    <span className="leading-none" style={{ fontSize: '9.5cqw' }}>{st.ch}</span>
                    <span className="mt-1 text-white/80" style={{ fontSize: 'max(9px, 2.7cqw)' }}>{st.name}</span>
                  </div>
                )
              })}
              {over && (
                <div className="absolute inset-0 rounded-xl flex items-center justify-center" style={{ background: 'rgba(8,21,18,0.7)' }}>
                  <p className="font-display text-2xl font-bold">ป่าเต็มแล้ว! 🌳</p>
                </div>
              )}
            </div>
          </div>

          {fact && (
            <div className="forest-fact glass rounded-2xl p-3 flex gap-3 items-start pop-in">
              <span className="text-3xl">{STAGES[fact.stage].ch}</span>
              <div className="flex-1">
                <p className="text-xs font-medium text-[var(--color-mint)]">ปลดล็อก “{STAGES[fact.stage].name}” · รู้หรือไม่?</p>
                <p className="text-sm">{fact.text}</p>
              </div>
              <button onClick={() => setFact(null)} className="text-xs text-[var(--color-ink-faint)]" aria-label="ปิด">
                ✕
              </button>
            </div>
          )}

          <p className="forest-tip text-center text-xs text-[var(--color-ink-dim)]">ปัดนิ้ว / กดลูกศร · ต้นไม้เหมือนกันชนกัน = โตขึ้น 1 ขั้น · 🗑️+🗑️ = รีไซเคิลหายไป (+30)</p>
        </div>
      </FullBox>
      <FullButton fs={fs} />
    </div>
  )
}
