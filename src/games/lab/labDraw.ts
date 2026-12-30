import { fluent } from '../../lib/fluent'
import { GH, GW, PLAYER_Y, ROOM, roomCentre, type GameEvent, type GameSim } from './labEngine'
import { themeOf, type SceneId } from './labContent'

export interface Skin {
  hero: string
  scene: SceneId
}
const FONT = '"Kanit", "Sarabun", sans-serif'
const cache = new Map<string, HTMLImageElement>()
function img(key: string): HTMLImageElement {
  let i = cache.get(key)
  if (!i) {
    i = new Image()
    i.src = fluent(key)
    cache.set(key, i)
  }
  return i
}
function pic(g: CanvasRenderingContext2D, key: string, x: number, y: number, size: number) {
  const i = img(key)
  if (i.complete && i.naturalWidth) g.drawImage(i, x - size / 2, y - size / 2, size, size)
}

const SKY: Record<SceneId, [string, string]> = { day: ['#38bdf8', '#c7f0ff'], sunset: ['#7c3aed', '#fb923c'], night: ['#0b1033', '#27407a'] }
const LAND: Record<SceneId, string> = { day: '#22a35a', sunset: '#4d5b2a', night: '#123a36' }

function backdrop(g: CanvasRenderingContext2D, sim: GameSim, skin: Skin) {
  const sky = g.createLinearGradient(0, 0, 0, GH)
  sky.addColorStop(0, SKY[skin.scene][0])
  sky.addColorStop(1, SKY[skin.scene][1])
  g.fillStyle = sky
  g.fillRect(0, 0, GW, GH)
  if (skin.scene === 'night') {
    g.fillStyle = '#fff'
    for (let k = 0; k < 34; k++) g.fillRect((k * 197) % GW, (k * 83) % 330, 2 + (k % 2), 2 + (k % 2))
  }
  g.fillStyle = skin.scene === 'day' ? '#fde047' : skin.scene === 'sunset' ? '#fed7aa' : '#f1f5f9'
  g.beginPath()
  g.arc(GW - 70, 100, 34, 0, 7)
  g.fill()

  if (sim.tapping) {
    g.fillStyle = skin.scene === 'day' ? '#b45309' : '#5b3413'
    g.fillRect(ROOM.x0 - 22, ROOM.y0 - 22, ROOM.w * 3 + 44, GH)
    g.fillStyle = skin.scene === 'day' ? '#92400e' : '#3f230c'
    g.fillRect(ROOM.x0 - 34, ROOM.y0 - 34, ROOM.w * 3 + 68, 16)
    return
  }
  // clouds drift slowly so the world feels alive
  g.fillStyle = skin.scene === 'night' ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.55)'
  for (let k = 0; k < 3; k++) {
    const x = ((k * 260 + sim.t * 14) % (GW + 160)) - 80
    const y = 150 + k * 62
    for (const [dx, dy, r] of [[-26, 4, 20], [0, -6, 28], [28, 4, 20]]) {
      g.beginPath()
      g.arc(x + dx, y + dy, r, 0, 7)
      g.fill()
    }
  }
  if (sim.cfg.theme === 'water') {
    for (let w = 0; w < 2; w++) {
      g.fillStyle = w ? '#0284c7' : '#38bdf8cc'
      g.beginPath()
      g.moveTo(0, GH)
      for (let x = 0; x <= GW; x += 16) g.lineTo(x, PLAYER_Y + 10 + w * 18 + Math.sin(x / 46 + sim.t * (2 - w) + w) * 7)
      g.lineTo(GW, GH)
      g.fill()
    }
  } else {
    pic(g, 'school', 110, PLAYER_Y - 62, 150)
    pic(g, 'deciduous_tree', 560, PLAYER_Y - 40, 104)
    g.fillStyle = LAND[skin.scene]
    g.fillRect(0, PLAYER_Y + 18, GW, GH)
    g.fillStyle = '#64748b'
    g.fillRect(0, PLAYER_Y + 30, GW, 14)
  }
}

function halo(g: CanvasRenderingContext2D, x: number, y: number, r: number, good: boolean) {
  g.beginPath()
  g.arc(x, y, r, 0, 7)
  g.fillStyle = good ? 'rgba(255,255,255,0.78)' : 'rgba(69,10,10,0.72)'
  g.fill()
  // shape as well as colour: good = solid ring, bad = dashed ring
  g.setLineDash(good ? [] : [9, 6])
  g.lineWidth = 5
  g.strokeStyle = good ? '#22c55e' : '#f87171'
  g.stroke()
  g.setLineDash([])
}

function label(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left') {
  g.font = `700 ${size}px ${FONT}`
  g.textAlign = align
  g.lineJoin = 'round'
  g.lineWidth = 6
  g.strokeStyle = 'rgba(2,6,23,0.75)'
  g.strokeText(s, x, y)
  g.fillStyle = color
  g.fillText(s, x, y)
}

/** Draws one frame. `fx` are recent events, shown as floating text. */
export function drawGame(g: CanvasRenderingContext2D, sim: GameSim, skin: Skin, fx: GameEvent[]) {
  const own = sim.cfg.items
  const t = own ? { good: own.good.map((i) => i.pic), bad: own.bad.map((i) => i.pic) } : themeOf(sim.cfg.theme)
  backdrop(g, sim, skin)
  const powered = sim.power > 0

  if (sim.tapping) {
    for (let c = 0; c < ROOM.cols * ROOM.rows; c++) {
      const { x, y } = roomCentre(c)
      const o = sim.things.find((k) => k.cell === c)
      const w = ROOM.w - 16
      const h = ROOM.h - 16
      g.fillStyle = o ? '#fde68a' : '#172033'
      g.beginPath()
      g.roundRect(x - w / 2, y - h / 2, w, h, 12)
      g.fill()
      g.lineWidth = 5
      g.strokeStyle = '#78350f'
      g.stroke()
      if (o) {
        halo(g, x, y - 6, 45, o.good)
        pic(g, (o.good ? t.good : t.bad)[o.pic], x, y - 6, 66)
        const left = Math.max(0, 1 - (sim.t - o.born) / o.ttl)
        g.fillStyle = '#92400e55'
        g.fillRect(x - 50, y + h / 2 - 14, 100, 7)
        g.fillStyle = left > 0.35 ? '#16a34a' : '#dc2626'
        g.fillRect(x - 50, y + h / 2 - 14, 100 * left, 7)
      }
    }
    pic(g, skin.hero, 46, GH - 46, 74)
  } else {
    for (const o of sim.things) {
      halo(g, o.x, o.y, 33, o.good)
      pic(g, (o.good ? t.good : t.bad)[o.pic], o.x, o.y, 48)
    }
    if (powered) {
      g.beginPath()
      g.arc(sim.px, PLAYER_Y, 56 + Math.sin(sim.t * 10) * 4, 0, 7)
      g.fillStyle = 'rgba(74,222,128,0.35)'
      g.fill()
      g.lineWidth = 4
      g.strokeStyle = '#86efac'
      g.stroke()
    }
    pic(g, skin.hero, sim.px, PLAYER_Y + Math.sin(sim.t * 9) * 3, 84)
    // shots: glowing green seeds of light
    for (const s of sim.shots) {
      g.beginPath()
      g.ellipse(s.x, s.y + 14, 5, 16, 0, 0, 7)
      g.fillStyle = 'rgba(134,239,172,0.45)'
      g.fill()
      g.beginPath()
      g.ellipse(s.x, s.y, 7, 11, 0, 0, 7)
      g.fillStyle = '#bbf7d0'
      g.fill()
      g.lineWidth = 3
      g.strokeStyle = '#22c55e'
      g.stroke()
    }
  }
  // a burst where a shot destroyed something
  for (const e of fx) {
    const age = sim.t - e.t
    if (e.kind !== 'blast' || age < 0 || age > 0.4) continue
    const k = age / 0.4
    g.globalAlpha = 1 - k
    g.lineWidth = 6
    g.strokeStyle = '#fde047'
    g.beginPath()
    g.arc(e.x, e.y, 16 + k * 46, 0, 7)
    g.stroke()
    g.fillStyle = '#fb923c'
    for (let n = 0; n < 8; n++) {
      const a = (n * Math.PI) / 4
      g.beginPath()
      g.arc(e.x + Math.cos(a) * (12 + k * 52), e.y + Math.sin(a) * (12 + k * 52), 6 * (1 - k) + 1, 0, 7)
      g.fill()
    }
    g.globalAlpha = 1
  }

  for (const e of fx) {
    const age = sim.t - e.t
    if (age < 0 || age > 1.1 || e.kind === 'over') continue
    const text = e.kind === 'power' ? '⚡ พลังเขียว!' : e.kind === 'level' ? (e.did ?? '') : (e.did ?? 'ไม่มีอะไรเกิดขึ้น…')
    const dy = e.kind === 'power' ? 34 : e.kind === 'level' ? 64 : 0
    g.globalAlpha = Math.min(1, (1.1 - age) * 2.5)
    label(g, text, Math.min(GW - 120, Math.max(120, e.x)), Math.min(e.y, GH - 120) - 46 - dy - age * 34, 24, !e.did ? '#cbd5e1' : e.kind === 'bad' ? '#fca5a5' : e.kind === 'good' ? '#bbf7d0' : '#fde047', 'center')
    g.globalAlpha = 1
  }

  g.fillStyle = 'rgba(2,6,23,0.72)'
  g.fillRect(0, 0, GW, 50)
  label(g, `⭐ ${sim.score}`, 14, 35, 26, '#fde047')
  label(g, sim.life > 5 ? `❤️×${sim.life}` : '❤️'.repeat(Math.max(0, sim.life)), 150, 35, 24, '#fff')
  label(g, `เร็ว ${sim.speed}`, 405, 35, 24, '#a5f3fc', 'center')
  label(g, powered ? '⚡พลัง' : `combo ${sim.combo}`, 505, 35, 22, powered ? '#86efac' : '#fff', 'center')
  label(g, `⏱${Math.ceil(sim.left)}`, GW - 12, 35, 24, sim.left < 8 ? '#fca5a5' : '#fff', 'right')
}
