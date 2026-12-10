// main.ts: builds the page and connects sliders, dropdown, graph and quiz.
import './style.css'
import { drawGraph } from './graph.ts'
import { createSliders, DEFAULTS, type Params } from './sliders.ts'
import { FUNCTIONS, transform, equationText, describeGraph } from './maths.ts'
import { createQuiz } from './quiz.ts'

// Page layout. The sliders are added into #sliders by createSliders().
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <h1>Shape Shifter</h1>
  <p class="formula">y = a·f(b(x − c)) + d</p>
  <div class="sim">
    <canvas id="graph" role="img" aria-label="Graph of the function. A text description is under the equation."></canvas>
    <div class="controls">
      <label class="slider">
        <span>f(x)</span>
        <select id="fn">
          ${Object.entries(FUNCTIONS)
            .map(([key, f]) => `<option value="${key}">${f.label}</option>`)
            .join('')}
        </select>
      </label>
      <div id="sliders"></div>
      <p id="equation" class="equation"></p>
      <p id="description" class="description" aria-live="polite"></p>
      <button id="reset" type="button">Reset</button>
      <button id="hint-btn" type="button">Hint</button>
      <p id="hint" class="hint" aria-live="polite"></p>
    </div>
  </div>
  <section id="quiz" class="quiz" aria-labelledby="quiz-title"></section>
`

const canvas = document.querySelector<HTMLCanvasElement>('#graph')!
const select = document.querySelector<HTMLSelectElement>('#fn')!
const equation = document.querySelector<HTMLParagraphElement>('#equation')!
const description = document.querySelector<HTMLParagraphElement>('#description')!

let params: Params = { ...DEFAULTS }

// Redraws everything from the current dropdown and slider values.
// In free play the dashed line is the original f. In the quiz it is the target.
function render(): void {
  const f = FUNCTIONS[select.value].fn
  const mine = { fn: transform(f, params), color: '#9333ea', width: 3 }
  const question = quiz.target()
  drawGraph(
    canvas,
    question
      ? [mine, { fn: transform(f, question.target), color: '#c2410c', width: 2.5, dashed: true }]
      : [{ fn: f, color: '#6b7280', width: 1.5, dashed: true }, mine],
  )
  equation.textContent = equationText(select.value, params)
}

// Tells screen readers what the graph looks like now.
// Called on release, not while dragging, so it does not talk non-stop.
function announce(): void {
  description.textContent = describeGraph(select.value, params)
}

const sliders = createSliders(document.querySelector('#sliders')!, (p) => {
  params = p
  render()
})

// 'change' fires when a slider is released (or after each arrow key press).
document.querySelector('#sliders')!.addEventListener('change', announce)
select.addEventListener('change', () => {
  render()
  announce()
})
document.querySelector('#reset')!.addEventListener('click', () => {
  sliders.reset()
  announce()
})
window.addEventListener('resize', render) // canvas size changes, so redraw

// The quiz sets the function, locks the dropdown and starts from f(x).
const quiz = createQuiz(document.querySelector('#quiz')!, {
  params: () => params,
  show: (question) => {
    if (question) select.value = question.f
    select.disabled = question !== null // f is part of the question
    sliders.reset() // redraws
    announce()
  },
})

render()
announce()

// --- Hint button ---
const hintButton = document.querySelector<HTMLButtonElement>('#hint-btn')!
const hint = document.querySelector<HTMLParagraphElement>('#hint')!

// Shown if the server cannot be reached at all (offline, or `npm run dev`).
const OFFLINE_HINT = 'Hint not available right now. Move one slider at a time and compare with the dashed line.'

// The current question's target, or undefined in free play.
// JSON.stringify leaves out undefined fields, so free play sends no target.
function targetForHint() {
  const question = quiz.target()
  return question ? { f: question.f, ...question.target } : undefined
}

hintButton.addEventListener('click', async () => {
  hintButton.disabled = true
  hint.textContent = 'Thinking…'
  try {
    // Wrong answers on the current quiz question (0 in free play). The server allows at most 20.
    const wrongAnswers = Math.min(quiz.wrongAnswers(), 20)
    // Send only the function name and numbers. The server adds the prompt.
    const response = await fetch('/api/hint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // During the activity, also send the target so the hint can compare the two.
      body: JSON.stringify({ f: select.value, ...params, wrongAnswers, target: targetForHint() }),
      signal: AbortSignal.timeout(13000), // server waits 10 s for Gemini, plus margin
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data: { text: string; source: 'gemini' | 'fallback' } = await response.json()
    hint.textContent = (data.source === 'gemini' ? 'AI tutor: ' : 'Hint: ') + data.text
  } catch {
    hint.textContent = OFFLINE_HINT
  } finally {
    hintButton.disabled = false
  }
})
