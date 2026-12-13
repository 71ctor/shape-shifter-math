import { describe, it, expect, vi } from 'vitest'
import { createExplorerState } from '../src/explorer/state.ts'
import { parseFunction } from '../src/engine/expression.ts'
import { derivative } from '../src/engine/derivative.ts'
import { tangentAt } from '../src/engine/tangent.ts'

function counted() {
  const parse = vi.fn(parseFunction)
  const derive = vi.fn(derivative)
  const tangent = vi.fn(tangentAt)
  return { parse, derive, tangent }
}

describe('explorer state', () => {
  it('x^2 at x = 3: f = 9, f\' = 6, tangent y = 6x - 9', () => {
    const store = createExplorerState('x^2')
    store.setSelectedX(3)
    const s = store.getState()
    expect(s.y).toBe(9)
    expect(s.slope).toBe(6)
    expect(s.derivativeText).toBe('2x')
    expect(s.tangent?.kind).toBe('tangent')
    if (s.tangent?.kind === 'tangent') expect(s.tangent.line.text).toBe('y = 6x - 9')
  })

  it('moving the point does not reparse or rederive', () => {
    const deps = counted()
    const store = createExplorerState('x^2', deps)
    store.setSelectedX(3)
    const parseCalls = deps.parse.mock.calls.length
    const deriveCalls = deps.derive.mock.calls.length
    store.setSelectedX(-1)
    const s = store.getState()
    expect(s.y).toBe(1)
    expect(s.slope).toBe(-2)
    expect(deps.parse.mock.calls.length).toBe(parseCalls)
    expect(deps.derive.mock.calls.length).toBe(deriveCalls)
    expect(deps.tangent).toHaveBeenCalled()
  })

  it('a new expression recomputes parse, derivative and point values', () => {
    const deps = counted()
    const store = createExplorerState('x^2', deps)
    store.setExpression('sin(x)')
    expect(deps.parse).toHaveBeenCalledTimes(2)
    expect(deps.derive).toHaveBeenCalledTimes(2)
    store.setSelectedX(0)
    const s = store.getState()
    expect(s.expression).toBe('sin(x)')
    expect(s.derivativeText).toBe('cos(x)')
    expect(s.slope).toBe(1)
  })

  it('keeps the last valid state and stores the error for invalid text', () => {
    const store = createExplorerState('x^2')
    const before = store.getState()
    store.setExpression('x + y')
    const s = store.getState()
    expect(s.error).toContain('y')
    expect(s.expression).toBe('x^2')
    expect(s.tree).toBe(before.tree)
    expect(s.derivativeText).toBe('2x')
    store.setExpression('3x')
    expect(store.getState().error).toBe('')
  })

  it('notifies subscribers and stops after unsubscribe', () => {
    const store = createExplorerState('x^2')
    const seen: number[] = []
    const off = store.subscribe((s) => seen.push(s.selectedX))
    store.setSelectedX(2)
    off()
    store.setSelectedX(3)
    expect(seen).toEqual([2])
  })

  it('defaults: view -10 to 10, selected x = 1', () => {
    const s = createExplorerState('x^2').getState()
    expect(s.view).toEqual({ xMin: -10, xMax: 10, yMin: -10, yMax: 10 })
    expect(s.selectedX).toBe(1)
  })

  it('ignores a bad view and a non finite x', () => {
    const store = createExplorerState('x^2')
    store.setView({ xMin: 5, xMax: 1, yMin: 0, yMax: 1 })
    expect(store.getState().view.xMin).toBe(-10)
    store.setSelectedX(NaN)
    expect(store.getState().selectedX).toBe(1)
    store.setView({ xMin: -2, xMax: 2, yMin: -1, yMax: 1 })
    expect(store.getState().view.xMax).toBe(2)
  })

  it('a function that cannot be differentiated still plots and explains why', () => {
    const store = createExplorerState('floor(x)')
    const s = store.getState()
    expect(s.fn).not.toBeNull()
    expect(s.derivativeError).toContain('floor')
    expect(s.tangent?.kind).toBe('undefined')
  })

  it('gives an honest tangent at a corner', () => {
    const store = createExplorerState('abs(x)')
    store.setSelectedX(0)
    expect(store.getState().tangent?.kind).toBe('not-differentiable')
  })
})
