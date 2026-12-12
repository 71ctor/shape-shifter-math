import { describe, it, expect } from 'vitest'
import { createExplorerState } from '../src/explorer/state.ts'
import { toNotation, readout, describeTop, describeBottom, drawSpec } from '../src/explorer/readout.ts'

function stateOf(text: string, x: number) {
  const store = createExplorerState(text)
  store.setSelectedX(x)
  return store.getState()
}

describe('toNotation', () => {
  it('writes powers, minus and pi for reading', () => {
    expect(toNotation('x^2')).toBe('x²')
    expect(toNotation('x^-1')).toBe('x⁻¹')
    expect(toNotation('3x^2 - 2x + 1')).toBe('3x² − 2x + 1')
    expect(toNotation('exp(-x^2)')).toBe('exp(−x²)')
    expect(toNotation('2x * exp(x)')).toBe('2x · exp(x)')
    expect(toNotation('pi x')).toBe('π x')
    expect(toNotation('x^(1/3)')).toBe('x^(1/3)')
    expect(toNotation('x^1.5')).toBe('x^1.5')
  })
})

describe('readout and drawSpec: x^2 at x = 3', () => {
  const s = stateOf('x^2', 3)
  it('reads x, f(x), slope and the tangent equation', () => {
    expect(readout(s)).toEqual({ x: '3', fx: '9', slope: '6', tangent: 'y = 6x − 9', note: '' })
  })
  it('top tangent is y = 6x - 9 and the bottom marker is at (3, 6)', () => {
    const d = drawSpec(s)
    expect(d.top.point).toEqual({ x: 3, y: 9, hollow: false })
    expect(d.top.tangent!(0)).toBe(-9)
    expect(d.top.tangent!(3)).toBe(9)
    expect(d.top.tangent!(2)).toBe(3)
    expect(d.bottom.marker).toEqual({ x: 3, y: 6 })
    expect(d.bottom.curve!(3)).toBe(6)
  })
  it('describes both graphs in words', () => {
    expect(describeTop(s)).toContain('x = 3')
    expect(describeTop(s)).toContain('f(x) = 9')
    expect(describeTop(s)).toContain('y = 6x - 9')
    expect(describeBottom(s)).toContain("f'(x) = 6")
  })
})

describe('moving the point keeps everything in step', () => {
  it('tangent, slope and marker all follow x', () => {
    for (const x of [-2, -0.5, 0, 1, 4.5]) {
      const s = stateOf('x^2', x)
      const d = drawSpec(s)
      expect(d.top.point).toEqual({ x, y: x * x, hollow: false })
      expect(d.bottom.marker).toEqual({ x, y: 2 * x })
      expect(d.top.tangent!(x)).toBeCloseTo(x * x, 12)
      expect(readout(s).slope).toBe(String(Number((2 * x).toPrecision(3))).replace('-0', '0'))
    }
  })
})

describe('abs(x) at 0: no tangent, the readout says why', () => {
  const s = stateOf('abs(x)', 0)
  it('draws no tangent and no marker', () => {
    const d = drawSpec(s)
    expect(d.top.tangent).toBeNull()
    expect(d.bottom.marker).toBeNull()
    expect(d.top.point).toEqual({ x: 0, y: 0, hollow: false })
  })
  it('says there is no slope and gives the reason', () => {
    const r = readout(s)
    expect(r.slope).toBe('undefined')
    expect(r.tangent).toBe('')
    expect(r.note).toMatch(/corner/)
    expect(describeTop(s)).toContain('No tangent line is drawn')
    expect(describeBottom(s)).toContain('no marker')
  })
})

describe('a point where f is undefined is hollow and has no tangent', () => {
  it('1/x at 0', () => {
    const d = drawSpec(stateOf('1/x', 0))
    expect(d.top.point).toEqual({ x: 0, y: 0, hollow: true })
    expect(d.top.tangent).toBeNull()
    expect(d.bottom.marker).toBeNull()
  })
})

describe('a function that cannot be differentiated', () => {
  it('still plots f and explains the missing derivative', () => {
    const s = stateOf('floor(x)', 1.5)
    const d = drawSpec(s)
    expect(d.bottom.curve).toBeNull()
    expect(d.top.tangent).toBeNull()
    expect(describeBottom(s)).toContain('floor')
  })
})
