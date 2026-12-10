// maths.ts: the pure maths behind Sim 1. No DOM here, so it is easy to test.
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

// Writes a number for people: at most 2 decimals, real minus sign.
function show(n: number): string {
  return String(Math.round(n * 100) / 100).replace('-', '−')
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
