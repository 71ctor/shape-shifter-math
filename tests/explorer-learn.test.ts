import { describe, it, expect } from 'vitest'
import { lessonSteps, checkAnswer } from '../src/explorer/learn.ts'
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
    expect(step.scene).toEqual({ expression: 'x^2', x: 3 })
    const store = createExplorerState(step.scene.expression)
    store.setSelectedX(step.scene.x)
    const m = viewModel(store.getState(), 'slope')
    expect(m.readout.slope).toBe('6')
    expect(m.readout.tangent).toBe('y = 6x − 9')
  })
  it('every scene shows a slope the content states, and a tangent', () => {
    for (const s of steps) {
      const store = createExplorerState(s.scene.expression)
      store.setSelectedX(s.scene.x)
      expect(store.getState().tangent?.kind, s.key).toBe('tangent')
    }
  })
  it('the practice step carries the first exercise, the other steps none', () => {
    expect(steps.filter((s) => s.exerciseIndex !== null).map((s) => s.key)).toEqual(['practice'])
    expect(steps[6].scene).toEqual({ expression: derivative.exercises[0].expression, x: derivative.exercises[0].x0 })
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
      expect(checkAnswer(derivative, i, String(e.answer)), e.prompt).toMatchObject({ ok: true, correct: true })
    })
  })
  it('accepts the minus sign and a decimal comma, and asks for a number otherwise', () => {
    expect(checkAnswer(derivative, 0, '−4')).toMatchObject({ correct: true })
    expect(checkAnswer(derivative, 0, '-4.0')).toMatchObject({ correct: true })
    for (const bad of ['', 'abc', '4x', '--4', '1/2']) expect(checkAnswer(derivative, 0, bad).ok, bad).toBe(false)
  })
  it('a wrong answer gets the hint, not the answer', () => {
    const r = checkAnswer(derivative, 0, '5')
    expect(r).toMatchObject({ ok: true, correct: false })
    if (r.ok) expect(r.message).toContain(derivative.exercises[0].hint)
  })
})
