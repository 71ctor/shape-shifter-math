// main.ts: builds the page and connects sliders, dropdown and graph.
import './style.css'
import { drawGraph, type Fn } from './graph.ts'
import { createSliders, DEFAULTS, type Params } from './sliders.ts'

// The base functions f the student can choose from.
const FUNCTIONS: Record<string, { fn: Fn; label: string }> = {
  square: { fn: (x) => x * x, label: 'x²' },
  sine: { fn: Math.sin, label: 'sin x' },
  abs: { fn: Math.abs, label: '|x|' },
}

// Page layout. The sliders are added into #sliders by createSliders().
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <h1>Shape Shifter</h1>
  <p class="formula">y = a·f(b(x − c)) + d</p>
  <div class="sim">
    <canvas id="graph"></canvas>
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
      <button id="reset" type="button">Reset</button>
      <button id="hint-btn" type="button">Hint</button>
      <p id="hint" class="hint" aria-live="polite"></p>
    </div>
  </div>
`

const canvas = document.querySelector<HTMLCanvasElement>('#graph')!
const select = document.querySelector<HTMLSelectElement>('#fn')!
const equation = document.querySelector<HTMLParagraphElement>('#equation')!

let params: Params = { ...DEFAULTS }

// Redraws everything from the current dropdown and slider values.
function render(): void {
  const f = FUNCTIONS[select.value].fn
  const { a, b, c, d } = params
  drawGraph(canvas, [
    { fn: f, color: '#9ca3af', width: 1.5, dashed: true }, // original f, faint
    { fn: (x) => a * f(b * (x - c)) + d, color: '#9333ea', width: 3 }, // transformed
  ])
  equation.textContent = equationText(select.value, params)
}

const sliders = createSliders(document.querySelector('#sliders')!, (p) => {
  params = p
  render()
})

select.addEventListener('change', render)
document.querySelector('#reset')!.addEventListener('click', sliders.reset)
window.addEventListener('resize', render) // canvas size changes, so redraw
render()

// --- Hint button ---
const hintButton = document.querySelector<HTMLButtonElement>('#hint-btn')!
const hint = document.querySelector<HTMLParagraphElement>('#hint')!

// Number of wrong quiz answers. Stays 0 until quiz.ts counts them.
const wrongAnswers = 0

// Shown if the server cannot be reached at all (offline, or `npm run dev`).
const OFFLINE_HINT = 'Hint not available right now. Move one slider at a time and compare with the dashed line.'

hintButton.addEventListener('click', async () => {
  hintButton.disabled = true
  hint.textContent = 'Thinking…'
  try {
    // Send only the function name and numbers. The server adds the prompt.
    const response = await fetch('/api/hint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ f: select.value, ...params, wrongAnswers }),
      signal: AbortSignal.timeout(8000), // server waits 5 s for Gemini, plus margin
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

// Builds readable text such as "y = 2(x − 1)² + 3" from the values.
function equationText(fname: string, { a, b, c, d }: Params): string {
  const num = (n: number) => String(Math.abs(n)) // sign is written separately

  // Inside of f: b(x − c)
  let inner = c === 0 ? 'x' : c > 0 ? `x − ${num(c)}` : `x + ${num(c)}`
  if (b !== 1) inner = c === 0 ? `${num(b)}x` : `${num(b)}(${inner})`

  // Apply f to the inside.
  let body: string
  if (fname === 'sine') body = inner === 'x' ? 'sin x' : `sin(${inner})`
  else if (fname === 'abs') body = `|${inner}|`
  else body = inner === 'x' ? 'x²' : `(${inner})²`

  // a = 0 flattens the curve, so only d is left.
  if (a === 0) return `y = ${d < 0 ? '−' : ''}${num(d)}`

  // Multiply by a. Hide the number when a is 1 or −1.
  const sign = a < 0 ? '−' : ''
  const space = fname === 'sine' && Math.abs(a) !== 1 ? ' ' : '' // "2 sin x"
  let y = `${sign}${Math.abs(a) === 1 ? '' : num(a)}${space}${body}`

  // Add d.
  if (d > 0) y += ` + ${num(d)}`
  else if (d < 0) y += ` − ${num(d)}`

  return `y = ${y}`
}
