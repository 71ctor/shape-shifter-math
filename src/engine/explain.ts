// explain.ts: short, plain explanations of the slope at the selected point. Pure, no DOM.
// The text is chosen from the computed TangentResult, so it always agrees with the maths.
import type { TangentResult } from './tangent.ts'

export type Level = 'plain' | 'slope' | 'notation'
export type Tone = 'up' | 'down' | 'flat' | 'none'

export interface Explanation {
  title: string
  lines: string[] // 1 to 3 short sentences
  tone: Tone
}

// A slope smaller than this (in size) counts as zero. It matches the engine's own
// rounding noise: exact derivatives such as 3x^2 at 0 give exactly 0, and anything
// below 1e-9 in size is floating point residue rather than a real slope.
export const ZERO_TOLERANCE = 1e-9

// Numbers shown to the learner: 3 significant digits, no exponent. "0" only when the
// value is truly within the zero tolerance.
export function formatNumber(v: number): string {
  if (Math.abs(v) < ZERO_TOLERANCE) return '0'
  const rounded = Number(v.toPrecision(3))
  const text = Math.abs(rounded) >= 1e-6 ? rounded.toFixed(6).replace(/\.?0+$/, '') : v < 0 ? '-0.000001' : '0.000001'
  return text === '-0' ? '-0.000001' : text
}

export function explainSlope(result: TangentResult, level: Level = 'slope'): Explanation {
  switch (result.kind) {
    case 'tangent': {
      const { slope, x0 } = result
      const m = formatNumber(slope)
      const x = formatNumber(x0)
      if (Math.abs(slope) < ZERO_TOLERANCE) {
        const tail = 'A flat point is not always a maximum or a minimum. For example, x^3 is flat at x = 0, but it keeps rising on both sides.'
        if (level === 'plain') return { title: 'The curve is flat here', lines: ['The curve is level at this point, so the tangent line is horizontal.', tail], tone: 'flat' }
        if (level === 'slope') return { title: 'Slope is zero', lines: [`The slope here is 0, so the tangent line is horizontal.`, tail], tone: 'flat' }
        return { title: `f'(${x}) = 0`, lines: [`f'(${x}) = 0 means the tangent at x = ${x} is horizontal.`, tail], tone: 'flat' }
      }
      if (slope > 0) {
        if (level === 'plain') return { title: 'The curve goes up here', lines: ['Moving to the right, the curve climbs.', 'The tangent line tilts upward, like a hill you walk up.'], tone: 'up' }
        if (level === 'slope') return { title: 'Positive slope', lines: [`The slope here is ${m}.`, 'The slope is positive, so the function is increasing near this point.'], tone: 'up' }
        return { title: `f'(${x}) = ${m}`, lines: [`f'(${x}) = ${m} is the slope of the tangent at x = ${x}.`, `Because f'(${x}) > 0, f is increasing near x = ${x}.`], tone: 'up' }
      }
      if (level === 'plain') return { title: 'The curve goes down here', lines: ['Moving to the right, the curve falls.', 'The tangent line tilts downward, like a hill you walk down.'], tone: 'down' }
      if (level === 'slope') return { title: 'Negative slope', lines: [`The slope here is ${m}.`, 'The slope is negative, so the function is decreasing near this point.'], tone: 'down' }
      return { title: `f'(${x}) = ${m}`, lines: [`f'(${x}) = ${m} is the slope of the tangent at x = ${x}.`, `Because f'(${x}) < 0, f is decreasing near x = ${x}.`], tone: 'down' }
    }
    case 'undefined':
      return {
        title: level === 'notation' ? "f'(x) is undefined here" : 'No slope here',
        lines: [result.reason, 'No tangent line is drawn, because it would be misleading.'],
        tone: 'none',
      }
    case 'not-differentiable':
      return {
        title: level === 'notation' ? "f is not differentiable here" : 'A corner: no single slope',
        lines: [result.reason, 'The slope jumps at this point, so no tangent line is drawn.'],
        tone: 'none',
      }
    case 'vertical':
      return {
        title: level === 'notation' ? "f'(x) grows without bound here" : 'The curve is vertical here',
        lines: [result.reason, 'A vertical line has no slope number, so no tangent line is drawn.'],
        tone: 'none',
      }
  }
}
