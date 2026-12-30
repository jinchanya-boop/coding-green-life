import { MISSIONS } from '../data/missions'

/** One row of the class_roster RPC (public columns only). */
export interface RosterRow {
  id: string
  name: string
  class_name: string
  avatar: string
  xp: number
  missions: Record<string, { status: string; bestScore?: number; lastAttemptAt?: string }> | null
  badges?: { name?: string; icon?: string; earnedAt?: string }[] | null
  updated_at: string
}

export interface Player {
  id: string
  /** First name only — classmates and the projector never see a surname */
  nick: string
  className: string
  avatar: string
  xp: number
  passed: number
  score: number
  /** 0-based index of the mission being worked on; MISSIONS.length = all done */
  at: number
  joined: boolean
  lastSeen: number
}

export interface Ranked extends Player {
  pos: number
}

const PREFIX = /^(เด็กชาย|เด็กหญิง|ด\.\s?ช\.|ด\.\s?ญ\.|นางสาว|นาย|น\.\s?ส\.)\s*/

/** First name; with the first letter of the surname when two classmates share it. */
export function nicknames(rows: { id: string; name: string; class_name: string }[]): Map<string, string> {
  const parts = rows.map((r) => {
    const [first = '', last = ''] = (r.name ?? '').trim().replace(PREFIX, '').split(/\s+/)
    return { id: r.id, key: `${r.class_name}|${first}`, first: first || 'เพื่อน', initial: last.match(/[ก-ฮA-Za-z]/)?.[0] }
  })
  const seen = new Map<string, number>()
  for (const p of parts) seen.set(p.key, (seen.get(p.key) ?? 0) + 1)
  return new Map(parts.map((p) => [p.id, (seen.get(p.key) ?? 0) > 1 && p.initial ? `${p.first} ${p.initial}.` : p.first]))
}

export function toPlayers(rows: RosterRow[]): Player[] {
  const nick = nicknames(rows)
  return rows.map((r) => {
    const done = MISSIONS.map((m) => r.missions?.[m.id]?.status === 'completed')
    const at = done.indexOf(false)
    return {
      id: r.id,
      nick: nick.get(r.id)!,
      className: r.class_name,
      avatar: r.avatar,
      xp: r.xp ?? 0,
      passed: done.filter(Boolean).length,
      score: MISSIONS.reduce((sum, m) => sum + (r.missions?.[m.id]?.bestScore ?? 0), 0),
      at: at < 0 ? MISSIONS.length : at,
      // Accounts are created by the teacher with an empty map; the app fills it on the student's first save.
      joined: Object.keys(r.missions ?? {}).length > 0 || (r.xp ?? 0) > 0,
      lastSeen: Date.parse(r.updated_at) || 0,
    }
  })
}

const compare = (a: Player, b: Player) => b.passed - a.passed || b.score - a.score || b.xp - a.xp

/**
 * Most missions passed, then highest total of best scores, then XP.
 * Equal results share a place. Students who have not passed or scored anything are not ranked.
 */
export function rank(players: Player[]): Ranked[] {
  const list = players.filter((p) => p.passed > 0 || p.score > 0).sort((a, b) => compare(a, b) || a.nick.localeCompare(b.nick, 'th'))
  const out: Ranked[] = []
  list.forEach((p, i) => out.push({ ...p, pos: i > 0 && compare(list[i - 1], p) === 0 ? out[i - 1].pos : i + 1 }))
  return out
}

/** What "me" needs to catch the nearest person ahead (null = first place, or not ranked yet). */
export function nextGoal(ranked: Ranked[], meId: string | undefined): string | null {
  const me = ranked.find((p) => p.id === meId)
  if (!me) return null
  const ahead = ranked.filter((p) => p.pos < me.pos).at(-1)
  if (!ahead) return null
  if (ahead.passed > me.passed) return `ผ่านอีก ${ahead.passed - me.passed} ด่าน ก็ตามทันอันดับ ${ahead.pos} แล้ว`
  if (ahead.score > me.score) return `เก็บคะแนนเพิ่มอีก ${ahead.score - me.score} คะแนน ก็ตามทันอันดับ ${ahead.pos} แล้ว (เล่นด่านเดิมซ้ำได้)`
  return `เก็บ XP เพิ่มอีก ${ahead.xp - me.xp} ก็ตามทันอันดับ ${ahead.pos} แล้ว`
}

export interface BoardStats {
  total: number
  joined: number
  today: number
  passed: number
  finished: number
}

export function stats(players: Player[], now = new Date()): BoardStats {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const joined = players.filter((p) => p.joined)
  return {
    total: players.length,
    joined: joined.length,
    today: joined.filter((p) => p.lastSeen >= midnight).length,
    passed: joined.reduce((sum, p) => sum + p.passed, 0),
    finished: joined.filter((p) => p.at === MISSIONS.length).length,
  }
}

/** Joined students grouped by the mission they are on (last group = finished everything). */
export function byMission(players: Player[]): Player[][] {
  const groups: Player[][] = Array.from({ length: MISSIONS.length + 1 }, () => [])
  for (const p of players) if (p.joined) groups[p.at].push(p)
  for (const g of groups) g.sort((a, b) => b.lastSeen - a.lastSeen)
  return groups
}

export const classNames = (names: string[]) => [...new Set(names)].sort((a, b) => a.localeCompare(b, 'th', { numeric: true }))
export const classesOf = (players: Player[]) => classNames(players.map((p) => p.className))

export function timeAgo(t: number, now = Date.now()): string {
  const mins = Math.floor((now - t) / 60000)
  if (mins < 1) return 'เมื่อกี้นี้'
  if (mins < 60) return `${mins} นาทีที่แล้ว`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} ชม.ที่แล้ว`
  return `${Math.floor(hours / 24)} วันที่แล้ว`
}
