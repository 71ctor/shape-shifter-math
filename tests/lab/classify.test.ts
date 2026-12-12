// Tests for what kind of row a formula is (src/lab/classify.ts), Stage 1.
import { describe, it, expect } from 'vitest'
import { classifyRow } from '../../src/lab/classify.ts'

describe('classifyRow', () => {
  it('accepts the explicit forms', () => {
    for (const t of ['y = x^2', 'x^2', 'f(x) = x^2', 'x^2 = y', 'g(x)=x^2']) {
      const r = classifyRow(t)
      expect(r.kind, t).toBe('explicit')
      if (r.kind === 'explicit') expect(r.fn(3), t).toBe(9)
    }
  })

  it('is empty for blank text', () => {
    expect(classifyRow('   ').kind).toBe('empty')
    expect(classifyRow('').kind).toBe('empty')
  })

  it('explains what Stage 1 cannot draw yet', () => {
    expect(classifyRow('y = a x')).toMatchObject({ kind: 'error', message: expect.stringContaining('a is not supported yet') })
    expect(classifyRow('x^2 + y^2 = 25')).toMatchObject({ kind: 'error', message: 'This kind of graph is not supported yet.' })
    expect(classifyRow('y > x').kind).toBe('error')
    expect(classifyRow('y = y + 1').kind).toBe('error')
  })

  it('passes on parse errors with their position', () => {
    expect(classifyRow('x$')).toEqual({ kind: 'error', message: 'Unknown symbol $', position: 1 })
  })

  it('never throws on half-typed text', () => {
    for (const t of ['sin(', '2+', '(', '|x', 'y =', '^', ')))', 'x$', '=', 'f(x) =']) {
      expect(() => classifyRow(t), t).not.toThrow()
      expect(classifyRow(t).kind, t).toBe('error')
    }
  })
})
