import { MISSIONS } from '../data/missions'
import { nicknames, type RosterRow } from './classBoard'

/*
 * "ความเคลื่อนไหวของเพื่อน": good news from classmates in the last days, so the
 * map page feels alive. Only good things are shown: nobody is listed for what
 * they have not done yet.
 */
export interface FeedItem {
  id: string
  at: number
  who: string
  avatar: string
  pic: string
  text: string
  /** where tapping it goes */
  to?: string
}

export interface FeedProject {
  id: string
  student_id: string
  project_type: string
  title: string
  created_at?: string
}

const DAYS = 7
const MAX = 8

export function friendFeed(rows: RosterRow[], projects: FeedProject[], me: string, className: string, now = Date.now()): FeedItem[] {
  const mates = rows.filter((r) => r.class_name === className && r.id !== me)
  const nick = nicknames(rows)
  const since = now - DAYS * 864e5
  const out: FeedItem[] = []
  for (const r of mates) {
    const who = nick.get(r.id) ?? ''
    // only the newest mission each friend passed, so one busy friend does not fill the list
    const passed = MISSIONS.map((m) => ({ m, s: r.missions?.[m.id] }))
      .filter(({ s }) => s?.status === 'completed' && s.lastAttemptAt)
      .map(({ m, s }) => ({ m, at: Date.parse(s!.lastAttemptAt!) }))
      .filter((x) => x.at > since && x.at <= now)
      .sort((a, b) => b.at - a.at)[0]
    if (passed) {
      const last = passed.m.id === MISSIONS[MISSIONS.length - 1].id
      out.push({ id: `m:${r.id}:${passed.m.id}`, at: passed.at, who, avatar: r.avatar, pic: last ? 'trophy' : 'chequered_flag', text: last ? `จบครบทุกภารกิจแล้ว!` : `ผ่าน ${passed.m.code} ${passed.m.title}` })
    }
    const badge = (r.badges ?? []).map((b) => ({ b, at: Date.parse(b.earnedAt ?? '') })).filter((x) => x.at > since && x.at <= now && x.b.name).sort((a, b) => b.at - a.at)[0]
    if (badge) out.push({ id: `b:${r.id}:${badge.b.name}`, at: badge.at, who, avatar: r.avatar, pic: '1st_place_medal', text: `ได้เหรียญ “${badge.b.name}”` })
  }
  const inClass = new Map(mates.map((r) => [r.id, r]))
  for (const p of projects) {
    const r = inClass.get(p.student_id)
    const at = Date.parse(p.created_at ?? '')
    if (!r || p.project_type !== 'class_game' || !(at > since && at <= now)) continue
    out.push({ id: `p:${p.id}`, at, who: nick.get(r.id) ?? '', avatar: r.avatar, pic: 'video_game', text: `ส่งเกม “${p.title}” ขึ้นตู้เกมของห้อง`, to: `/studio/project/${p.id}` })
  }
  return out.sort((a, b) => b.at - a.at).slice(0, MAX)
}
