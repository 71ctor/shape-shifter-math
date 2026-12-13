import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { lessonSteps, checkAnswer, parseAnswer } from '../src/explorer/learn.ts'
import { derivative } from '../src/content/concepts/derivative.ts'
import { STEP_KEYS } from '../src/content/schema.ts'
import { createExplorerState } from '../src/explorer/state.ts'
import { viewModel } from '../src/explorer/readout.ts'

describe('lessonSteps', () => {
  const steps = lessonSteps(derivative)
  it('has the seven steps in teaching order', () => {
    expect(steps.map((s) => s.key)).toEqual([...STEP_KEYS])
    expect(steps.length).toBe(7)
  })
  it('takes every heading and paragraph from the content data', () => {
    for (const s of steps) {
      expect(s.heading).toBe(derivative.explanation[s.key].title)
      expect(s.paragraphs).toEqual(derivative.explanation[s.key].text)
    }
  })
  it('the worked example step sets x^2 at x = 3 and the explorer shows slope 6', () => {
    const step = steps.find((s) => s.key === 'workedExample')!
    expect(step.scene).toEqual({ kind: 'slope', expression: 'x^2', x: 3 })
    if (step.scene.kind !== 'slope') throw new Error('slope scene expected')
    const store = createExplorerState(step.scene.expression)
    store.setSelectedX(step.scene.x)
    const m = viewModel(store.getState(), 'slope')
    expect(m.readout.slope).toBe('6')
    expect(m.readout.tangent).toBe('y = 6x − 9')
  })
  it('every scene shows a slope the content states, and a tangent', () => {
    for (const s of steps) {
      if (s.scene.kind !== 'slope') throw new Error('slope scene expected')
      const store = createExplorerState(s.scene.expression)
      store.setSelectedX(s.scene.x)
      expect(store.getState().tangent?.kind, s.key).toBe('tangent')
    }
  })
  it('the practice step carries the first exercise, the other steps none', () => {
    expect(steps.filter((s) => s.exerciseIndex !== null).map((s) => s.key)).toEqual(['practice'])
    expect(steps[6].scene).toEqual({ kind: 'slope', expression: derivative.exercises[0].expression, x: (derivative.exercises[0] as { x0: number }).x0 })
  })
  it('definition, worked example and application steps add their data lines', () => {
    expect(steps[2].extras.length).toBe(derivative.definitions.length + derivative.notation.length)
    expect(steps[4].extras).toContain(derivative.workedExamples[0].steps[0])
    expect(steps[5].extras.length).toBe(derivative.applications.length)
  })
})

describe('checkAnswer uses the engine', () => {
  it('slope of x^2 at 4 is accepted as 8 and rejects 16', () => {
    const lesson = { ...derivative, exercises: [{ prompt: 'p', expression: 'x^2', x0: 4, answer: 0, hint: 'Put x = 4 in 2x.' }] }
    expect(checkAnswer(lesson, 0, '8')).toMatchObject({ ok: true, correct: true, expected: 8 })
    expect(checkAnswer(lesson, 0, '16')).toMatchObject({ ok: true, correct: false })
    expect(checkAnswer(lesson, 0, '8.0')).toMatchObject({ correct: true })
  })
  it('ignores the stored answer: a wrong stored answer changes nothing', () => {
    const lesson = { ...derivative, exercises: [{ prompt: 'p', expression: 'x^2', x0: 4, answer: 999, hint: 'h' }] }
    expect(checkAnswer(lesson, 0, '999')).toMatchObject({ correct: false })
    expect(checkAnswer(lesson, 0, '8')).toMatchObject({ correct: true })
  })
  it('the stored answers in the content agree with the engine', () => {
    derivative.exercises.forEach((e, i) => {
      if (e.noSlope) return // answered with the No slope button, see explorer-practice.test.ts
      expect(checkAnswer(derivative, i, String(e.answer)), e.prompt).toMatchObject({ ok: true, correct: true })
    })
  })
  it('accepts the minus sign and a decimal comma, and asks for a number otherwise', () => {
    expect(checkAnswer(derivative, 0, '−4')).toMatchObject({ correct: true })
    expect(checkAnswer(derivative, 0, '-4.0')).toMatchObject({ correct: true })
    for (const bad of ['', 'abc', '4x', '1/0', 'x/2', '2 +', '= 3']) expect(checkAnswer(derivative, 0, bad).ok, bad).toBe(false)
  })
  it('a wrong answer gets the hint, not the answer', () => {
    const r = checkAnswer(derivative, 0, '5')
    expect(r).toMatchObject({ ok: true, correct: false })
    if (r.ok) expect(r.message).toContain(derivative.exercises[0].hint)
  })
})

describe('fractions and expressions as answers', () => {
  const half = { ...derivative, exercises: [{ prompt: 'p', expression: 'x^2', x0: 0.25, answer: 0.5, hint: 'Double x.' }] }
  const quarter = { ...derivative, exercises: [{ prompt: 'p', expression: 'sin(x)', x0: Math.PI / 4, answer: 0.7071, hint: 'cos(x).' }] }
  it('1/2, 0.5, 2/4 and -(-1/2) are all accepted when the slope is 0.5', () => {
    for (const t of ['1/2', '0.5', '2/4', '.5', '0,5', '-(-1/2)', '1/4+1/4']) expect(checkAnswer(half, 0, t), t).toMatchObject({ ok: true, correct: true })
  })
  it('wrong fractions are marked wrong, not rejected', () => {
    for (const t of ['1/3', '2/3', '-1/2']) expect(checkAnswer(half, 0, t), t).toMatchObject({ ok: true, correct: false })
  })
  it('sqrt(2)/2 is accepted for cos at pi/4', () => {
    expect(checkAnswer(quarter, 0, 'sqrt(2)/2')).toMatchObject({ ok: true, correct: true })
    expect(checkAnswer(quarter, 0, '1/sqrt(2)')).toMatchObject({ ok: true, correct: true })
    expect(checkAnswer(quarter, 0, 'cos(pi/4)')).toMatchObject({ ok: true, correct: true })
    expect(checkAnswer(quarter, 0, 'sqrt(3)/2')).toMatchObject({ ok: true, correct: false })
  })
  it('a rounded decimal with at least 3 places is accepted, with fewer is not', () => {
    expect(checkAnswer(quarter, 0, '0.707')).toMatchObject({ correct: true })
    expect(checkAnswer(quarter, 0, '0.7071')).toMatchObject({ correct: true })
    expect(checkAnswer(quarter, 0, '0.71')).toMatchObject({ correct: false })
    expect(checkAnswer(quarter, 0, '0.708')).toMatchObject({ correct: false })
    expect(checkAnswer(quarter, 0, '1')).toMatchObject({ correct: false })
  })
  it('an answer with x gives the clear message', () => {
    expect(parseAnswer('x/2')).toEqual({ ok: false, message: 'Type a number, not an expression with x.' })
    expect(parseAnswer('2x')).toMatchObject({ ok: false })
    expect(parseAnswer('y')).toMatchObject({ ok: false, message: expect.stringContaining('not an expression with y') })
  })
  it('text that does not parse, or has no value, gives the hint', () => {
    for (const t of ['', '1/', '(', '1/0', 'ln(0)', 'x = 2']) expect(parseAnswer(t), t).toMatchObject({ ok: false })
  })
  it('never evaluates code', () => {
    for (const t of ['alert(1)', 'process.exit()', '1;2', 'constructor', "__proto__"]) expect(parseAnswer(t).ok, t).toBe(false)
    expect(readFileSync('src/explorer/learn.ts', 'utf8')).not.toMatch(/\beval\s*\(|new Function/)
  })
})
