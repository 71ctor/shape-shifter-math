// The Explorer's main user journey (brief 4.2), tested without a DOM.
// The page wires its input box, point handle and sliders to the same pure parts used here:
// decideInput (typing), nextX (keys), buildExpression (sliders), the state store and viewModel
// (all the text on screen). A real DOM test would need jsdom or Playwright, which are not installed.
import { describe, it, expect } from 'vitest'
import { createExplorerState } from '../src/explorer/state.ts'
import { decideInput, type ParsedFunction } from '../src/explorer/input.ts'
import { nextX } from '../src/explorer/pointer.ts'
import { getTemplate, buildExpression, defaultParams } from '../src/explorer/templates.ts'
import { viewModel, drawSpec } from '../src/explorer/readout.ts'
import { DEFAULT_VIEW } from '../src/graph.ts'

// A learner at the keyboard: what they typed, the error line, and the app state.
function session() {
  const store = createExplorerState('x^2')
  let last: ParsedFunction | null = null
  let error = ''
  return {
    store,
    get error() { return error },
    type(text: string) {
      const d = decideInput(text, last)
      last = d.current
      error = d.error
      if (d.emit) store.setExpression(d.emit.text)
    },
    key(key: string, shift = false) {
      const x = nextX(store.getState().selectedX, key, shift, DEFAULT_VIEW)
      if (x !== null) store.setSelectedX(x)
    },
    point(x: number) { store.setSelectedX(x) },
    slider(templateId: string, params: Record<string, number>) {
      const t = getTemplate(templateId)!
      this.type(buildExpression(t, { ...defaultParams(t), ...params }))
    },
    show: (level: 'plain' | 'slope' | 'notation' = 'slope') => viewModel(store.getState(), level),
  }
}

describe('type a function and see its derivative', () => {
  it('x^2 shows f\'(x) = 2x', () => {
    const s = session()
    s.type('x^2')
    expect(s.show().derivativeTitle).toBe('f′(x) = 2x')
    expect(s.show().derivativePlain).toBe("f'(x) = 2x")
    expect(s.show().functionTitle).toBe('f(x) = x²')
  })
  it('3x^2 - 2x + 1 shows f\'(x) = 6x − 2', () => {
    const s = session()
    s.type('3x^2 - 2x + 1')
    expect(s.show().derivativeTitle).toBe('f′(x) = 6x − 2')
  })
})

describe('move the point by keyboard', () => {
  it('the right arrow changes x, slope and the explanation together', () => {
    const s = session()
    s.type('x^2')
    s.point(-0.05) // just left of the minimum
    const before = s.show('slope')
    expect(before.readout.slope).toBe('-0.1')
    expect(before.explanation!.title).toBe('Negative slope')
    s.key('ArrowRight') // x = 0.05 would need two steps; one step moves 0.1
    const after = s.show('slope')
    expect(after.readout.x).not.toBe(before.readout.x)
    expect(after.readout.slope).toBe('0.1')
    expect(after.explanation!.title).toBe('Positive slope')
    expect(after.readout.tangent).not.toBe(before.readout.tangent)
  })
  it('tangent, slope and marker move together on every step', () => {
    const s = session()
    s.type('x^2')
    s.point(0)
    for (let i = 0; i < 20; i++) {
      s.key('ArrowRight')
      const st = s.store.getState()
      const spec = drawSpec(st)
      expect(spec.top.point!.x).toBe(st.selectedX)
      expect(spec.bottom.marker).toEqual({ x: st.selectedX, y: 2 * st.selectedX })
      expect(spec.top.tangent!(st.selectedX)).toBeCloseTo(st.selectedX ** 2, 9)
    }
  })
  it('Shift and arrow takes a big step and Home resets', () => {
    const s = session()
    s.point(0)
    s.key('ArrowRight', true)
    expect(s.store.getState().selectedX).toBe(1)
    s.point(5)
    s.key('Home')
    expect(s.store.getState().selectedX).toBe(1)
  })
})

describe('move a slider', () => {
  it('updates the equation text and the derivative text', () => {
    const s = session()
    s.slider('quadratic', { a: 1, b: 0, c: 0 })
    expect(s.show().functionTitle).toBe('f(x) = x²')
    s.slider('quadratic', { a: 3, b: 0, c: 0 })
    expect(s.show().functionTitle).toBe('f(x) = 3x²')
    expect(s.show().derivativeTitle).toBe('f′(x) = 6x')
    s.slider('quadratic', { a: 3, b: -2, c: 1 })
    expect(s.show().functionTitle).toBe('f(x) = 3x² − 2x + 1')
    expect(s.show().derivativeTitle).toBe('f′(x) = 6x − 2')
  })
})

describe('enter invalid text', () => {
  it('x + y shows the error and keeps the last graph', () => {
    const s = session()
    s.type('sin(x)')
    const before = s.show()
    s.type('x + y')
    expect(s.error).toContain('y')
    expect(s.show().functionTitle).toBe(before.functionTitle)
    expect(s.show().derivativeTitle).toBe('f′(x) = cos(x)')
    expect(drawSpec(s.store.getState()).top.curve).toBe(s.store.getState().fn)
  })
  it('half typed text shows an error and keeps the last graph, then recovers', () => {
    const s = session()
    s.type('x^2')
    for (const t of ['x^', 'sin(', '']) {
      s.type(t)
      expect(s.error.length).toBeGreaterThan(0)
      expect(s.show().functionTitle).toBe('f(x) = x²')
    }
    s.type('x^3')
    expect(s.error).toBe('')
    expect(s.show().functionTitle).toBe('f(x) = x³')
  })
})

describe('a corner', () => {
  it('abs(x) at 0 shows no tangent and the not differentiable message', () => {
    const s = session()
    s.type('abs(x)')
    s.point(0)
    const m = s.show('slope')
    const spec = drawSpec(s.store.getState())
    expect(spec.top.tangent).toBeNull()
    expect(spec.bottom.marker).toBeNull()
    expect(m.readout.tangent).toBe('')
    expect(m.readout.slope).toBe('undefined')
    expect(m.readout.note).toMatch(/corner/)
    expect(m.explanation!.title).toMatch(/corner/i)
    expect(m.topLabel).toContain('No tangent line is drawn')
  })
  it('moving away from the corner brings the tangent back', () => {
    const s = session()
    s.type('abs(x)')
    s.point(0)
    s.key('ArrowRight')
    const m = s.show()
    expect(m.readout.tangent).toBe('y = x')
    expect(drawSpec(s.store.getState()).top.tangent).not.toBeNull()
  })
})

describe('the explanation matches the slope at every level', () => {
  it('sin(x) over a sweep', () => {
    const s = session()
    s.type('sin(x)')
    for (let x = -6; x <= 6; x += 0.5) {
      s.point(x)
      const slope = Math.cos(x)
      for (const level of ['plain', 'slope', 'notation'] as const) {
        const e = s.show(level).explanation!
        if (Math.abs(slope) < 1e-9) expect(e.tone).toBe('flat')
        else expect(e.tone).toBe(slope > 0 ? 'up' : 'down')
      }
    }
  })
})
