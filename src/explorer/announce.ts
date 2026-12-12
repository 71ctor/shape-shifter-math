// announce.ts: text for screen readers and a throttle, so a polite live region is not flooded while the
// learner drags a point. The decisions are pure functions; createAnnouncer only adds a timer.
import type { ViewModel } from './readout.ts'

export const ANNOUNCE_GAP_MS = 250 // about four announcements a second at most

// Say it now, or wait? `lastAt` is when the last announcement went out (null if none).
export function throttleDecision(lastAt: number | null, now: number, gap = ANNOUNCE_GAP_MS): { now: boolean; waitMs: number } {
  if (lastAt === null || now - lastAt >= gap) return { now: true, waitMs: 0 }
  return { now: false, waitMs: gap - (now - lastAt) }
}

// A live region that keeps the latest text and speaks it at most once per gap. Text sent while it waits
// replaces the waiting text, so only the newest is spoken.
export function createAnnouncer(el: HTMLElement, gap = ANNOUNCE_GAP_MS, clock: () => number = Date.now) {
  let lastAt: number | null = null
  let pending = ''
  let timer: ReturnType<typeof setTimeout> | undefined
  const speak = (text: string) => {
    el.textContent = text
    lastAt = clock()
  }
  return {
    say(text: string): void {
      if (text === el.textContent && !timer) return
      const d = throttleDecision(lastAt, clock(), gap)
      if (d.now) {
        clearTimeout(timer)
        timer = undefined
        speak(text)
        return
      }
      pending = text
      if (timer === undefined) {
        timer = setTimeout(() => {
          timer = undefined
          speak(pending)
        }, d.waitMs)
      }
    },
  }
}

// One sentence for the Explorer: where the point is, what the slope is, and what it means.
export function describeExplorer(m: ViewModel): string {
  const r = m.readout
  const head = `x = ${r.x}, f(x) = ${r.fx}.`
  if (!m.explanation) return `${head} No slope here. ${r.note}`.trim()
  return `${head} Slope ${r.slope}. ${m.explanation.title}.`
}

// The Learn view announces the step number and title when the step changes.
export function describeStep(index: number, total: number, heading: string): string {
  return `Step ${index + 1} of ${total}: ${heading}`
}

// A whole number ratio p/q, when v is one with q up to maxDen (for example 0.333333 gives 1/3), else null.
export function toFraction(v: number, maxDen = 100): string | null {
  if (!Number.isFinite(v)) return null
  for (let q = 2; q <= maxDen; q++) {
    const p = Math.round(v * q)
    if (p !== 0 && Math.abs(v - p / q) < 1e-6 && Math.abs(v - Math.round(v)) > 1e-6) {
      const g = ((a: number, b: number): number => { while (b) [a, b] = [b, a % b]; return Math.abs(a) })(p, q)
      return `${p / g}/${q / g}`.replace('-', '−')
    }
  }
  return null
}
