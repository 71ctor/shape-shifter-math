import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { stepPoint, distanceFor, MAX_FRAME_MS } from '../../src/explorer/animate.ts'

const all = () => true

describe('stepPoint', () => {
  it('moves forward and keeps the unrounded position so slow moves add up', () => {
    let pos = 0
    let x = 0
    for (let i = 0; i < 10; i++) ({ pos, x } = stepPoint(pos, 0.002, -10, 10, all)!)
    expect(pos).toBeCloseTo(0.02, 10)
    expect(x).toBe(0.02)
  })
  it('wraps from the right edge to the left edge', () => {
    expect(stepPoint(9.9, 0.5, -10, 10, all)).toEqual({ pos: -10, x: -10 })
  })
  it('starts at the left edge when the point is off screen', () => {
    expect(stepPoint(-50, 0.1, -10, 10, all)!.x).toBe(-10)
    expect(stepPoint(50, 0.1, -10, 10, all)!.x).toBe(-10)
  })
  it('skips x where f has no value', () => {
    const notZero = (x: number) => x !== 0
    expect(stepPoint(-0.1, 0.1, -10, 10, notZero)!.x).toBeGreaterThan(0)
    const positive = (x: number) => x > 0 // like ln(x): the left half has no values
    expect(stepPoint(9.9, 0.5, -10, 10, positive)!.x).toBeGreaterThan(0)
    expect(stepPoint(9.9, 0.5, -10, 10, positive)!.x).toBeLessThan(0.1)
  })
  it('gives null when nothing is defined or the range is empty', () => {
    expect(stepPoint(0, 1, -10, 10, () => false)).toBeNull()
    expect(stepPoint(0, 1, 2, 2, all)).toBeNull()
  })
})

describe('distanceFor', () => {
  it('has three speeds and limits a long frame', () => {
    expect(distanceFor(100, 'slow', 20)).toBeCloseTo(0.1)
    expect(distanceFor(100, 'medium', 20)).toBeCloseTo(0.2)
    expect(distanceFor(100, 'fast', 20)).toBeCloseTo(0.4)
    expect(distanceFor(60000, 'fast', 20)).toBe(distanceFor(MAX_FRAME_MS, 'fast', 20))
  })
})

describe('the page', () => {
  const src = readFileSync('src/explorer/view.ts', 'utf8')
  it('has Play, Pause, Reset and a speed list, pauses on drag and hidden tab, and respects reduced motion', () => {
    for (const id of ['explorer-play', 'explorer-pause', 'explorer-play-reset', 'explorer-speed']) expect(src).toContain(`id="${id}"`)
    expect(src).toMatch(/visibilitychange/)
    expect(src).toMatch(/prefers-reduced-motion: reduce/)
    expect(src).toMatch(/pointerdown', \(event\) => \{\r?\n(\s+if \(event\.button !== 0\)[^\n]*\r?\n)?\s+pause\(\)/)
  })
})
