import { describe, it, expect } from 'vitest'
import { snapToCurve, coordText } from '../src/graph-inspect.ts'
import { worldToScreen, type View } from '../src/graph.ts'

const view: View = { cx: 0, cy: 0, half: 10 }
const W = 400
const H = 400
const square = { id: 'f', fn: (x: number) => x * x, color: '#000' }

describe('snapToCurve', () => {
  it('snaps to the curve at the pointer x when the pointer is close', () => {
    const p = worldToScreen(view, 2, 4, W, H)
    const hit = snapToCurve([square], view, p.x, p.y + 5, W, H)
    expect(hit).not.toBeNull()
    expect(hit!.x).toBeCloseTo(2, 1)
    expect(hit!.y).toBeCloseTo(hit!.x * hit!.x, 9) // y comes from the function, not the pointer
  })
  it('returns null when the pointer is far from every curve', () => {
    const p = worldToScreen(view, 2, 4, W, H)
    expect(snapToCurve([square], view, p.x, p.y - 80, W, H)).toBeNull()
  })
  it('skips places where the curve has no value, and picks the nearer of two curves', () => {
    const hole = { id: 'g', fn: (x: number) => (x > 0 ? NaN : 1), color: '#f00' }
    const p = worldToScreen(view, 3, 9, W, H)
    expect(snapToCurve([hole], view, p.x, p.y, W, H)).toBeNull()
    const line = { id: 'l', fn: (x: number) => x + 6, color: '#00f' }
    const q = worldToScreen(view, 2, 4, W, H) // the line is at y = 8 here, far from the pointer
    expect(snapToCurve([line, square], view, q.x, q.y, W, H)!.id).toBe('f')
  })
})

describe('coordText', () => {
  it('shows only the digits one pixel can show, with a real minus sign', () => {
    expect(coordText(1.23456, -2.34567, 0.05)).toBe('(1.23, −2.35)')
    expect(coordText(100, 0, 1)).toBe('(100, 0)')
  })
})
