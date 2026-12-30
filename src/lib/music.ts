// Upbeat background music, synthesized in the browser (no audio files): an original
// 8-bar loop in C major (C - G - Am - F), with lead, bass and drums. It plays only while
// a page asks for it, stops when the tab is hidden, and the player can switch it off.
import { audio, isMuted } from './sfx'

const OFF_KEY = 'cgl_music_off'
const STEPS = 16 * 8 // sixteenth notes, 8 bars

let on = typeof localStorage !== 'undefined' && localStorage.getItem(OFF_KEY) !== '1'
let wanted = false
let hype = false
let duck = false
let timer: ReturnType<typeof setInterval> | null = null
let step = 0
let nextTime = 0
let master: GainNode | null = null
let noise: AudioBuffer | null = null

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12)
const _ = null
// lead, one note per eighth: bars 1-4 bounce on the chord, bars 5-8 sing a tune
const LEAD: (number | null)[] = [
  72, 76, 79, 76, 84, 79, 76, 79,
  71, 74, 79, 74, 83, 79, 74, 79,
  72, 76, 81, 76, 84, 81, 76, 81,
  72, 77, 81, 77, 84, 81, 77, 76,
  79, _, 79, 81, 79, 76, 72, _,
  74, _, 74, 76, 79, _, 74, _,
  76, _, 76, 77, 79, 81, 84, _,
  81, 79, 77, 76, 74, _, 72, _,
]
const ROOTS = [48, 43, 45, 41] // C G A F

function voice(type: OscillatorType, freq: number, t: number, dur: number, gain: number) {
  const c = audio()
  if (!c || !master) return
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + dur + 0.02)
}

function hiss(t: number, dur: number, gain: number, cutoff: number) {
  const c = audio()
  if (!c || !master) return
  if (!noise) {
    noise = c.createBuffer(1, c.sampleRate * 0.3, c.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const s = c.createBufferSource()
  s.buffer = noise
  const f = c.createBiquadFilter()
  f.type = 'highpass'
  f.frequency.value = cutoff
  const g = c.createGain()
  g.gain.setValueAtTime(gain, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(f).connect(g).connect(master)
  s.start(t)
  s.stop(t + dur + 0.02)
}

function kick(t: number) {
  const c = audio()
  if (!c || !master) return
  const o = c.createOscillator()
  const g = c.createGain()
  o.frequency.setValueAtTime(150, t)
  o.frequency.exponentialRampToValueAtTime(45, t + 0.12)
  g.gain.setValueAtTime(0.8, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16)
  o.connect(g).connect(master)
  o.start(t)
  o.stop(t + 0.18)
}

function play(s: number, t: number, len: number) {
  const bar = Math.floor(s / 16)
  const inBar = s % 16
  // drums
  if (inBar === 0 || inBar === 8 || (hype && (inBar === 6 || inBar === 14))) kick(t)
  if (inBar === 4 || inBar === 12) {
    hiss(t, 0.13, 0.28, 1200)
    voice('triangle', 190, t, 0.06, 0.12)
  }
  if (inBar % 2 === 0 || hype) hiss(t, 0.03, inBar % 4 === 2 ? 0.1 : 0.05, 7000)
  // bass: root and octave, on eighths
  if (inBar % 2 === 0) {
    const root = ROOTS[bar % 4]
    voice('triangle', hz(root + (inBar % 4 === 2 ? 12 : 0)), t, len * 1.8, 0.2)
  }
  // lead on eighths; a soft chord pad on each bar
  if (inBar % 2 === 0) {
    const m = LEAD[bar * 8 + inBar / 2]
    if (m) voice('square', hz(m), t, len * (bar >= 4 ? 1.9 : 1.4), bar >= 4 ? 0.07 : 0.045)
  }
  if (inBar === 0) {
    const r = ROOTS[bar % 4] + 24
    const third = bar % 4 === 2 ? 3 : 4
    for (const x of [0, third, 7]) voice('sine', hz(r + x), t, len * 14, 0.03)
  }
}

function tick() {
  const c = audio()
  if (!c) return
  const len = 60 / (hype ? 156 : 140) / 4
  if (nextTime < c.currentTime) nextTime = c.currentTime + 0.05
  while (nextTime < c.currentTime + 0.12) {
    play(step, nextTime, len)
    nextTime += len
    step = (step + 1) % STEPS
  }
  if (master) master.gain.setTargetAtTime(duck ? 0.1 : 0.32, c.currentTime, 0.15)
}

function sync() {
  const should = wanted && on && !isMuted() && typeof document !== 'undefined' && document.visibilityState === 'visible'
  if (should && !timer) {
    const c = audio()
    if (!c) return
    master = c.createGain()
    master.gain.value = 0.32
    master.connect(c.destination)
    step = 0
    nextTime = c.currentTime + 0.05
    timer = setInterval(tick, 25)
  } else if (!should && timer) {
    clearInterval(timer)
    timer = null
    const m = master
    const c = audio()
    if (m && c) {
      m.gain.setTargetAtTime(0.0001, c.currentTime, 0.05)
      setTimeout(() => m.disconnect(), 400)
    }
    master = null
  }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', sync)

export const music = {
  /** the page wants music; call it from a tap or click, as browsers require */
  start() {
    wanted = true
    sync()
  },
  stop() {
    wanted = false
    sync()
  },
  isOn: () => on,
  /** the player's music switch, remembered on this device */
  setOn(v: boolean) {
    on = v
    localStorage.setItem(OFF_KEY, v ? '0' : '1')
    sync()
  },
  /** call after the sound switch changes */
  refresh: sync,
  /** faster, with more drums: the jackpot ball is in the machine */
  hype(v: boolean) {
    hype = v
  },
  /** quieter while a question is open, so the student can think */
  duck(v: boolean) {
    duck = v
  },
}
