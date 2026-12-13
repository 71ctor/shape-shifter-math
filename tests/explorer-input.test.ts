// Tests for the Explorer expression box logic (src/explorer/input.ts).
import { describe, it, expect } from 'vitest'
import { decideInput, EXAMPLES } from '../src/explorer/input.ts'

describe('decideInput', () => {
  it('accepts valid text, clears the error and emits the function', () => {
    const d = decideInput('3x^2', null)
    expect(d.error).toBe('')
    expect(d.emit).not.toBeNull()
    expect(d.emit!.fn(2)).toBe(12)
    expect(d.current).toBe(d.emit)
    expect(d.emit!.text).toBe('3x^2')
  })
  it('shows the engine message for a wrong variable and keeps the last function', () => {
    const good = decideInput('x^2', null).current
    const d = decideInput('x + y', good)
    expect(d.error).toContain('y')
    expect(d.emit).toBeNull()
    expect(d.current).toBe(good)
  })
  it('keeps the last valid function for half typed text', () => {
    const good = decideInput('sin(x)', null).current
    for (const t of ['sin(', '3+', '']) {
      const d = decideInput(t, good)
      expect(d.error.length).toBeGreaterThan(0)
      expect(d.emit).toBeNull()
      expect(d.current).toBe(good)
    }
  })
  it('every example chip is valid', () => {
    for (const e of EXAMPLES) expect(decideInput(e, null).error).toBe('')
  })
  it('trims the emitted text', () => {
    expect(decideInput('  x^2  ', null).emit!.text).toBe('x^2')
  })
})
