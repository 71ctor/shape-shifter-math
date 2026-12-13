// animate.ts: the pure step that moves the selected point while "Play" is on. No DOM, no timers.

export const SPEEDS = { slow: 20, medium: 10, fast: 5 } as const // seconds to cross the view
export type Speed = keyof typeof SPEEDS
export const STEP_MS = 800 // with reduced motion: one jump every this many milliseconds
export const STEPS_PER_VIEW = 20 // jumps to cross the view
export const MAX_FRAME_MS = 100 // a slow or resumed frame never jumps further than this much time

const round = (x: number) => Math.round(x * 100) / 100

// How far the point moves in `ms` milliseconds.
export function distanceFor(ms: number, speed: Speed, width: number): number {
  return (Math.min(Math.max(ms, 0), MAX_FRAME_MS) / 1000) * (width / SPEEDS[speed])
}

export interface Move {
  pos: number // the unrounded position, kept between frames so slow moves add up
  x: number // the value to select: pos to 2 decimals
}

// The next position: forward by `distance`, back to the left edge after the right edge, and past
// any x where f has no value. Returns null when no x in the range has a value.
export function stepPoint(pos: number, distance: number, lo: number, hi: number, isDefined: (x: number) => boolean): Move | null {
  if (!(hi > lo)) return null
  const skip = Math.max(0.01, (hi - lo) / 1000)
  let next = pos + distance
  for (let tries = 0; tries <= 1002; tries++) {
    if (next > hi) next = lo
    else if (next < lo) next = lo
    const x = Math.min(hi, Math.max(lo, round(next)))
    if (isDefined(x)) return { pos: next, x }
    next += skip
  }
  return null
}
