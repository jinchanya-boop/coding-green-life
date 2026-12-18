import type { RealtimeChannel } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'
import type { TrackId, VehicleId } from './rallyContent'

/*
 * Live race over Supabase Realtime (no database tables involved).
 * - presence = who is waiting in this class's lobby
 * - broadcast "start" = the first player in the lobby (host) starts a race
 * - broadcast "pos"   = each racer's truck, about 3 times a second
 * Only a first name is ever sent, never the full name or student number.
 */

export interface LobbyMember {
  id: string
  name: string
  vehicle: VehicleId
  track: TrackId
  joinedAt: number
  status: 'waiting' | 'racing'
}

export interface StartMsg {
  raceId: string
  seed: number
  track: TrackId
  /** ms from receiving the message until GO (avoids clock differences between computers) */
  startIn: number
  racers: { id: string; name: string; vehicle: VehicleId }[]
}

export interface PosMsg {
  raceId: string
  id: string
  x: number
  y: number
  r: number
  /** items delivered */
  d: number
  /** carrying an item */
  c: boolean
  /** wrong bins */
  w: number
  /** finished: race time in seconds incl. penalties */
  f?: number
}

export const liveRaceAvailable = () => Boolean(supabase)

/** "เด็กหญิงสมศรี ใจดี" -> "สมศรี" */
export function shortName(full: string): string {
  const s = full.trim().replace(/^(เด็กชาย|เด็กหญิง|ด\.ช\.|ด\.ญ\.|นางสาว|นาย|น\.ส\.)\s*/, '')
  return (s.split(/\s+/)[0] || s).slice(0, 16)
}

function hash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0).toString(36)
}

export class RaceRoom {
  private ch: RealtimeChannel | null = null
  private me: LobbyMember
  private lobbyCb: (m: LobbyMember[]) => void = () => {}
  private startCb: (s: StartMsg) => void = () => {}
  private posCb: (p: PosMsg) => void = () => {}

  private roomKey: string

  constructor(roomKey: string, me: Omit<LobbyMember, 'joinedAt' | 'status'>) {
    this.roomKey = roomKey
    this.me = { ...me, joinedAt: Date.now(), status: 'waiting' }
  }

  get myId() {
    return this.me.id
  }

  onLobby(cb: (m: LobbyMember[]) => void) {
    this.lobbyCb = cb
  }
  onStart(cb: (s: StartMsg) => void) {
    this.startCb = cb
  }
  onPos(cb: (p: PosMsg) => void) {
    this.posCb = cb
  }

  /** Resolves true when connected, false if the school network blocks it. */
  join(timeoutMs = 9000): Promise<boolean> {
    if (!supabase) return Promise.resolve(false)
    const ch = supabase.channel('cgl-rally-' + hash(this.roomKey), {
      config: { broadcast: { self: false }, presence: { key: this.me.id } },
    })
    this.ch = ch
    ch.on('presence', { event: 'sync' }, () => {
      const state = ch.presenceState<LobbyMember>()
      const members = Object.values(state)
        .map((metas) => metas[metas.length - 1])
        .filter(Boolean)
        .sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id))
      this.lobbyCb(members as LobbyMember[])
    })
    ch.on('broadcast', { event: 'start' }, (m) => this.startCb(m.payload as StartMsg))
    ch.on('broadcast', { event: 'pos' }, (m) => this.posCb(m.payload as PosMsg))
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), timeoutMs)
      ch.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          clearTimeout(timer)
          await ch.track(this.me)
          resolve(true)
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          clearTimeout(timer)
          resolve(false)
        }
      })
    })
  }

  async setStatus(status: LobbyMember['status'], patch?: Partial<LobbyMember>) {
    this.me = { ...this.me, ...patch, status, joinedAt: status === 'waiting' ? Date.now() : this.me.joinedAt }
    await this.ch?.track(this.me)
  }

  sendStart(s: StartMsg) {
    void this.ch?.send({ type: 'broadcast', event: 'start', payload: s })
  }

  sendPos(p: PosMsg) {
    void this.ch?.send({ type: 'broadcast', event: 'pos', payload: p })
  }

  async leave() {
    const ch = this.ch
    this.ch = null
    if (ch && supabase) {
      await ch.untrack().catch(() => {})
      await supabase.removeChannel(ch).catch(() => {})
    }
  }
}
