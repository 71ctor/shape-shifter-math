import { describe, it, expect } from 'vitest'
import { readdirSync } from 'node:fs'
import { validateConcept, CATALOG_IDS, STEP_KEYS, type Concept } from '../src/content/schema.ts'
import { derivative as derivativeConcept } from '../src/content/concepts/derivative.ts'
import { CONCEPTS, getConcept } from '../src/content/index.ts'
import { parseFunction } from '../src/engine/expression.ts'
import { derivative } from '../src/engine/derivative.ts'
import { tangentAt } from '../src/engine/tangent.ts'
import { compile } from '../src/lab/evaluate.ts'

function slopeAt(text: string, x0: number) {
  const f = parseFunction(text)
  if (!f.ok) throw new Error(f.message)
  const d = derivative(f.tree)
  if (!d.ok) throw new Error(d.message)
  const calc = compile(d.tree)
  return tangentAt(f.fn, (x) => calc({ x }), x0)
}
const clone = (): Record<string, unknown> => JSON.parse(JSON.stringify(derivativeConcept))
const ids = [...CATALOG_IDS]

describe('every concept file', () => {
  const files = readdirSync(new URL('../src/content/concepts/', import.meta.url)).filter((f) => f.endsWith('.ts'))
  it('is listed in index.ts and passes the schema', async () => {
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      const mod = await import(`../src/content/concepts/${file}`)
      const concepts = Object.values(mod) as Concept[]
      expect(concepts.length).toBeGreaterThan(0)
      for (const c of concepts) {
        const result = validateConcept(c, ids)
        expect(result, `${file}: ${JSON.stringify(result)}`).toEqual({ ok: true })
        expect(getConcept(c.id), `${file} must be listed in src/content/index.ts`).toBeDefined()
      }
    }
    expect(CONCEPTS.length).toBe(files.length)
  })
})

describe('validateConcept', () => {
  it('accepts the derivative concept', () => expect(validateConcept(derivativeConcept, ids)).toEqual({ ok: true }))
  it('rejects a missing field', () => {
    const c = clone()
    delete c.title
    const r = validateConcept(c, ids)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors.join(' ')).toContain('title')
  })
  it('rejects a missing explanation step', () => {
    const c = clone() as { explanation: Record<string, unknown> }
    delete c.explanation.application
    const r = validateConcept(c, ids)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors.join(' ')).toContain('explanation.application')
  })
  it('rejects an unknown prerequisite id', () => {
    const c = clone()
    c.prerequisites = ['functions', 'not-a-topic']
    const r = validateConcept(c, ids)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.errors.join(' ')).toContain('not-a-topic')
  })
  it('rejects a concept that lists itself', () => {
    const c = clone()
    c.related = ['derivative']
    expect(validateConcept(c, ids).ok).toBe(false)
  })
  it('rejects bad numbers and non objects', () => {
    const c = clone() as { parameters: Array<Record<string, unknown>> }
    c.parameters[0].default = 99
    expect(validateConcept(c, ids).ok).toBe(false)
    expect(validateConcept(null).ok).toBe(false)
    expect(validateConcept('derivative').ok).toBe(false)
  })
  it('knows all seven explanation steps', () => expect(STEP_KEYS.length).toBe(7))
})

describe('derivative concept: the maths in the content is right', () => {
  it('fills every part, with 2+ worked examples, 2+ exercises and an application', () => {
    expect(derivativeConcept.workedExamples.length).toBeGreaterThanOrEqual(2)
    expect(derivativeConcept.exercises.length).toBeGreaterThanOrEqual(2)
    expect(derivativeConcept.applications.length).toBeGreaterThanOrEqual(1)
    expect(derivativeConcept.applications[0].text).toMatch(/speed/)
  })
  it('worked example x^2 at 3 states slope 6', () => {
    const e = derivativeConcept.workedExamples.find((w) => w.expression === 'x^2')!
    expect(e.x0).toBe(3)
    expect(e.slope).toBe(6)
  })
  it('worked example sin(x) at 0 states slope 1', () => {
    const e = derivativeConcept.workedExamples.find((w) => w.expression === 'sin(x)')!
    expect(e.x0).toBe(0)
    expect(e.slope).toBe(1)
  })
  it('every worked example and exercise agrees with the engine', () => {
    for (const e of derivativeConcept.workedExamples) {
      const t = slopeAt(e.expression, e.x0)
      expect(t.kind).toBe('tangent')
      if (t.kind === 'tangent') {
        expect(t.slope).toBeCloseTo(e.slope, 9)
        expect(t.line.text).toBe(e.line)
      }
    }
    for (const e of derivativeConcept.exercises) {
      const t = slopeAt(e.expression, e.x0)
      if (e.noSlope) {
        expect(t.kind).not.toBe('tangent')
        continue
      }
      expect(t.kind).toBe('tangent')
      if (t.kind === 'tangent') expect(t.slope).toBeCloseTo(e.answer, 9)
    }
  })
  it('every expression in the content parses', () => {
    const all = [...derivativeConcept.expressions, derivativeConcept.visualisation.expression, ...derivativeConcept.workedExamples.map((e) => e.expression), ...derivativeConcept.exercises.map((e) => e.expression)]
    for (const text of all) expect(parseFunction(text).ok, text).toBe(true)
  })
})
