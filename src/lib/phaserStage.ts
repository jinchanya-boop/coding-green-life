import type Phaser from 'phaser'

/** A phone (not a tablet or a touch laptop): games take over its whole screen. */
export const isPhone = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches && Math.min(window.screen.width, window.screen.height) < 600

/**
 * Lets a Phaser game live inside a box that CSS has turned 90° (a phone held
 * upright, see GameStage). Phaser measures with getBoundingClientRect, whose
 * width and height swap when the box is turned, so size and touch position
 * are worked out here instead.
 */
export function fitStage(game: Phaser.Game) {
  const scale = game.scale
  const parent = () => scale.parent as HTMLElement | null
  const turned = () => !!parent()?.closest('[data-turned]')

  const bounds = scale.getParentBounds.bind(scale)
  scale.getParentBounds = () => {
    const p = parent()
    if (!p || !turned()) return bounds()
    const changed = scale.parentSize.width !== p.offsetWidth || scale.parentSize.height !== p.offsetHeight
    scale.parentSize.setSize(p.offsetWidth, p.offsetHeight)
    return changed
  }

  const input = game.input
  const transform = input.transformPointer.bind(input)
  input.transformPointer = (pointer, pageX, pageY, wasMove) => {
    if (!turned()) return transform(pointer, pageX, pageY, wasMove)
    const r = game.canvas.getBoundingClientRect()
    pointer.prevPosition.copy(pointer.position)
    // turned clockwise: down the screen = right in the game, left on the screen = down in the game
    pointer.position.set(((pageY - window.scrollY - r.top) / r.height) * scale.baseSize.width, ((r.right - (pageX - window.scrollX)) / r.width) * scale.baseSize.height)
  }
  refreshStage(game)
}

/** Measure the box again now; by itself Phaser only looks twice a second. */
export function refreshStage(game: Phaser.Game | null) {
  if (!game) return
  game.scale.getParentBounds()
  game.scale.refresh()
}
