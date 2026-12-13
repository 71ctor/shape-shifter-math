// learn.ts: the guided Learn view. Every word of the lesson comes from a Concept (src/content), none is
// written here. lessonSteps and checkAnswer are pure; createLearn is the page. Each step names a scene
// (a function and a selected x) and the live graph and readout show it, using the same engine as the Explorer.
import { keyPoints, KEY_SHORT } from '../engine/keypoints.ts'
import { STEP_KEYS, type GraphWindow, type Concept, type StepKey, type Exercise, type Rule } from '../content/schema.ts'
import { createExplorerState, type ExplorerStore } from './state.ts'
import { drawSpec, viewModel } from './readout.ts'
import { skipLink } from './skip.ts'
import { loadProgressRecord, saveProgressRecord, finishLesson, lessonLabel, missingPrerequisites } from './progress.ts'
import { storage } from '../storage.ts'
import { startPractice, submit, reveal, next, score, scoreLine, NO_SLOPE, MAX_TRIES, type PracticeState } from './practice.ts'
import { describeStep } from './announce.ts'
import { integrationModel, paintRects } from './integration.ts'
import { parseFunction } from '../engine/expression.ts'
import { limitAt, describeLimit } from '../engine/limits.ts'
import { drawGraph, attachRightPan, attachExpand, DEFAULT_VIEW, type GraphColors, type Curve, type Point, type View } from '../graph.ts'

// What the graph shows on one step: a point and tangent (slope lessons) or rectangles (area lessons).
export type Scene =
  | { kind: 'slope'; expression: string; x: number; window?: GraphWindow; keys?: boolean }
  | { kind: 'area'; expression: string; a: number; b: number; n: number; rule: Rule }
  | { kind: 'limit'; expression: string; a: number }

export function sceneOfExercise(e: Exercise): Scene {
  if (e.kind === 'limit') return { kind: 'limit', expression: e.expression, a: e.a }
  if (e.kind === 'optimum') return { kind: 'slope', expression: e.expression, x: e.window.cx - e.window.half / 2, window: e.window, keys: true }
  return e.kind === 'area' ? { kind: 'area', expression: e.expression, a: e.a, b: e.b, n: e.n, rule: e.rule } : { kind: 'slope', expression: e.expression, x: e.x0 }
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
  const v = concept.visualisation
  const base: Scene = v.kind === 'riemann-sum'
    ? { kind: 'area', expression: v.expression, a: v.a, b: v.b, n: v.n, rule: v.rule }
    : v.kind === 'limit' ? { kind: 'limit', expression: v.expression, a: v.a } : { kind: 'slope', expression: v.expression, x: v.selectedX, window: v.window, keys: v.keys }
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
      scene = e.kind === 'area' ? { kind: 'area', expression: e.expression, a: e.a, b: e.b, n: e.n, rule: e.rule } : e.kind === 'limit' ? { kind: 'limit', expression: e.expression, a: e.a } : { kind: 'slope', expression: e.expression, x: e.x0, window: e.window, keys: e.keys }
      extras.push(e.title, ...e.steps)
    }
    if (key === 'application') extras.push(...concept.applications.map((a) => `${a.title}: ${a.text}`))
    if (key === 'practice') {
      scene = sceneOfExercise(concept.exercises[0])
      exerciseIndex = 0
    }
    return { key, heading: step.title, paragraphs: step.text, scene, extras, exerciseIndex }
  })
}

export { parseAnswer, checkAnswer, checkNoSlope, ANSWER_TOLERANCE, MIN_ROUNDED_DECIMALS, type Answer } from './practice.ts'

export interface LearnColors {
  graph: GraphColors
  f: string
  tangent: string
}

export function createLearn(root: HTMLElement, concepts: readonly Concept[], colors: () => LearnColors) {
  let progress = loadProgressRecord(storage)
  let concept: Concept = concepts[0]
  let steps = lessonSteps(concept)
  let index = 0
  let slopeScene: Extract<Scene, { kind: 'slope' }> | null = null
  let area: Extract<Scene, { kind: 'area' }> | null = null
  let limit: Extract<Scene, { kind: 'limit' }> | null = null
  const store: ExplorerStore = createExplorerState(steps[0].scene.expression)

  root.innerHTML = `
    <div class="explorer-grid learn">
      <section class="panel ex-input" aria-labelledby="learn-heading">
        <label class="explorer-label" for="learn-lesson">Lesson</label>
        <select id="learn-lesson" class="value-box">${concepts.map((c, i) => `<option value="${i}">${c.title}</option>`).join('')}</select>
        <button type="button" id="learn-reset-progress" class="view-btn">Reset progress</button>
        <p id="learn-prereq" class="explorer-hint" hidden></p>
        <p id="learn-progress" class="explorer-label"></p>
        <p id="learn-live" class="sr-only" role="status" aria-live="polite"></p>
        <h3 id="learn-heading" tabindex="-1"></h3>
        <div id="learn-body"></div>
        <ul id="learn-extras" class="explorer-related"></ul>
        <form id="learn-practice" class="learn-practice" hidden>
          <p id="learn-practice-progress" class="explorer-label"></p>
          <label class="explorer-label" for="learn-answer" id="learn-prompt">Your answer</label>
          <input id="learn-answer" class="value-box" type="text" inputmode="decimal" autocomplete="off" aria-describedby="learn-feedback">
          <div class="learn-nav" id="learn-practice-buttons">
            <button type="submit" id="learn-check" class="view-btn">Check my answer</button>
            <button type="button" id="learn-noslope" class="view-btn">No slope here</button>
            <button type="button" id="learn-reveal" class="view-btn">Show answer</button>
          </div>
          <p id="learn-feedback" class="explorer-hint" role="status" aria-live="polite"></p>
          <button type="button" id="learn-practice-next" class="view-btn" hidden>Next exercise</button>
          <p id="learn-score" class="explorer-label" tabindex="-1" hidden></p>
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

  // The practice step: one exercise at a time, MAX_TRIES tries each (state in practice.ts).
  let round: PracticeState = startPractice(concept)

  function showPractice(focus: 'input' | 'next' | 'score' | null = null): void {
    const done = round.phase === 'done'
    const answered = round.phase === 'answered'
    const e = concept.exercises[Math.min(round.index, concept.exercises.length - 1)]
    // The graph shows the exercise, so the learner can look at the curve while answering.
    setScene(sceneOfExercise(e))
    render()
    q('#learn-practice-progress').textContent = done ? 'Practice finished' : `Exercise ${round.index + 1} of ${concept.exercises.length}. Try ${Math.min(round.tries + 1, MAX_TRIES)} of ${MAX_TRIES}.`
    q('#learn-prompt').textContent = done ? 'Your answer' : e.prompt
    const input = q<HTMLInputElement>('#learn-answer')
    input.disabled = answered || done
    for (const id of ['#learn-check', '#learn-noslope', '#learn-reveal']) q<HTMLButtonElement>(id).disabled = answered || done
    q('#learn-practice-buttons').hidden = done
    const noButton = q<HTMLButtonElement>('#learn-noslope')
    noButton.hidden = e.kind === 'area' || e.kind === 'optimum'
    noButton.textContent = e.kind === 'limit' ? 'No limit here' : 'No slope here'
    input.hidden = done
    q('#learn-prompt').hidden = done
    q('#learn-feedback').textContent = round.feedback
    const nextBtn = q<HTMLButtonElement>('#learn-practice-next')
    nextBtn.hidden = !answered
    nextBtn.textContent = round.index + 1 >= concept.exercises.length ? 'See my score' : 'Next exercise'
    const scoreEl = q('#learn-score')
    scoreEl.hidden = !done
    scoreEl.textContent = done ? scoreLine(round) : ''
    if (focus === 'input') input.focus()
    if (focus === 'next') nextBtn.focus()
    if (focus === 'score') scoreEl.focus()
  }

  // The ticks and scores in the lesson picker, and the note about lessons to do first.
  function showProgress(): void {
    const options = q<HTMLSelectElement>('#learn-lesson').options
    concepts.forEach((c, i) => { options[i].textContent = lessonLabel(c, progress) })
    const missing = missingPrerequisites(concept, concepts, progress)[0]
    const note = q('#learn-prereq')
    note.hidden = !missing
    note.replaceChildren()
    if (!missing) return
    note.textContent = `This lesson builds on ${missing.topic ?? missing.title}, which you have not finished yet. You can continue, or `
    const i = concepts.indexOf(missing)
    const link = Object.assign(document.createElement('button'), { type: 'button', className: 'link-btn', textContent: `open ${missing.title}` })
    link.addEventListener('click', () => pick(i))
    note.append(link, ' first.')
  }

  // Right-drag moves the graph. The shift is forgotten when the scene changes.
  let base: View = DEFAULT_VIEW
  let shift = { x: 0, y: 0 }
  const shown = (v: View): View => ({ ...v, cx: v.cx + shift.x, cy: v.cy + shift.y })
  attachRightPan(canvas, () => shown(base), (v) => {
    shift = { x: v.cx - base.cx, y: v.cy - base.cy }
    render()
  })

  attachExpand(canvas, () => render())

  function setScene(scene: Scene): void {
    shift = { x: 0, y: 0 }
    store.setExpression(scene.expression)
    area = scene.kind === 'area' ? scene : null
    limit = scene.kind === 'limit' ? scene : null
    slopeScene = scene.kind === 'slope' ? scene : null
    if (scene.kind === 'slope') store.setSelectedX(scene.x)
  }

  function show(i: number, moveFocus: boolean): void {
    index = Math.min(steps.length - 1, Math.max(0, i))
    const step = steps[index]
    setScene(step.scene)
    showProgress()
    q('#learn-progress').textContent = `Step ${index + 1} of ${steps.length}`
    q('#learn-heading').textContent = step.heading
    q('#learn-live').textContent = describeStep(index, steps.length, step.heading)
    q('#learn-body').replaceChildren(...step.paragraphs.map((t) => Object.assign(document.createElement('p'), { textContent: t })))
    q('#learn-extras').replaceChildren(...step.extras.map((t) => Object.assign(document.createElement('li'), { textContent: t })))
    q<HTMLFormElement>('#learn-practice').hidden = step.exerciseIndex === null
    if (step.exerciseIndex !== null) {
      round = startPractice(concept)
      q<HTMLInputElement>('#learn-answer').value = ''
      showPractice()
    }
    q<HTMLButtonElement>('#learn-back').disabled = index === 0
    q<HTMLButtonElement>('#learn-next').disabled = index === steps.length - 1
    render()
    if (moveFocus) q('#learn-heading').focus()
  }

  function renderArea(a: Extract<Scene, { kind: 'area' }>): void {
    const c = colors()
    const model = integrationModel({ text: a.expression, a: a.a, b: a.b, n: a.n, rule: a.rule })
    q('#learn-f').textContent = `f(x) = ${a.expression}`
    q('#learn-slope').textContent = model.ok ? model.sumText : model.message
    q('#learn-tangent').textContent = model.ok ? model.exactText : ''
    const curves: Curve[] = model.ok ? [{ fn: model.fn, color: c.f, width: 3 }] : []
    base = DEFAULT_VIEW
    const view = shown(base)
    drawGraph(canvas, curves, c.graph, [], view)
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (model.ok && w > 0 && h > 0) paintRects(canvas.getContext('2d')!, model.rects, view, w, h, c.tangent, c.tangent)
    canvas.setAttribute('aria-label', model.ok ? model.description : 'Graph for this step')
  }

  // The curve near a, a square marker one step to each side, and a ring where the sides agree but f has no value.
  function renderLimit(l: Extract<Scene, { kind: 'limit' }>): void {
    const c = colors()
    const f = parseFunction(l.expression)
    if (!f.ok) return
    const r = limitAt(f.fn, l.a)
    const lines = describeLimit(r, l.a)
    base = { cx: l.a, cy: 0, half: 4 }
    const view = shown(base)
    const points: Point[] = [l.a - 0.5, l.a + 0.5].filter((x) => Number.isFinite(f.fn(x))).map((x) => ({ x, y: f.fn(x), color: c.tangent, shape: 'square', small: true }))
    if ((r.status === 'hole' || r.status === 'differs') && r.value !== null) points.push({ x: l.a, y: r.value, color: c.tangent, hollow: true, label: 'hole' })
    q('#learn-f').textContent = `f(x) = ${l.expression}, near x = ${l.a}`
    q('#learn-slope').textContent = lines[0]
    q('#learn-tangent').textContent = lines.slice(1).join(' ')
    drawGraph(canvas, [{ fn: f.fn, color: c.f, width: 3 }], c.graph, points, view)
    canvas.setAttribute('aria-label', `Graph of f(x) = ${l.expression}. ${lines.join(' ')}`)
  }

  function render(): void {
    if (area) return renderArea(area)
    if (limit) return renderLimit(limit)
    const s = store.getState()
    const m = viewModel(s, 'slope')
    const spec = drawSpec(s)
    const c = colors()
    q('#learn-f').textContent = m.functionTitle
    q('#learn-slope').hidden = false
    q('#learn-slope').textContent = `Slope at x = ${m.readout.x}: ${m.readout.slope}`
    q('#learn-tangent').textContent = m.readout.tangent ? `Tangent line: ${m.readout.tangent}` : ''
    const curves: Curve[] = [{ fn: spec.top.curve, color: c.f, width: 3 }]
    if (spec.top.tangent) curves.push({ fn: spec.top.tangent, color: c.tangent, width: 2.5, dashed: true })
    const points: Point[] = spec.top.point ? [{ ...spec.top.point, color: c.tangent, shape: 'circle' }] : []
    base = slopeScene?.window ?? DEFAULT_VIEW
    const view = shown(base)
    let label = m.topLabel
    if (slopeScene?.keys && s.fn) {
      // The turning points in view, so the best value is visible. On the practice step they are not marked.
      const practising = steps[index].exerciseIndex !== null
      const turning = practising ? [] : keyPoints(s.fn, s.derivativeFn, null, view.cx - view.half, view.cx + view.half).filter((p) => p.kind === 'maximum' || p.kind === 'minimum')
      for (const p of turning) points.push({ x: p.x, y: p.y, color: c.f, label: KEY_SHORT[p.kind], small: true })
      label += turning.map((p) => ` ${p.kind} at x = ${Number(p.x.toPrecision(4))}.`).join('')
    }
    drawGraph(canvas, curves, c.graph, points, view)
    canvas.setAttribute('aria-label', label)
  }

  function pick(i: number): void {
    concept = concepts[i]
    steps = lessonSteps(concept)
    q<HTMLSelectElement>('#learn-lesson').value = String(i)
    show(0, true)
  }
  q<HTMLSelectElement>('#learn-lesson').addEventListener('change', () => pick(Number(q<HTMLSelectElement>('#learn-lesson').value)))
  q('#learn-next').addEventListener('click', () => show(index + 1, true))
  q('#learn-back').addEventListener('click', () => show(index - 1, true))
  root.addEventListener('keydown', (e) => {
    if (!e.altKey || e.ctrlKey || e.metaKey) return
    if (e.key === 'ArrowRight') { e.preventDefault(); show(index + 1, true) }
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(index - 1, true) }
  })
  const afterAnswer = () => showPractice(round.phase === 'answered' ? 'next' : 'input')
  q<HTMLFormElement>('#learn-practice').addEventListener('submit', (e) => {
    e.preventDefault()
    round = submit(concept, round, q<HTMLInputElement>('#learn-answer').value)
    afterAnswer()
  })
  q('#learn-noslope').addEventListener('click', () => {
    round = submit(concept, round, NO_SLOPE)
    afterAnswer()
  })
  q('#learn-reveal').addEventListener('click', () => {
    round = reveal(concept, round)
    afterAnswer()
  })
  q('#learn-practice-next').addEventListener('click', () => {
    round = next(concept, round)
    if (round.phase === 'done') {
      progress = finishLesson(progress, concept.id, score(round), round.results.length)
      saveProgressRecord(storage, progress)
      showProgress()
    }
    q<HTMLInputElement>('#learn-answer').value = ''
    showPractice(round.phase === 'done' ? 'score' : 'input')
  })
  // Reset asks once more on the same button.
  const resetButton = q<HTMLButtonElement>('#learn-reset-progress')
  let sure = false
  const calm = () => {
    sure = false
    resetButton.textContent = 'Reset progress'
  }
  resetButton.addEventListener('click', () => {
    if (!sure) {
      sure = true
      resetButton.textContent = 'Really reset? Press again'
      return
    }
    progress = {}
    saveProgressRecord(storage, progress)
    calm()
    showProgress()
    q('#learn-live').textContent = 'Progress reset.'
  })
  resetButton.addEventListener('blur', calm)
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => render())
  observer?.observe(canvas)
  show(0, false)
  return { render, step: () => index, goTo: (i: number) => show(i, true) }
}
