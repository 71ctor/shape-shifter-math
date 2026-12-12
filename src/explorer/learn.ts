// learn.ts: the guided Learn view. Every word of the lesson comes from a Concept (src/content), none is
// written here. lessonSteps and checkAnswer are pure; createLearn is the page. Each step names a scene
// (a function and a selected x) and the live graph and readout show it, using the same engine as the Explorer.
import { STEP_KEYS, type Concept, type StepKey } from '../content/schema.ts'
import { createExplorerState, type ExplorerStore } from './state.ts'
import { drawSpec, viewModel } from './readout.ts'
import { skipLink } from './skip.ts'
import { parseRow } from '../lab/parse.ts'
import { compile, freeVariables } from '../lab/evaluate.ts'
import { describeStep } from './announce.ts'
import { drawGraph, DEFAULT_VIEW, type GraphColors, type Curve, type Point } from '../graph.ts'

export interface Scene {
  expression: string
  x: number
}

export interface LessonStep {
  key: StepKey
  heading: string
  paragraphs: string[]
  scene: Scene
  extras: string[] // extra lines from the concept: definitions, notation, worked steps, applications
  exerciseIndex: number | null // set on the practice step
}

// Builds the steps in teaching order from the concept data.
export function lessonSteps(concept: Concept): LessonStep[] {
  const base: Scene = { expression: concept.visualisation.expression, x: concept.visualisation.selectedX }
  return STEP_KEYS.map((key) => {
    const step = concept.explanation[key]
    let scene = base
    const extras: string[] = []
    let exerciseIndex: number | null = null
    if (key === 'definition') {
      extras.push(...concept.definitions.map((d) => `${d.term}: ${d.text}`))
      extras.push(...concept.notation.map((n) => `${n.symbol}: ${n.meaning}`))
    }
    if (key === 'workedExample') {
      const e = concept.workedExamples[0]
      scene = { expression: e.expression, x: e.x0 }
      extras.push(e.title, ...e.steps)
    }
    if (key === 'application') extras.push(...concept.applications.map((a) => `${a.title}: ${a.text}`))
    if (key === 'practice') {
      const e = concept.exercises[0]
      scene = { expression: e.expression, x: e.x0 }
      exerciseIndex = 0
    }
    return { key, heading: step.title, paragraphs: step.text, scene, extras, exerciseIndex }
  })
}

export type Answer = { ok: true; correct: boolean; expected: number; message: string } | { ok: false; message: string }

export const ANSWER_TOLERANCE = 1e-6 // relative to the slope, at least 1e-6 absolute
export const MIN_ROUNDED_DECIMALS = 3 // a typed decimal with at least this many places may be a rounded answer

export type ParsedAnswer = { ok: true; value: number; decimals: number | null } | { ok: false; message: string }

// Reads what the learner typed as a constant: 3, -1.5, 1/2, 2/4 or sqrt(2)/2. It uses the site's own parser
// and evaluator (the text is only read into a tree, never run as code). An answer that uses x or any letter is refused with a clear message.
// `decimals` is the number of decimal places when the text is a plain decimal, else null.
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

// Checks an answer against the slope the engine finds (derivative at x0), never against a stored string.
// Correct when it is within ANSWER_TOLERANCE of the slope, or when it is a plain decimal with at least
// MIN_ROUNDED_DECIMALS places that equals the slope rounded to that many places (0.707 for 0.7071...).
export function checkAnswer(concept: Concept, exerciseIndex: number, typed: string): Answer {
  const exercise = concept.exercises[exerciseIndex]
  const answer = parseAnswer(typed)
  if (!answer.ok) return answer
  const store = createExplorerState(exercise.expression)
  store.setSelectedX(exercise.x0)
  const s = store.getState()
  if (!Number.isFinite(s.slope)) return { ok: false, message: 'This exercise has no slope at that point.' }
  const exact = Math.abs(answer.value - s.slope) <= ANSWER_TOLERANCE * Math.max(1, Math.abs(s.slope))
  const rounded = answer.decimals !== null && answer.decimals >= MIN_ROUNDED_DECIMALS && Math.abs(answer.value - s.slope) <= 0.5 * Math.pow(10, -answer.decimals) + 1e-12
  const correct = exact || rounded
  return {
    ok: true,
    correct,
    expected: s.slope,
    message: correct ? 'Correct. The engine finds the same slope.' : `Not quite. ${exercise.hint}`,
  }
}

export interface LearnColors {
  graph: GraphColors
  f: string
  tangent: string
}

export function createLearn(root: HTMLElement, concept: Concept, colors: () => LearnColors) {
  const steps = lessonSteps(concept)
  let index = 0
  const store: ExplorerStore = createExplorerState(steps[0].scene.expression)

  root.innerHTML = `
    <div class="explorer-grid learn">
      <section class="panel ex-input" aria-labelledby="learn-heading">
        <p id="learn-progress" class="explorer-label"></p>
        <p id="learn-live" class="sr-only" role="status" aria-live="polite"></p>
        <h3 id="learn-heading" tabindex="-1"></h3>
        <div id="learn-body"></div>
        <ul id="learn-extras" class="explorer-related"></ul>
        <form id="learn-practice" class="learn-practice" hidden>
          <label class="explorer-label" for="learn-answer" id="learn-prompt">Your answer</label>
          <input id="learn-answer" class="value-box" type="text" inputmode="decimal" autocomplete="off" aria-describedby="learn-feedback">
          <button type="submit" class="view-btn">Check my answer</button>
          <p id="learn-feedback" class="explorer-hint" role="status" aria-live="polite"></p>
        </form>
        <div class="learn-nav">
          <button type="button" id="learn-back" class="view-btn">Back</button>
          <button type="button" id="learn-next" class="view-btn">Next</button>
        </div>
      </section>
      <div class="explorer-graphs">
        <section class="graph-panel" aria-label="Live graph for this step">
          <canvas id="learn-canvas" role="img" aria-label="Graph for this step"></canvas>
        </section>
      </div>
      <section class="panel ex-read" aria-label="Live values for this step">
        <p id="learn-f"></p>
        <p id="learn-slope"></p>
        <p id="learn-tangent"></p>
        <p><a href="#explorer">Open the Explorer to try your own function</a></p>
      </section>
    </div>`
  const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!
  const canvas = q<HTMLCanvasElement>('#learn-canvas')
  skipLink(root, () => canvas)

  function show(i: number, moveFocus: boolean): void {
    index = Math.min(steps.length - 1, Math.max(0, i))
    const step = steps[index]
    store.setExpression(step.scene.expression)
    store.setSelectedX(step.scene.x)
    q('#learn-progress').textContent = `Step ${index + 1} of ${steps.length}`
    q('#learn-heading').textContent = step.heading
    q('#learn-live').textContent = describeStep(index, steps.length, step.heading)
    q('#learn-body').replaceChildren(...step.paragraphs.map((t) => Object.assign(document.createElement('p'), { textContent: t })))
    q('#learn-extras').replaceChildren(...step.extras.map((t) => Object.assign(document.createElement('li'), { textContent: t })))
    const practice = q<HTMLFormElement>('#learn-practice')
    practice.hidden = step.exerciseIndex === null
    if (step.exerciseIndex !== null) {
      q('#learn-prompt').textContent = concept.exercises[step.exerciseIndex].prompt
      q<HTMLInputElement>('#learn-answer').value = ''
      q('#learn-feedback').textContent = ''
    }
    q<HTMLButtonElement>('#learn-back').disabled = index === 0
    q<HTMLButtonElement>('#learn-next').disabled = index === steps.length - 1
    render()
    if (moveFocus) q('#learn-heading').focus()
  }

  function render(): void {
    const s = store.getState()
    const m = viewModel(s, 'slope')
    const spec = drawSpec(s)
    const c = colors()
    q('#learn-f').textContent = m.functionTitle
    q('#learn-slope').textContent = `Slope at x = ${m.readout.x}: ${m.readout.slope}`
    q('#learn-tangent').textContent = m.readout.tangent ? `Tangent line: ${m.readout.tangent}` : ''
    const curves: Curve[] = [{ fn: spec.top.curve, color: c.f, width: 3 }]
    if (spec.top.tangent) curves.push({ fn: spec.top.tangent, color: c.tangent, width: 2.5, dashed: true })
    const points: Point[] = spec.top.point ? [{ ...spec.top.point, color: c.tangent, shape: 'circle' }] : []
    drawGraph(canvas, curves, c.graph, points, DEFAULT_VIEW)
    canvas.setAttribute('aria-label', m.topLabel)
  }

  q('#learn-next').addEventListener('click', () => show(index + 1, true))
  q('#learn-back').addEventListener('click', () => show(index - 1, true))
  root.addEventListener('keydown', (e) => {
    if (!e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'ArrowRight') { e.preventDefault(); show(index + 1, true) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(index - 1, true) }
  })
  q<HTMLFormElement>('#learn-practice').addEventListener('submit', (e) => {
    e.preventDefault()
    const step = steps[index]
    if (step.exerciseIndex === null) return
    q('#learn-feedback').textContent = checkAnswer(concept, step.exerciseIndex, q<HTMLInputElement>('#learn-answer').value).message
  })
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => render())
  observer?.observe(canvas)
  show(0, false)
  return { render, step: () => index, goTo: (i: number) => show(i, true) }
}
