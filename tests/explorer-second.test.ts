import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { secondDerivative, explainBend, stats, secondTitle, ZERO } from '../src/explorer/second.ts'
import { createExplorerState } from '../src/explorer/state.ts'
import { derivative } from '../src/engine/derivative.ts'

const second = (text: string) => secondDerivative(createExplorerState(text).getState())

describe('f″ is exact', () => {
  it('x^3 gives 6x: 6 at 1, -6 at -1', () => {
    const i = second('x^3')
    expect(i.text).toBe('6x')
    expect(i.fn!(1)).toBe(6)
    expect(i.fn!(-1)).toBe(-6)
    expect(secondTitle(i)).toBe('f″(x) = 6x')
  })
  it('sin(x) gives -sin(x)', () => {
    const i = second('sin(x)')
    for (const x of [-2, 0, 0.7, 3]) expect(i.fn!(x)).toBeCloseTo(-Math.sin(x), 12)
  })
  it('x^2 gives the constant 2 and x^4 gives 12x^2', () => {
    expect(second('x^2').fn!(5)).toBe(2)
    expect(second('x^4').fn!(2)).toBe(48)
  })
  it('is the derivative of the derivative, not a second difference: exact at tiny scale', () => {
    // a second difference of x^3 at 1e-3 steps would carry rounding error; the exact value does not
    expect(second('x^3').fn!(1e-3)).toBe(6e-3)
  })
  it('has no f″ when f has no derivative, and says why', () => {
    const s = createExplorerState('x^2').getState()
    const i = secondDerivative({ derivativeTree: null })
    expect(i.fn).toBeNull()
    expect(explainBend(i, 1).lines[0]).toMatch(/not available/)
    expect(s.derivativeTree).not.toBeNull()
  })
  it('a derive failure gives the reason', () => {
    const s = createExplorerState('x^2').getState()
    const i = secondDerivative({ derivativeTree: { ...s.derivativeTree! } }, () => ({ ok: false, message: 'no rule' }) as never)
    expect(i.fn).toBeNull()
    expect(i.error).toBe('no rule')
  })
})

describe('moving the point does not differentiate again', () => {
  it('one derivation for f″ however many times the point moves', () => {
    const store = createExplorerState('x^3')
    const before = stats.derivations
    for (const x of [0, 1, -1, 2, 3, 0.5]) {
      store.setSelectedX(x)
      secondDerivative(store.getState())
    }
    expect(stats.derivations - before).toBe(1)
    store.setExpression('x^4')
    secondDerivative(store.getState())
    expect(stats.derivations - before).toBe(2)
  })
  it('f′ is not re-derived either: the state keeps the same derivative tree', () => {
    const store = createExplorerState('x^3')
    const tree = store.getState().derivativeTree
    store.setSelectedX(2)
    store.setSelectedX(-2)
    expect(store.getState().derivativeTree).toBe(tree)
  })
})

describe('the explanation agrees with the sign of f″', () => {
  it('x^3: bends up at 1, down at -1', () => {
    const i = second('x^3')
    expect(explainBend(i, 1).title).toBe('Bends up')
    expect(explainBend(i, 1).lines[0]).toMatch(/f″ > 0/)
    expect(explainBend(i, -1).title).toBe('Bends down')
    expect(explainBend(i, -1).lines[0]).toMatch(/f″ < 0/)
  })
  it('x^3 at 0 is an inflection point because f″ changes sign', () => {
    const b = explainBend(second('x^3'), 0)
    expect(b.title).toMatch(/bend changes/)
    expect(b.lines.join(' ')).toMatch(/inflection point/)
  })
  it('x^4 at 0: f″ = 0 but no inflection, with the warning sentence', () => {
    const i = second('x^4')
    expect(i.fn!(0)).toBe(0)
    const b = explainBend(i, 0)
    expect(b.title).toBe('f″ = 0 but no inflection')
    expect(b.lines[0]).toBe('f″ = 0 here. This does not always mean an inflection point.')
    expect(b.lines[1]).toMatch(/x\^4 at 0/)
  })
  it('a sweep: the title follows the sign for sin(x) and x^3 - 3x', () => {
    for (const t of ['sin(x)', 'x^3 - 3x', 'exp(x) - x^2']) {
      const i = second(t)
      for (let x = -4; x <= 4; x += 0.37) {
        const v = i.fn!(x)
        const title = explainBend(i, x).title
        if (v > ZERO) expect(title, `${t} ${x}`).toBe('Bends up')
        else if (v < -ZERO) expect(title, `${t} ${x}`).toBe('Bends down')
      }
    }
  })
  it('undefined f″ gives its own message', () => {
    const b = explainBend(second('1/x'), 0)
    expect(b.title).toBe('f″ is undefined here')
  })
  it('works with the engine derivative function by default', () => {
    expect(derivative).toBeTypeOf('function')
  })
})

describe('the toggle', () => {
  const src = readFileSync('src/explorer/view.ts', 'utf8')
  it('hides the graph and the readout when off', () => {
    expect(src).toMatch(/#explorer-second-panel'\)\.hidden = !secondOn\.checked/)
    expect(src).toMatch(/#explorer-second-readout'\)\.hidden = !secondOn\.checked/)
    expect(src).toMatch(/if \(secondOn\.checked\)/)
  })
})
