// practice.ts: the practice step. Pure: answer checking and the try-by-try state of the exercises.
// Every answer is checked against what the engine finds (the derivative and the tangent logic), never
// against a stored string. Same pattern as the knowledge check: a hint after the first wrong try, the answer
// after the second, and a point only for a right answer on the first try.
import type { Concept, Exercise } from '../content/schema.ts'
import { parseRow } from '../lab/parse.ts'
import { compile, freeVariables } from '../lab/evaluate.ts'
import { createExplorerState } from './state.ts'
import { riemannSum, exactIntegral } from '../engine/integrate.ts'
import { parseFunction } from '../engine/expression.ts'
import { limitAt } from '../engine/limits.ts'
import { optimum } from '../engine/optimum.ts'
import { derivative } from '../engine/derivative.ts'

export const ANSWER_TOLERANCE = 1e-6 // relative to the slope, at least 1e-6 absolute
export const MIN_ROUNDED_DECIMALS = 3 // a typed decimal with at least this many places may be a rounded answer
export const MAX_TRIES = 2

export type ParsedAnswer = { ok: true; value: number; decimals: number | null } | { ok: false; message: string }

// Reads what the learner typed as a constant: 3, -1.5, 1/2, 2/4 or sqrt(2)/2. It uses the site's own parser
// and evaluator (the text is only read into a tree, never run as code). An answer that uses x or any letter
// is refused with a clear message. `decimals` is the number of decimal places when the text is a plain decimal.
export function parseAnswer(typed: string): ParsedAnswer {
  const text = typed.trim().replace('−', '-').replace(/(\d),(\d)/g, '$1.$2')
  const hint = 'Type a number, for example 3, -1.5 or 1/2.'
  if (text === '') return { ok: false, message: hint }
  const parsed = parseRow(text)
  if (!parsed.ok || parsed.relation.op !== null) return { ok: false, message: hint }
  const tree = parsed.relation.left
  const letters = [...freeVariables(tree)]
  if (letters.length > 0) return { ok: false, message: `Type a number, not an expression with ${letters[0]}.` }
  const value = compile(tree)({})
  if (!Number.isFinite(value)) return { ok: false, message: hint }
  const plain = /^[-+]?\d*\.(\d+)$/.exec(text)
  return { ok: true, value, decimals: plain ? plain[1].length : null }
}

export type Expected = { kind: 'slope'; slope: number } | { kind: 'value'; value: number; label: string } | { kind: 'none'; reason: string }

// What the engine says about the exercise: a slope, or that there is no slope (a corner, a jump, a gap).
export function expectedOf(exercise: Exercise): Expected {
  if (exercise.kind === 'optimum') {
    const f = parseFunction(exercise.expression)
    if (!f.ok) return { kind: 'none', reason: f.message }
    const d = derivative(f.tree)
    if (!d.ok) return { kind: 'none', reason: d.message }
    const calc = compile(d.tree)
    const best = optimum(f.fn, (x) => calc({ x }), exercise.from, exercise.to, exercise.goal)
    if (!best) return { kind: 'none', reason: 'There is no best value inside this domain.' }
    const v = exercise.ask === 'x' ? best.x : best.value
    return { kind: 'value', value: Number(v.toFixed(6)), label: exercise.ask === 'x' ? 'best x' : 'best value' }
  }
  if (exercise.kind === 'limit') {
    const f = parseFunction(exercise.expression)
    if (!f.ok) return { kind: 'none', reason: f.message }
    const r = limitAt(f.fn, exercise.a)
    // The estimate is rounded to 6 decimals, well inside what the sampling can tell.
    if (r.value !== null) return { kind: 'value', value: Number(r.value.toFixed(6)), label: 'limit' }
    const why = { jump: 'The two sides disagree.', infinite: 'The values grow without bound.', 'one-sided': 'Only one side has values.' }
    return { kind: 'none', reason: why[r.status as keyof typeof why] ?? 'The values do not settle.' }
  }
  if (exercise.kind === 'area') {
    // Area exercises: the sum comes from riemannSum, the exact area from the antiderivative.
    const f = parseFunction(exercise.expression)
    if (!f.ok) return { kind: 'none', reason: f.message }
    if (exercise.ask === 'exact') {
      const v = exactIntegral(f.tree, exercise.a, exercise.b)
      return v === null ? { kind: 'none', reason: 'No exact area is known for this function.' } : { kind: 'value', value: v, label: 'area' }
    }
    const r = riemannSum(f.fn, exercise.a, exercise.b, exercise.n, exercise.rule)
    return r.ok ? { kind: 'value', value: r.sum, label: 'sum' } : { kind: 'none', reason: r.message }
  }
  const store = createExplorerState(exercise.expression)
  store.setSelectedX(exercise.x0)
  const t = store.getState().tangent
  if (t && t.kind === 'tangent') return { kind: 'slope', slope: t.slope }
  return { kind: 'none', reason: t ? t.reason : 'There is no slope here.' }
}

export type Answer = { ok: true; correct: boolean; expected: number; message: string } | { ok: false; message: string }

// Checks a typed answer. Correct when it is within ANSWER_TOLERANCE of the slope, or when it is a plain decimal
// with at least MIN_ROUNDED_DECIMALS places that equals the slope rounded to that many places.
// An exercise with no slope rejects every number.
export function checkAnswer(concept: Concept, exerciseIndex: number, typed: string): Answer {
  const exercise = concept.exercises[exerciseIndex]
  const answer = parseAnswer(typed)
  if (!answer.ok) return answer
  const expected = expectedOf(exercise)
  if (expected.kind === 'none') {
    return { ok: true, correct: false, expected: NaN, message: `Not quite. ${exercise.hint}` }
  }
  const slope = expected.kind === 'slope' ? expected.slope : expected.value
  const what = expected.kind === 'slope' ? 'slope' : 'value'
  const exact = Math.abs(answer.value - slope) <= ANSWER_TOLERANCE * Math.max(1, Math.abs(slope))
  const rounded = answer.decimals !== null && answer.decimals >= MIN_ROUNDED_DECIMALS && Math.abs(answer.value - slope) <= 0.5 * Math.pow(10, -answer.decimals) + 1e-12
  const correct = exact || rounded
  return {
    ok: true,
    correct,
    expected: slope,
    message: correct ? (expected.kind === 'value' && expected.label === 'limit' ? 'Correct. The engine finds about the same limit.' : `Correct. The engine finds the same ${what}.`) : `Not quite. ${exercise.hint}`,
  }
}

// The "No slope here" button: right only when the engine finds no tangent at that point.
export function checkNoSlope(concept: Concept, exerciseIndex: number): Answer {
  const exercise = concept.exercises[exerciseIndex]
  const expected = expectedOf(exercise)
  if (expected.kind === 'none') return { ok: true, correct: true, expected: NaN, message: `Correct. ${expected.reason}` }
  return { ok: true, correct: false, expected: expected.kind === 'slope' ? expected.slope : NaN, message: `Not quite. ${exercise.hint}` }
}

export function revealText(concept: Concept, exerciseIndex: number): string {
  const e = expectedOf(concept.exercises[exerciseIndex])
  if (e.kind === 'slope') return `The slope is ${Number(e.slope.toPrecision(6))}.`
  if (e.kind === 'value') return `The ${e.label} is ${e.label === 'limit' ? 'about ' : ''}${Number(e.value.toPrecision(6))}.`
  return `There is no ${concept.exercises[exerciseIndex].kind === 'limit' ? 'limit' : 'slope'} here. ${e.reason}`
}

// ---------------------------------------------------------------------------
// The state of a practice round.

export type Result = 'first-try' | 'later' | 'revealed' | null

export interface PracticeState {
  index: number
  tries: number // wrong tries on the current exercise
  results: Result[] // one per exercise
  feedback: string
  phase: 'asking' | 'answered' | 'done'
}

export function startPractice(concept: Concept): PracticeState {
  return { index: 0, tries: 0, results: concept.exercises.map(() => null), feedback: '', phase: 'asking' }
}

const setResult = (s: PracticeState, r: Result): Result[] => s.results.map((x, i) => (i === s.index ? r : x))

// One answer: a typed text, or the NO_SLOPE button.
export const NO_SLOPE = Symbol('no slope')

export function submit(concept: Concept, s: PracticeState, input: string | typeof NO_SLOPE): PracticeState {
  if (s.phase !== 'asking') return s
  const a = input === NO_SLOPE ? checkNoSlope(concept, s.index) : checkAnswer(concept, s.index, input)
  if (!a.ok) return { ...s, feedback: a.message } // not an answer: no try is used
  if (a.correct) return { ...s, results: setResult(s, s.tries === 0 ? 'first-try' : 'later'), feedback: a.message, phase: 'answered' }
  const tries = s.tries + 1
  if (tries >= MAX_TRIES) {
    return { ...s, tries, results: setResult(s, 'revealed'), feedback: `${a.message} ${revealText(concept, s.index)}`, phase: 'answered' }
  }
  return { ...s, tries, feedback: a.message }
}

// "Show answer": gives up on this exercise.
export function reveal(concept: Concept, s: PracticeState): PracticeState {
  if (s.phase !== 'asking') return s
  return { ...s, results: setResult(s, 'revealed'), feedback: revealText(concept, s.index), phase: 'answered' }
}

export function next(concept: Concept, s: PracticeState): PracticeState {
  if (s.phase !== 'answered') return s
  if (s.index + 1 >= concept.exercises.length) return { ...s, phase: 'done', feedback: '' }
  return { ...s, index: s.index + 1, tries: 0, feedback: '', phase: 'asking' }
}

// Right on the first try counts one point.
export function score(s: PracticeState): number {
  return s.results.filter((r) => r === 'first-try').length
}

export function scoreLine(s: PracticeState): string {
  return `You got ${score(s)} of ${s.results.length} right on the first try.`
}
