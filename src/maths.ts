// maths.ts: the pure maths behind both simulations. No DOM here, so it is easy to test.
import type { Fn } from './graph.ts'
import type { Params } from './sliders.ts'

// The base functions f the student can choose from.
export const FUNCTIONS: Record<string, { fn: Fn; label: string }> = {
  square: { fn: (x) => x * x, label: 'x²' },
  sine: { fn: Math.sin, label: 'sin x' },
  abs: { fn: Math.abs, label: '|x|' },
}

// Returns the transformed function y = a·f(b(x − c)) + d.
export function transform(f: Fn, { a, b, c, d }: Params): Fn {
  return (x) => a * f(b * (x - c)) + d
}

// Writes a number for people: at most 4 decimals (so typed values like 1.2345
// show exactly), real minus sign.
function show(n: number): string {
  return String(Math.round(n * 1e4) / 1e4 || 0).replace('-', '−')
}

// Builds readable text such as "y = 2(x − 1)² + 3" from the values.
export function equationText(fname: string, { a, b, c, d }: Params): string {
  const num = (n: number) => show(Math.abs(n)) // sign is written separately

  // Inside of f: b(x − c)
  let inner = c === 0 ? 'x' : c > 0 ? `x − ${num(c)}` : `x + ${num(c)}`
  if (b !== 1) inner = c === 0 ? `${num(b)}x` : `${num(b)}(${inner})`

  // Apply f to the inside.
  let body: string
  if (fname === 'sine') body = inner === 'x' ? 'sin x' : `sin(${inner})`
  else if (fname === 'abs') body = `|${inner}|`
  else body = inner === 'x' ? 'x²' : `(${inner})²`

  // a = 0 flattens the curve, so only d is left.
  if (a === 0) return `y = ${show(d)}`

  // Multiply by a. Hide the number when a is 1 or −1.
  const sign = a < 0 ? '−' : ''
  const space = fname === 'sine' && Math.abs(a) !== 1 ? ' ' : '' // "2 sin x"
  let y = `${sign}${Math.abs(a) === 1 ? '' : num(a)}${space}${body}`

  // Add d.
  if (d > 0) y += ` + ${num(d)}`
  else if (d < 0) y += ` − ${num(d)}`

  return `y = ${y}`
}

// Describes the graph in words, for screen readers.
export function describeGraph(fname: string, p: Params): string {
  return `${equationText(fname, p)}. ${describeShape(fname, p)}`
}

// Describes only the shape, without the equation. The quiz uses this for the
// target curve, so it gives enough to find the answer without giving it away.
export function describeShape(fname: string, p: Params): string {
  const { a, b, c, d } = p
  if (a === 0) return `Flat line at y = ${show(d)}.`

  if (fname === 'sine') {
    const low = d - Math.abs(a)
    const high = d + Math.abs(a)
    return (
      `Wave between y = ${show(low)} and y = ${show(high)}, repeating every ${show((2 * Math.PI) / b)} units. ` +
      // sin(b(x − c)) is 0 at x = c, so the wave crosses its middle line there.
      `It crosses its middle line going ${a > 0 ? 'up' : 'down'} at x = ${show(c)}.`
    )
  }

  // x² and |x| have their corner or bottom at (c, d), because b > 0.
  // One more point (at x = c + 1) shows how steep the graph is.
  const y1 = transform(FUNCTIONS[fname].fn, p)(c + 1)
  return (
    `${a > 0 ? 'Lowest' : 'Highest'} point at (${show(c)}, ${show(d)}). ` +
    `${a > 0 ? 'Opens upward' : 'Opens downward'} and passes through (${show(c + 1)}, ${show(y1)}).`
  )
}

// ---------------------------------------------------------------------------
// Simulation 2: slope of a curve (the derivative of the base function).

// The exact slope of f at x, or null where there is no single slope
// (the sharp corner of |x| at x = 0).
export function slopeAt(fname: string, x: number): number | null {
  if (fname === 'square') return 2 * x // slope of x² is 2x
  if (fname === 'sine') return Math.cos(x) // slope of sin x is cos x
  return x === 0 ? null : Math.sign(x) // |x|: −1 on the left, 1 on the right
}

// The tangent line at x0: the straight line that touches the curve there
// and has the same slope. Null at the corner of |x|.
export function tangentLine(fname: string, x0: number): Fn | null {
  const m = slopeAt(fname, x0)
  if (m === null) return null
  const y0 = FUNCTIONS[fname].fn(x0)
  return (x) => y0 + m * (x - x0)
}

// Explains in words why the slope is what it is at x.
export function slopeExplanation(fname: string, x: number): string {
  const m = slopeAt(fname, x)
  if (m === null) {
    return 'At x = 0 the graph of |x| has a sharp corner, so there is no single slope. Move x a little left or right.'
  }

  // "Flat" when the slope shows as 0 at 4 decimals, so the words match the number.
  const way = m >= 0.00005 ? 'going up, so the slope is positive' : m <= -0.00005 ? 'going down, so the slope is negative' : 'flat, so the slope is 0'
  const first = `At x = ${show(x)} the curve is ${way}.`

  if (fname === 'square') {
    return `${first} For x² the slope is 2x, so here it is 2 × ${show(x)} = ${show(m)}. The further x is from 0, the steeper the curve.`
  }
  if (fname === 'sine') {
    return `${first} For sin x the slope is cos x, which is ${show(m)} here. It is steepest where the wave crosses its middle line and 0 at the top and bottom.`
  }
  return `${first} |x| is made of two straight lines, so the slope is −1 left of 0 and 1 right of 0.`
}

// The slope as text for people, e.g. "−1.5", or "none" at a corner.
export function slopeText(fname: string, x: number): string {
  const m = slopeAt(fname, x)
  return m === null ? 'none (corner)' : show(m)
}
