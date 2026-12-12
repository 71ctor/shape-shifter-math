// Tests for the maths editor's tree and its plain-text conversion (src/lab/editor/model.ts).
import { describe, it, expect } from 'vitest'
import { fromText, toText, boxAt, emptyState, type Box, type Item } from '../../src/lab/editor/model.ts'
import { parseRow } from '../../src/lab/parse.ts'
import { compile } from '../../src/lab/evaluate.ts'
import { MATCH_BANK } from '../../src/questions.ts'

const chars = (s: string): Item[] => [...s].map((ch) => ({ kind: 'char', ch }))
const box = (...items: Item[]): Box => ({ items })

// Same meaning: both parse, same relation, same values at a few points.
function sameMeaning(a: string, b: string): boolean {
  const ra = parseRow(a)
  const rb = parseRow(b)
  if (!ra.ok || !rb.ok) return false
  if (ra.relation.op !== rb.relation.op) return false
  const sides = (r: typeof ra) => [r.relation.left, r.relation.right].filter(Boolean).map((n) => compile(n!))
  const [sa, sb] = [sides(ra), sides(rb)]
  for (const x of [-2, 0.5, 3]) {
    const scope = { x, y: 1.5 }
    for (let i = 0; i < sa.length; i++) {
      const [va, vb] = [sa[i](scope), sb[i](scope)]
      if (Number.isNaN(va) && Number.isNaN(vb)) continue
      if (Math.abs(va - vb) > 1e-9) return false
    }
  }
  return true
}

describe('fromText', () => {
  it('makes a fraction from /', () => {
    expect(fromText('3x/2+2')).toEqual(box({ kind: 'frac', num: box(...chars('3x')), den: box(...chars('2')) }, ...chars('+2')))
  })

  it('makes powers, roots and absolute values', () => {
    expect(fromText('x^2')).toEqual(box(...chars('x'), { kind: 'pow', exp: box(...chars('2')) }))
    expect(fromText('sqrt(x+1)')).toEqual(box({ kind: 'sqrt', body: box(...chars('x+1')) }))
    expect(fromText('|x|')).toEqual(box({ kind: 'abs', body: box(...chars('x')) }))
  })

  it('keeps text that does not parse as plain characters', () => {
    expect(fromText('sin(')).toEqual(box(...chars('sin(')))
  })
})

describe('toText', () => {
  it('keeps brackets that the meaning needs', () => {
    const t = toText(box(...chars('1'), { kind: 'frac', num: box(...chars('1')), den: box(...chars('2x')) }))
    expect(sameMeaning(t, '1·(1/(2x))')).toBe(true)
  })

  it('writes simple parts without extra brackets', () => {
    expect(toText(fromText('x^2'))).toBe('x^2')
    expect(toText(fromText('1/2'))).toBe('1/2')
    expect(toText(fromText('3x/2'))).toBe('3x/2')
  })

  it('brackets a 3x numerator when the text before it would join on', () => {
    const t = toText(box(...chars('a'), { kind: 'frac', num: box(...chars('3x')), den: box(...chars('2')) }))
    expect(sameMeaning(t, 'a*(3x/2)')).toBe(true)
  })
})

describe('round trip', () => {
  const samples = [
    '3x/2+2', '-x^2', '2^3^2', '|x|+|x|', '1/(2x)', 'sqrt(x+1)', '(x+1)^2', 'sin(x)/x',
    'y = x^2 - 4', 'x^2 + y^2 = 25', '2pi x', 'max(x, 1)', 'x/2/3', '(x+1)/(x-1)', 'e^(-x^2)',
  ]
  it.each(samples)('keeps the meaning of %s', (t) => {
    expect(sameMeaning(t, toText(fromText(t))), toText(fromText(t))).toBe(true)
  })

  it('keeps the meaning of every match-the-graph target', () => {
    for (const q of MATCH_BANK) {
      const { a, b, c, d } = q.target
      const inner = `${b}(x-(${c}))`
      const f = q.f === 'square' ? `(${inner})^2` : q.f === 'sine' ? `sin(${inner})` : `|${inner}|`
      const t = `y = ${a}${f}+${d}`
      expect(sameMeaning(t, toText(fromText(t))), `${t} -> ${toText(fromText(t))}`).toBe(true)
    }
  })
})

describe('boxAt and emptyState', () => {
  it('finds a box by its path', () => {
    const root = fromText('3x/2+2')
    expect(boxAt(root, [])).toBe(root)
    expect(boxAt(root, [0, 1])).toEqual(box(...chars('2'))) // the denominator
  })

  it('starts empty with the cursor at the start', () => {
    expect(emptyState()).toEqual({ root: box(), cursor: { path: [], index: 0 }, anchor: null })
  })
})
