const COLORS = ['#5EEAD4', '#F4B942', '#8FD694', '#F2765C', '#A7F3D0', '#7DD3FC']

/** Tiny dependency-free celebration. No-op when the user prefers reduced motion. */
export function burstConfetti(count = 40) {
  if (typeof window === 'undefined') return
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div')
    el.className = 'confetti-piece'
    el.style.left = `${Math.random() * 100}vw`
    el.style.background = COLORS[i % COLORS.length]
    const duration = 1.6 + Math.random() * 1.6
    el.style.animationDuration = `${duration}s`
    el.style.animationDelay = `${Math.random() * 0.25}s`
    el.style.transform = `rotate(${Math.random() * 360}deg)`
    document.body.appendChild(el)
    window.setTimeout(() => el.remove(), (duration + 0.4) * 1000)
  }
}
