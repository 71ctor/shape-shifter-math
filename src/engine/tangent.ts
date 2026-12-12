// tangent.ts: the tangent line at x0, or the exact reason there is none.
// Pure maths, no DOM. The slope shown is always the symbolic f'(x0).
// One sided difference quotients are used only to decide WHY there is no tangent
// (a corner or a vertical tangent), never as the slope that is shown.

export type Fn = (x: number) => number

export interface TangentLine {
  slope: number
  intercept: number
  text: string // for example "y = 6x - 9"
}

export type TangentResult =
  | { kind: 'tangent'; x0: number; y0: number; slope: number; line: TangentLine }
  | { kind: 'undefined'; reason: string }
  | { kind: 'not-differentiable'; reason: string }
  | { kind: 'vertical'; reason: string }

// Tolerances, and why they were chosen.
// STEP_A and STEP_B: two tiny steps (scaled by max(1, |x0|)). 1e-6 is small enough to be
//   close to the point and big enough that rounding error (about 1e-16 / 1e-6) is far below
//   the tolerances. 1e-8 shows whether the quotient keeps growing as the step shrinks.
// AGREE: slopes on the two sides count as equal when they differ by less than 1% of
//   max(1, |slope|). Curvature adds about f''·h/2 to a quotient, which stays well under 1%
//   for ordinary functions at these steps.
// GROWS: a quotient is "growing without bound" when it gets at least 3 times bigger for a
//   100 times smaller step and is already above 100 (sqrt(x) at 0 gives 1e3 then 1e4).
const STEP_A = 1e-6
const STEP_B = 1e-8
const AGREE = 0.01
const GROWTH_RATIO = 3
const GROWTH_MIN = 100

interface Side {
  defined: boolean // the function has finite values just on this side
  q1: number
  q2: number
}

function sideOf(f: Fn, x0: number, y0: number, dir: 1 | -1): Side {
  const s = Math.max(1, Math.abs(x0))
  const q = (h: number) => (f(x0 + dir * h * s) - y0) / (dir * h * s)
  const q1 = q(STEP_A)
  const q2 = q(STEP_B)
  return { defined: Number.isFinite(q1) && Number.isFinite(q2), q1, q2 }
}

const grows = (s: Side) => !Number.isFinite(s.q2) || (Math.abs(s.q2) >= GROWTH_RATIO * Math.abs(s.q1) && Math.abs(s.q2) > GROWTH_MIN)
// "Infinite" quotients (f is finite there but the quotient overflows) count as growing too.
const blowsUp = (f: Fn, x0: number, y0: number, dir: 1 | -1) => {
  const s = Math.max(1, Math.abs(x0))
  const y = f(x0 + dir * STEP_B * s)
  return Number.isFinite(y) && grows({ defined: true, q1: (f(x0 + dir * STEP_A * s) - y0) / (dir * STEP_A * s), q2: (y - y0) / (dir * STEP_B * s) })
}
const stable = (s: Side) => s.defined && Math.abs(s.q2 - s.q1) <= AGREE * Math.max(1, Math.abs(s.q2))
const agree = (a: number, b: number) => Math.abs(a - b) <= AGREE * Math.max(1, Math.abs(a), Math.abs(b))

const round = (v: number) => String(Number(v.toPrecision(6)))

function lineText(slope: number, intercept: number): string {
  const m = Math.abs(slope) < 1e-12 ? 0 : Number(slope.toPrecision(6)) // rounding noise at a flat point is 0
  const b = Number(intercept.toPrecision(6))
  let t = 'y = '
  if (m === 1) t += 'x'
  else if (m === -1) t += '-x'
  else if (m !== 0) t += `${round(m)}x`
  if (m === 0) return t + round(b)
  if (b > 0) t += ` + ${round(b)}`
  else if (b < 0) t += ` - ${round(-b)}`
  return t
}

export function tangentAt(f: Fn, fPrime: Fn, x0: number): TangentResult {
  if (!Number.isFinite(x0)) return { kind: 'undefined', reason: 'Pick a point on the graph first.' }
  const y0 = f(x0)
  if (!Number.isFinite(y0)) {
    return { kind: 'undefined', reason: 'The function has no value at this point, so there is no tangent.' }
  }
  const slope = fPrime(x0)
  const left = sideOf(f, x0, y0, -1)
  const right = sideOf(f, x0, y0, 1)

  if (Number.isFinite(slope)) {
    // A finite slope with clearly different one sided slopes means a corner the formula hid.
    if (stable(left) && stable(right) && !agree(left.q2, right.q2)) {
      return corner(left.q2, right.q2)
    }
    const intercept = y0 - slope * x0
    return { kind: 'tangent', x0, y0, slope, line: { slope, intercept, text: lineText(slope, intercept) } }
  }

  // The symbolic slope is not a finite number here. Find out why.
  const leftUp = blowsUp(f, x0, y0, -1) || (left.defined && grows(left))
  const rightUp = blowsUp(f, x0, y0, 1) || (right.defined && grows(right))
  if (leftUp || rightUp) {
    const signL = Math.sign(left.q2)
    const signR = Math.sign(right.q2)
    if (leftUp && rightUp && signL !== signR) {
      return {
        kind: 'not-differentiable',
        reason: 'The curve has a sharp point here: the slope goes to minus infinity on one side and plus infinity on the other.',
      }
    }
    return {
      kind: 'vertical',
      reason: 'The curve becomes vertical here, so the slope grows without bound and there is no tangent slope.',
    }
  }
  if (stable(left) && stable(right) && !agree(left.q2, right.q2)) return corner(left.q2, right.q2)
  return {
    kind: 'undefined',
    reason: 'The slope cannot be worked out exactly at this point (the derivative is not defined here).',
  }
}

function corner(l: number, r: number): TangentResult {
  return {
    kind: 'not-differentiable',
    reason: `The curve has a corner here. The slope coming from the left is about ${round(l)} and from the right about ${round(r)}, so there is no single tangent.`,
  }
}
