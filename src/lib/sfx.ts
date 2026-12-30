// Tiny synthesized sound effects (no audio files). Muted state is remembered.
const MUTE_KEY = 'cgl_sfx_muted'
let ctx: AudioContext | null = null
let muted = typeof localStorage !== 'undefined' && localStorage.getItem(MUTE_KEY) === '1'

/** The shared audio context (made on first use), or null when the browser has no audio. */
export function audio(): AudioContext | null {
  try {
    ctx = ctx ?? new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

export function isMuted() {
  return muted
}
export function setMuted(m: boolean) {
  muted = m
  localStorage.setItem(MUTE_KEY, m ? '1' : '0')
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.08, slideTo?: number, delay = 0) {
  if (muted) return
  try {
    ctx = ctx ?? new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    const t0 = ctx.currentTime + delay
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, t0)
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur)
    g.gain.setValueAtTime(gain, t0)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
    o.connect(g).connect(ctx.destination)
    o.start(t0)
    o.stop(t0 + dur + 0.02)
  } catch {
    /* audio not available */
  }
}

export const sfx = {
  pop: () => tone(520, 0.08, 'triangle', 0.07, 780),
  good: () => {
    tone(660, 0.09, 'triangle', 0.07)
    tone(990, 0.12, 'triangle', 0.06, undefined, 0.07)
  },
  combo: (n: number) => tone(500 + Math.min(n, 12) * 60, 0.1, 'square', 0.04),
  bad: () => tone(220, 0.25, 'sawtooth', 0.05, 110),
  flap: () => tone(380, 0.06, 'sine', 0.05, 520),
  merge: (level: number) => tone(300 + level * 70, 0.12, 'triangle', 0.07, 400 + level * 90),
  levelUp: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, 'triangle', 0.06, undefined, i * 0.09)),
  zap: () => tone(900, 0.07, 'square', 0.025, 1500),
  boom: () => {
    tone(240, 0.2, 'sawtooth', 0.05, 60)
    tone(660, 0.1, 'triangle', 0.05, 1200, 0.04)
  },
  end: () => [784, 659, 523].forEach((f, i) => tone(f, 0.18, 'triangle', 0.06, undefined, i * 0.12)),
}
