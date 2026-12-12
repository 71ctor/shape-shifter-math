// Tests for saving Graph Lab (src/lab/store.ts) and its curve colours (src/lab/palette.ts).
import { describe, it, expect } from 'vitest'
import { defaultState, loadLab, saveLab, newRow, MAX_ROWS, MAX_CHARS, type LabState } from '../../src/lab/store.ts'
import { PALETTE, CANVAS_BG } from '../../src/lab/palette.ts'

const KEY = 'shape-shifter-graphlab-v1'
const fakeStore = () => {
  const data = new Map<string, string>()
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
}

describe('store', () => {
  it('starts with 3 example rows', () => {
    const s = defaultState()
    expect(s.rows.map((r) => r.text)).toEqual(['y = x^2 - 4', 'y = sin(x)', 'y = |x| - 2'])
    expect(s.rows.map((r) => r.color)).toEqual([0, 1, 2])
    expect(s.sliders).toEqual({})
    expect(new Set(s.rows.map((r) => r.id)).size).toBe(3)
  })

  it('saves and loads', () => {
    const store = fakeStore()
    const s: LabState = { rows: [{ id: 'a1', text: 'y = a x', hidden: true, color: 4 }], sliders: { a: { value: 2.5, min: -5, max: 5 } } }
    saveLab(store, s)
    expect(loadLab(store)).toEqual(s)
  })

  it('starts fresh on broken, too long or too many rows', () => {
    const row = (text: string) => ({ id: Math.random().toString(36), text, hidden: false, color: 0 })
    for (const bad of [
      '{not json',
      JSON.stringify({ rows: [row('x'.repeat(MAX_CHARS + 1))] }),
      JSON.stringify({ rows: Array.from({ length: MAX_ROWS + 1 }, () => row('x')) }),
      JSON.stringify({ rows: [{ id: 'a', text: 'x', color: 0 }] }), // missing hidden
      JSON.stringify({ rows: [{ id: 'a', text: 'x', hidden: false, color: 9 }] }), // colour outside the palette
    ]) {
      const store = fakeStore()
      store.setItem(KEY, bad)
      expect(loadLab(store)).toEqual(defaultState())
    }
  })

  it('loads a Stage 1 save (no sliders) with empty sliders', () => {
    const store = fakeStore()
    store.setItem(KEY, JSON.stringify({ rows: [{ id: 'a1', text: 'y = 2x', hidden: false, color: 0 }] }))
    expect(loadLab(store)).toEqual({ rows: [{ id: 'a1', text: 'y = 2x', hidden: false, color: 0 }], sliders: {} })
  })

  it('starts fresh on a broken slider', () => {
    const rows = [{ id: 'a1', text: 'y = a x', hidden: false, color: 0 }]
    for (const slider of [{ value: 1, min: 5, max: 5 }, { value: 9, min: -5, max: 5 }, { value: 'x', min: -5, max: 5 }]) {
      const store = fakeStore()
      store.setItem(KEY, JSON.stringify({ rows, sliders: { a: slider } }))
      expect(loadLab(store)).toEqual(defaultState())
    }
  })

  it('keeps working when storage is blocked', () => {
    const blocked = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } }
    expect(loadLab(blocked)).toEqual(defaultState())
    expect(() => saveLab(blocked, defaultState())).not.toThrow()
  })

  it('gives a new row the next colour and a new id', () => {
    const s = defaultState()
    const r = newRow(s)
    expect(r).toMatchObject({ text: '', hidden: false, color: 3 })
    expect(s.rows.some((x) => x.id === r.id)).toBe(false)
  })
})

describe('palette', () => {
  const lum = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const contrast = (a: string, b: string) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
    return (x + 0.05) / (y + 0.05)
  }

  it('has 6 colours per theme, each at least 3:1 against the canvas', () => {
    for (const theme of ['light', 'dark'] as const) {
      expect(PALETTE[theme]).toHaveLength(6)
      for (const c of PALETTE[theme]) expect(contrast(c, CANVAS_BG[theme]), `${theme} ${c}`).toBeGreaterThanOrEqual(3)
    }
  })
})
