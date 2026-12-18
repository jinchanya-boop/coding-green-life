import { useEffect, useMemo, useRef, useState } from 'react'
import type Phaser from 'phaser'
import type { CollectorResult } from './GreenCollectorGame'
import type { LocalResult, NetState, RacerInfo, RallyScene, Standing } from '../games/rally/RallyScene'
import {
  BOTS,
  H,
  RACER_COLORS,
  TRACKS,
  VEHICLES,
  W,
  WRONG_PENALTY,
  drawVehicle,
  trackById,
  type TrackId,
  type VehicleId,
} from '../games/rally/rallyContent'
import { RaceRoom, liveRaceAvailable, shortName, type LobbyMember, type StartMsg } from '../games/rally/raceNet'
import { fetchClassLeaderboard, type LeaderRow } from '../lib/supabase'

const PICS = import.meta.glob('../assets/games/fluent/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const pic = (key: string) => PICS[`../assets/games/fluent/${key}.png`]

const PREF_KEY = 'cgl_rally_pref'
const MAX_HUMANS = 4
const AUTO_START_MS = 15000
const SEND_EVERY_MS = 330

type Phase = 'setup' | 'lobby' | 'race' | 'result'

interface RaceConfig {
  raceId: string
  seed: number
  track: TrackId
  startAt: number
  racers: RacerInfo[]
  live: boolean
}

function loadPref(): { vehicle: VehicleId; track: TrackId } {
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) ?? '{}')
    return { vehicle: VEHICLES.some((v) => v.id === p.vehicle) ? p.vehicle : 'ev', track: TRACKS.some((t) => t.id === p.track) ? p.track : 'school' }
  } catch {
    return { vehicle: 'ev', track: 'school' }
  }
}

const randomSeed = () => Math.floor(Math.random() * 2 ** 31)

function VehiclePreview({ type, color, size = 96 }: { type: VehicleId; color: string; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (ctx) drawVehicle(ctx, type, color)
  }, [type, color])
  return <canvas ref={ref} width={96} height={64} style={{ width: size, height: (size * 64) / 96 }} />
}

/** Fill the empty seats with bots so every race has 4 trucks. */
function withBots(humans: { id: string; name: string; vehicle: VehicleId }[], myId: string): RacerInfo[] {
  const racers: RacerInfo[] = humans.map((h, slot) => ({ ...h, kind: h.id === myId ? 'me' : 'human', slot }))
  for (let slot = racers.length, b = 0; slot < 4; slot++, b++) {
    const bot = BOTS[b % BOTS.length]
    racers.push({ id: `bot-${b}`, name: bot.name, vehicle: bot.vehicle, kind: 'bot', slot, bot })
  }
  return racers
}

/**
 * Mission 1 game: Green Truck Rally. Pick a vehicle and a track, then race
 * friends who are online right now (or bots). Sort 8 pieces of waste into the
 * right bins; every wrong bin costs +5 seconds, so accuracy beats speed.
 * The mission score still comes only from how many were sorted correctly.
 */
export interface RallyPlayer {
  id: string
  name: string
  className: string
  term?: string
}

export function TruckRallyGame({ player, onComplete }: { player: RallyPlayer; onComplete: (result: CollectorResult) => void }) {
  const myId = player.id
  const myName = shortName(player.name)
  const roomKey = `m1|${player.term ?? ''}|${player.className}`

  const [phase, setPhase] = useState<Phase>('setup')
  const [pref, setPref] = useState(loadPref)
  const [race, setRace] = useState<RaceConfig | null>(null)
  const [members, setMembers] = useState<LobbyMember[]>([])
  const [lobbyMsg, setLobbyMsg] = useState<string | null>(null)
  const [autoAt, setAutoAt] = useState<number | null>(null)
  const [, setTick] = useState(0)
  const [standings, setStandings] = useState<Standing[]>([])
  const [result, setResult] = useState<LocalResult | null>(null)
  const [board, setBoard] = useState<LeaderRow[] | null | 'loading'>('loading')

  const roomRef = useRef<RaceRoom | null>(null)
  const raceRef = useRef<RaceConfig | null>(null)
  const sceneRef = useRef<RallyScene | null>(null)
  const gameRef = useRef<Phaser.Game | null>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const fsRef = useRef<HTMLDivElement>(null)
  const [isFs, setIsFs] = useState(false)
  const canFs = typeof document !== 'undefined' && document.fullscreenEnabled
  const lastSendRef = useRef({ at: 0, key: '' })

  useEffect(() => {
    localStorage.setItem(PREF_KEY, JSON.stringify(pref))
  }, [pref])

  // leave the live room when the game closes
  useEffect(
    () => () => {
      void roomRef.current?.leave()
      gameRef.current?.destroy(true)
    },
    [],
  )

  // ------------------------------------------------------------ start race
  const beginRace = (cfg: RaceConfig) => {
    raceRef.current = cfg
    setRace(cfg)
    setResult(null)
    setStandings([])
    setPhase('race')
    if (cfg.live) void roomRef.current?.setStatus('racing')
  }

  const startBots = () => {
    void roomRef.current?.leave()
    roomRef.current = null
    beginRace({
      raceId: 'solo-' + randomSeed(),
      seed: randomSeed(),
      track: pref.track,
      startAt: Date.now() + 3600,
      racers: withBots([{ id: myId, name: myName, vehicle: pref.vehicle }], myId),
      live: false,
    })
  }

  const onStartMsg = (msg: StartMsg) => {
    if (!msg.racers.some((r) => r.id === myId)) return // race is full; stay for the next one
    beginRace({
      raceId: msg.raceId,
      seed: msg.seed,
      track: msg.track,
      startAt: Date.now() + msg.startIn,
      racers: withBots(msg.racers, myId),
      live: true,
    })
  }

  // ---------------------------------------------------------------- lobby
  const openLobby = async () => {
    setPhase('lobby')
    setMembers([])
    setAutoAt(null)
    setLobbyMsg('กำลังเชื่อมต่อห้องแข่ง…')
    let room = roomRef.current
    if (!room) {
      room = new RaceRoom(roomKey, { id: myId, name: myName, vehicle: pref.vehicle, track: pref.track })
      room.onLobby(setMembers)
      room.onStart(onStartMsg)
      room.onPos((p) => {
        if (p.raceId === raceRef.current?.raceId && p.id !== myId) sceneRef.current?.setRemote(p.id, p)
      })
      roomRef.current = room
      const ok = await room.join()
      if (!ok) {
        roomRef.current = null
        void room.leave()
        setLobbyMsg('เชื่อมต่อห้องแข่งสดไม่ได้ (อินเทอร์เน็ตอาจช้า) — ลองแข่งกับบอทก่อนได้นะ')
        return
      }
    } else {
      await room.setStatus('waiting', { vehicle: pref.vehicle, track: pref.track })
    }
    setLobbyMsg(null)
  }

  const waiting = useMemo(() => members.filter((m) => m.status === 'waiting'), [members])
  const iAmHost = waiting[0]?.id === myId

  const hostStart = () => {
    const room = roomRef.current
    if (!room || !iAmHost || waiting.length < 2) return
    const msg: StartMsg = {
      raceId: `${myId.slice(0, 8)}-${randomSeed()}`,
      seed: randomSeed(),
      track: pref.track,
      startIn: 4000,
      racers: waiting.slice(0, MAX_HUMANS).map((m) => ({ id: m.id, name: m.name, vehicle: m.vehicle })),
    }
    room.sendStart(msg)
    onStartMsg(msg)
  }

  // the host's lobby starts by itself 15 s after a second player arrives
  useEffect(() => {
    if (phase !== 'lobby') return
    if (waiting.length < 2) {
      setAutoAt(null)
      return
    }
    setAutoAt((a) => a ?? Date.now() + AUTO_START_MS)
  }, [phase, waiting.length])

  useEffect(() => {
    if (phase !== 'lobby') return
    const id = setInterval(() => {
      setTick((t) => t + 1)
      if (autoAt && Date.now() >= autoAt && iAmHost) hostStart()
    }, 500)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, autoAt, iAmHost, waiting])

  // ----------------------------------------------------------- phaser game
  useEffect(() => {
    if (!race || phase !== 'race') return
    let cancelled = false
    ;(async () => {
      await Promise.all([document.fonts.load('20px Kanit'), document.fonts.load('bold 20px Kanit')]).catch(() => {})
      const [{ default: PhaserLib }, { RallyScene: Scene }] = await Promise.all([import('phaser'), import('../games/rally/RallyScene')])
      if (cancelled || !hostRef.current) return
      gameRef.current?.destroy(true)
      const scene = new Scene()
      sceneRef.current = scene
      if (import.meta.env.DEV) (window as unknown as { __rally?: RallyScene }).__rally = scene // for automated play-tests
      gameRef.current = new PhaserLib.Game({
        type: PhaserLib.AUTO,
        parent: hostRef.current,
        width: W,
        height: H,
        backgroundColor: '#24302d',
        scale: { mode: PhaserLib.Scale.FIT, autoCenter: PhaserLib.Scale.CENTER_BOTH },
        audio: { noAudio: true },
        scene: [],
      })
      gameRef.current.scene.add('rally', scene, true, {
        track: race.track,
        seed: race.seed,
        startAt: race.startAt,
        racers: race.racers,
        onLocal: (s: NetState) => {
          const room = roomRef.current
          if (!race.live || !room) return
          const now = Date.now()
          const key = `${s.d}|${s.c}|${s.f ?? ''}`
          if (now - lastSendRef.current.at < SEND_EVERY_MS && key === lastSendRef.current.key) return
          lastSendRef.current = { at: now, key }
          room.sendPos({ raceId: race.raceId, id: myId, ...s })
        },
        onFinish: (r: LocalResult) => {
          // the results are shown under the track, so leave full screen
          if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
          setResult(r)
          setPhase('result')
        },
      })
    })()
    return () => {
      cancelled = true
    }
    // the game keeps running behind the result screen, so it is only rebuilt for a new race
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [race?.raceId])

  // live standings under the track
  useEffect(() => {
    if (phase !== 'race' && phase !== 'result') return
    const id = setInterval(() => {
      const s = sceneRef.current
      if (s?.sys?.isActive()) setStandings(s.standings())
    }, 400)
    return () => clearInterval(id)
  }, [phase])

  useEffect(() => {
    if (phase !== 'result') return
    let alive = true
    setBoard('loading')
    fetchClassLeaderboard('m1').then((rows) => alive && setBoard(rows))
    return () => {
      alive = false
    }
  }, [phase])

  // keep Phaser's canvas sized to the box when entering / leaving full screen
  useEffect(() => {
    const onChange = () => {
      setIsFs(document.fullscreenElement === fsRef.current && !!fsRef.current)
      setTimeout(() => gameRef.current?.scale.refresh(), 60)
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    else void fsRef.current?.requestFullscreen().catch(() => {})
  }

  const stopGame = () => {
    gameRef.current?.destroy(true)
    gameRef.current = null
    sceneRef.current = null
  }

  const raceAgain = () => {
    stopGame()
    setRace(null)
    raceRef.current = null
    setPhase('setup')
  }

  const continueMission = () => {
    if (!result) return
    stopGame()
    void roomRef.current?.leave()
    roomRef.current = null
    onComplete({
      log: result.log,
      correctCount: result.correct,
      wrongCount: result.wrong,
      errorTypes: result.errorTypes,
      timeSeconds: result.raceTime,
    })
  }

  const leaveLobby = () => {
    void roomRef.current?.leave()
    roomRef.current = null
    setPhase('setup')
  }

  // ------------------------------------------------------------------ views
  if (phase === 'setup') {
    return (
      <div className="space-y-5">
        <div className="rounded-2xl p-4 flex items-center gap-3" style={{ background: 'linear-gradient(135deg, rgba(94,234,212,0.16), rgba(251,191,36,0.14))', border: '1px solid rgba(94,234,212,0.35)' }}>
          <img src={pic('chequered_flag')} alt="" className="w-12 h-12 float-y" />
          <div>
            <p className="font-display text-xl font-bold">Green Truck Rally</p>
            <p className="text-sm text-[var(--color-ink-dim)]">
              แข่งเก็บขยะ 8 ชิ้นไปทิ้งให้ถูกถัง · <b className="text-[var(--color-coral)]">ทิ้งผิดถัง +{WRONG_PENALTY} วินาที</b> ความแม่นยำสำคัญกว่าความเร็ว!
            </p>
          </div>
        </div>

        <section>
          <p className="text-sm font-semibold mb-2">1 · เลือกรถของเธอ</p>
          <div className="grid grid-cols-3 gap-3">
            {VEHICLES.map((v) => {
              const on = pref.vehicle === v.id
              return (
                <button
                  key={v.id}
                  onClick={() => setPref((p) => ({ ...p, vehicle: v.id }))}
                  className={`rounded-2xl p-3 text-center border-2 transition-transform ${on ? 'scale-[1.03]' : 'opacity-80 hover:opacity-100'}`}
                  style={{ borderColor: on ? 'var(--color-mint)' : 'var(--color-surface-3)', background: on ? 'rgba(94,234,212,0.12)' : 'var(--color-surface-2)' }}
                >
                  <div className="flex justify-center">
                    <VehiclePreview type={v.id} color={RACER_COLORS[0]} />
                  </div>
                  <p className="font-display font-semibold mt-1">{v.name}</p>
                  <p className="text-[11px] text-[var(--color-ink-dim)] leading-snug">{v.desc}</p>
                </button>
              )
            })}
          </div>
        </section>

        <section>
          <p className="text-sm font-semibold mb-2">2 · เลือกสนาม</p>
          <div className="grid grid-cols-3 gap-3">
            {TRACKS.map((t) => {
              const on = pref.track === t.id
              return (
                <button
                  key={t.id}
                  onClick={() => setPref((p) => ({ ...p, track: t.id }))}
                  className={`rounded-2xl p-3 text-center border-2 transition-transform ${on ? 'scale-[1.03]' : 'opacity-80 hover:opacity-100'}`}
                  style={{ borderColor: on ? 'var(--color-gold)' : 'var(--color-surface-3)', background: on ? 'rgba(251,191,36,0.12)' : 'var(--color-surface-2)' }}
                >
                  <img src={pic(t.icon)} alt="" className="w-14 h-14 mx-auto" />
                  <p className="font-display font-semibold mt-1">{t.name}</p>
                  <p className="text-[11px] text-[var(--color-ink-dim)] leading-snug">
                    {t.desc}
                    <br />
                    ระวัง: {t.hazardName}
                  </p>
                </button>
              )
            })}
          </div>
        </section>

        <section>
          <p className="text-sm font-semibold mb-2">3 · เลือกวิธีแข่ง</p>
          <div className="grid sm:grid-cols-2 gap-3">
            <button onClick={() => void openLobby()} disabled={!liveRaceAvailable()} className="rounded-2xl p-4 text-left btn-primary flex items-center gap-3 disabled:opacity-50">
              <img src={pic('busts_in_silhouette')} alt="" className="w-12 h-12" />
              <span>
                <span className="block font-display text-lg font-bold">แข่งสดกับเพื่อน</span>
                <span className="block text-xs opacity-80">{liveRaceAvailable() ? 'แข่งกับเพื่อนในห้องที่ออนไลน์อยู่ตอนนี้' : 'ต้องเชื่อมต่ออินเทอร์เน็ตก่อน'}</span>
              </span>
            </button>
            <button onClick={startBots} className="rounded-2xl p-4 text-left btn-gold flex items-center gap-3">
              <img src={pic('robot')} alt="" className="w-12 h-12" />
              <span>
                <span className="block font-display text-lg font-bold">แข่งกับบอท</span>
                <span className="block text-xs opacity-80">เริ่มได้ทันที ไม่ต้องรอใคร</span>
              </span>
            </button>
          </div>
        </section>
      </div>
    )
  }

  if (phase === 'lobby') {
    const left = autoAt ? Math.max(0, Math.ceil((autoAt - Date.now()) / 1000)) : null
    return (
      <div className="space-y-4">
        <div className="rounded-2xl p-5 text-center" style={{ background: 'var(--color-surface-2)', border: '1px solid var(--color-surface-3)' }}>
          <img src={pic('busts_in_silhouette')} alt="" className="w-14 h-14 mx-auto float-y" />
          <p className="font-display text-xl font-bold mt-2">ห้องแข่งสด · {player.className}</p>
          <p className="text-sm text-[var(--color-ink-dim)]">สนาม: {trackById(pref.track).name} (ถ้าเธอเป็นคนเปิดห้อง)</p>
          {lobbyMsg && <p className="text-sm mt-3 text-[var(--color-gold)]">{lobbyMsg}</p>}
        </div>

        {!lobbyMsg && (
          <div className="space-y-2">
            {waiting.map((m, i) => (
              <div key={m.id} className="flex items-center gap-3 rounded-xl px-3 py-2" style={{ background: 'var(--color-surface-2)' }}>
                <VehiclePreview type={m.vehicle} color={RACER_COLORS[i % 4]} size={54} />
                <span className="font-medium flex-1">
                  {m.name} {m.id === myId && <span className="text-xs text-[var(--color-mint)]">(เธอ)</span>}
                </span>
                {i === 0 && <span className="chip chip-gold text-[11px]">เปิดห้อง</span>}
                {i >= MAX_HUMANS && <span className="text-[11px] text-[var(--color-ink-dim)]">รอบถัดไป</span>}
              </div>
            ))}
            <p className="text-center text-sm text-[var(--color-ink-dim)] pt-1">
              {waiting.length < 2
                ? 'รอเพื่อนเข้าห้อง… ให้เพื่อนกด "แข่งสดกับเพื่อน" ในเครื่องของตัวเอง'
                : iAmHost
                  ? `เริ่มอัตโนมัติใน ${left} วินาที หรือกดเริ่มเลยก็ได้ (ที่ว่างจะมีบอทมาแข่งด้วย)`
                  : `รอคนเปิดห้องกดเริ่ม… (เริ่มเองใน ${left} วินาที)`}
            </p>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-3">
          {iAmHost && waiting.length >= 2 && (
            <button onClick={hostStart} className="btn-primary rounded-xl py-3 font-display font-semibold sm:col-span-2">
              🏁 เริ่มแข่งเลย!
            </button>
          )}
          <button onClick={startBots} className="btn-gold rounded-xl py-3 font-display font-semibold">
            🤖 แข่งกับบอทแทน
          </button>
          <button onClick={leaveLobby} className="btn-ghost rounded-xl py-3">
            ← กลับไปเลือกรถ/สนาม
          </button>
        </div>
      </div>
    )
  }

  // race + result share the track (other trucks keep driving behind the results)
  const myRank = standings.findIndex((s) => s.kind === 'me') + 1
  const medal = myRank === 1 ? '1st_place_medal' : myRank === 2 ? '2nd_place_medal' : myRank === 3 ? '3rd_place_medal' : null
  return (
    <div className="space-y-4">
      <div ref={fsRef} className="relative" style={isFs ? { background: '#0b1714', width: '100vw', height: '100vh' } : undefined}>
        <div
          ref={hostRef}
          className={isFs ? 'w-full h-full' : 'rounded-2xl overflow-hidden border border-[var(--color-surface-3)] w-full'}
          style={isFs ? undefined : { aspectRatio: '16 / 9' }}
        />
        {isFs && (
          <button
            onClick={toggleFullscreen}
            className="absolute right-2 top-2 rounded-lg w-9 h-9 text-base font-bold"
            style={{ background: 'rgba(255,255,255,0.15)', color: '#fff', border: '1px solid rgba(255,255,255,0.4)' }}
            title="ออกจากเต็มจอ (Esc)"
            aria-label="ออกจากเต็มจอ"
          >
            ✕
          </button>
        )}
      </div>
      {canFs && phase === 'race' && (
        <div className="flex justify-center">
          <button onClick={toggleFullscreen} className="btn-gold rounded-xl px-5 py-2.5 font-display font-semibold">
            ⛶ เล่นแบบเต็มจอ
          </button>
        </div>
      )}
      {phase === 'race' && (
        <p className="text-center text-xs text-[var(--color-ink-dim)]">
          ขับด้วย <b>ลูกศร</b> หรือ <b>W A S D</b> · หรือ<b>กดค้าง/แตะค้าง</b>ตรงที่อยากให้รถวิ่งไป · หลบ{trackById(race?.track ?? 'school').hazardName}ด้วยนะ!
        </p>
      )}

      {phase === 'result' && result && (
        <div className="rounded-2xl p-5 space-y-4 pop-in" style={{ background: 'linear-gradient(180deg, #17352f, #10241f)', border: '2px solid var(--color-gold)' }}>
          <div className="flex items-center gap-4">
            {medal ? <img src={pic(medal)} alt="" className="w-16 h-16 grow-in" /> : <img src={pic('chequered_flag')} alt="" className="w-14 h-14" />}
            <div>
              <p className="font-display text-2xl font-bold">{myRank ? `อันดับ ${myRank} จาก ${standings.length}` : 'เข้าเส้นชัย!'}</p>
              <p className="text-sm text-[var(--color-ink-dim)]">อันดับอาจขยับได้ถ้าเพื่อนที่ยังขับอยู่ทำเวลาดีกว่า</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl p-2" style={{ background: 'rgba(94,234,212,0.1)' }}>
              <p className="text-2xl font-bold text-[var(--color-mint)]">{result.correct}/8</p>
              <p className="text-[11px] text-[var(--color-ink-dim)]">ทิ้งถูกถัง</p>
            </div>
            <div className="rounded-xl p-2" style={{ background: 'rgba(242,118,92,0.1)' }}>
              <p className="text-2xl font-bold text-[var(--color-coral)]">+{result.wrong * WRONG_PENALTY}</p>
              <p className="text-[11px] text-[var(--color-ink-dim)]">วินาทีโทษ (ผิด {result.wrong})</p>
            </div>
            <div className="rounded-xl p-2" style={{ background: 'rgba(251,191,36,0.1)' }}>
              <p className="text-2xl font-bold text-[var(--color-gold)]">{result.finalTime.toFixed(1)}</p>
              <p className="text-[11px] text-[var(--color-ink-dim)]">วินาทีรวม</p>
            </div>
          </div>
          <p className="text-sm rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.05)' }}>
            🌱 <b>รู้ไหม?</b> {trackById(race?.track ?? 'school').tip}
          </p>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        <div className="rounded-2xl p-4" style={{ background: 'var(--color-surface-2)' }}>
          <p className="text-sm font-semibold mb-2">🏁 การแข่งรอบนี้</p>
          <ol className="space-y-1.5">
            {standings.map((s, i) => (
              <li key={s.id} className="flex items-center gap-2 text-sm">
                <span className="w-5 text-right font-bold">{i + 1}</span>
                <span className="w-3 h-3 rounded-full shrink-0" style={{ background: RACER_COLORS[s.slot] }} />
                <span className={`flex-1 truncate ${s.kind === 'me' ? 'font-bold text-[var(--color-mint)]' : ''}`}>
                  {s.kind === 'me' ? `${s.name} (เธอ)` : s.name}
                  {s.kind === 'bot' && ' 🤖'}
                </span>
                <span className="text-xs text-[var(--color-ink-dim)]">
                  {s.finished ? `${s.time?.toFixed(1)} วิ` : s.dropped ? 'หลุด' : `${s.done}/8`}
                </span>
              </li>
            ))}
          </ol>
        </div>
        {phase === 'result' && (
          <div className="rounded-2xl p-4" style={{ background: 'var(--color-surface-2)' }}>
            <p className="text-sm font-semibold mb-2 flex items-center gap-1.5">
              <img src={pic('trophy')} alt="" className="w-5 h-5" /> อันดับในห้อง {player.className}
            </p>
            {board === 'loading' ? (
              <p className="text-xs text-[var(--color-ink-dim)]">กำลังโหลด…</p>
            ) : !board ? (
              <p className="text-xs text-[var(--color-ink-dim)]">ตารางอันดับยังไม่เปิด (ครูต้องอัปเดตฐานข้อมูลก่อน)</p>
            ) : board.length === 0 ? (
              <p className="text-xs text-[var(--color-ink-dim)]">ยังไม่มีใครในห้องทำภารกิจนี้จบ — เธออาจเป็นคนแรก!</p>
            ) : (
              <ol className="space-y-1">
                {board.map((r) => (
                  <li key={r.pos} className={`flex items-center gap-2 text-sm ${r.is_me ? 'font-bold text-[var(--color-mint)]' : ''}`}>
                    <span className="w-5 text-right">{r.pos}</span>
                    <span className="flex-1 truncate">{r.nick}</span>
                    <span className="text-xs text-[var(--color-ink-dim)]">
                      ถูก {r.correct}/8 · {r.seconds} วิ
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <p className="text-[10px] text-[var(--color-ink-faint)] mt-2">นับผลที่ดีที่สุดของแต่ละคน · ถูกมากกว่าชนะก่อน แล้วจึงดูเวลา · อัปเดตหลังจบภารกิจ</p>
          </div>
        )}
      </div>

      {phase === 'result' && (
        <div className="grid sm:grid-cols-3 gap-3">
          <button onClick={continueMission} className="btn-primary rounded-xl py-3 font-display font-semibold sm:col-span-2">
            ไปวิเคราะห์ข้อมูลขยะที่เก็บมา →
          </button>
          <button onClick={raceAgain} className="btn-ghost rounded-xl py-3">
            🔁 แข่งอีกรอบ
          </button>
        </div>
      )}
    </div>
  )
}
