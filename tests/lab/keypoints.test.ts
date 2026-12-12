// Tests for zeros, highest and lowest points, and crossings (src/lab/keypoints.ts).
import { describe, it, expect } from 'vitest'
import { zeros, extrema, crossings, yIntercept } from '../../src/lab/keypoints.ts'

describe('zeros', () => {
  it('finds zeros, and skips poles', () => {
    expect(zeros((x) => x * x - 1, -10, 10).map((p) => p.x)).toEqual([-1, 1])
    expect(zeros((x) => 1 / x, -10, 10)).toEqual([])
    expect(zeros(Math.tan, -1, 4).map((p) => p.x)).toEqual([0, 3.1416]) // the pole at π/2 is not a zero
  })

  it('finds touching zeros', () => {
    expect(zeros((x) => (x - 1) ** 2, -10, 10).map((p) => p.x)).toEqual([1])
    expect(zeros((x) => x * x, -10, 10)).toEqual([{ x: 0, y: 0, kind: 'zero' }])
  })
})

describe('extrema', () => {
  it('finds the highest and lowest points', () => {
    expect(extrema((x) => x * x - 4, -10, 10)).toEqual([{ x: 0, y: -4, kind: 'min' }])
    expect(extrema(Math.sin, 0, 3)).toEqual([{ x: 1.5708, y: 1, kind: 'max' }])
    expect(extrema((x) => 2 * x, -10, 10)).toEqual([]) // a straight line has none
  })
})

describe('crossings', () => {
  it('finds where two curves cross', () => {
    expect(crossings((x) => x, (x) => x * x, -10, 10).map((p) => [p.x, p.y])).toEqual([[0, 0], [1, 1]])
    expect(crossings((x) => x * x - 5 * x, (x) => x * x - 6 * x, -10, 10).map((p) => [p.x, p.y])).toEqual([[0, 0]]) // Vic's screenshot
    expect(crossings((x) => x, (x) => x + 1, -10, 10)).toEqual([]) // parallel lines never cross
  })
})

describe('yIntercept', () => {
  it('finds where a curve crosses the y axis', () => {
    expect(yIntercept((x) => x ** 3 + 2, -10, 10)).toEqual([{ x: 0, y: 2, kind: 'yint' }]) // Vic's screenshot
  })

  it('skips it when it is off screen, undefined, or already a zero', () => {
    expect(yIntercept((x) => x + 1, 1, 5)).toEqual([])
    expect(yIntercept((x) => 1 / x, -10, 10)).toEqual([])
    expect(yIntercept((x) => x * x, -10, 10)).toEqual([])
  })
})
