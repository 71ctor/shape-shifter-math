// main.ts: builds the page (concept library, Simulation 1, Simulation 2) and connects the parts.
import './style.css'
import { drawGraph, attachViewControls, type GraphColors } from './graph.ts'
import { prettifyPowers } from './prettify.ts'
import { createSliders, DEFAULTS, type Params } from './sliders.ts'
import { FUNCTIONS, transform, equationText, describeGraph } from './maths.ts'
import { createQuiz } from './quiz.ts'
import { setupThemeToggle } from './theme.ts'
import { createHintClient, hintKey, shouldAutoHint, COOLDOWN_MS, type HintRequest, type HintReply } from './hints.ts'
import { createKnowledgeCheck, savedScore, SIMS, CHECK_SET_SIZE } from './check.ts'
import { createSlopeSim } from './slope.ts'
import { createGraphLab } from './lab/ui.ts'
import { createExplorer } from './explorer/view.ts'
import { createIntegration } from './explorer/integration.ts'
import { createLearn } from './explorer/learn.ts'
import { CONCEPTS } from './content/index.ts'
import { encodeShare, decodeShare, isExplorerHash, createThrottle } from './explorer/share.ts'
import { storage } from './storage.ts'

// Explore has four modes. They are separate screens, so each one links to the others.
const MODE_TABS = `<nav class="mode-tabs" aria-label="Explore modes">
      <a href="#explorer">Derivative</a>
      <a href="#integration">Area</a>
      <a href="#transform">Transform</a>
      <a href="#slope">Slope</a>
    </nav>`

// Page layout. The sliders are added into #sliders by createSliders().
document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <a class="skip-link" href="#main" id="skip-link">Skip to main content</a>
  <header class="site-head">
    <h1><a href="#library"><img class="logo-mark" src="/logo-mark.svg" alt="" width="40" height="40">Shape Shifter</a></h1>
    <p class="tagline">Change the numbers, watch the graph, learn why.</p>
    <nav class="site-nav" aria-label="Main">
      <a href="#explorer">Explore</a>
      <a href="#learn">Learn</a>
      <a href="#practice">Practice</a>
      <a href="#lab">Graph Lab</a>
    </nav>
    <button id="theme-toggle" class="theme-toggle" type="button" aria-label="Dark mode" title="Dark mode" aria-pressed="false"></button>
  </header>
  <main id="main" tabindex="-1">
  <section id="view-library" class="view" aria-labelledby="library-title">
    <h2 id="library-title" class="view-title" tabindex="-1">Start here</h2>
    <section class="start-card panel" aria-labelledby="start-title">
      <h3 id="start-title">Explorer: see what a derivative really is</h3>
      <p>Type a function. Drag a point along it. Watch the tangent line, the slope and the derivative graph move together.</p>
      <a class="button primary" href="#explorer">Open the Explorer</a>
    </section>
    <h3 class="explorer-h">Next steps</h3>
    <ul class="cards">
      <li class="card panel">
        <h4>Learn step by step</h4>
        <p class="card-meta"><span class="level">Guided</span></p>
        <p>Short lessons on limits, area and optimisation, with a graph for each step.</p>
        <a class="button primary" href="#learn">Open Learn</a>
      </li>
      <li class="card panel">
        <h4>Transform a function</h4>
        <p class="card-meta"><span class="level">Beginner</span></p>
        <p>Move a, b, c and d to stretch, flip and shift a graph. Includes a match the graph activity.</p>
        <p class="card-score" id="score-transform"></p>
        <a class="button primary" href="#transform">Open Transform</a> <a href="#practice">Practice</a>
      </li>
      <li class="card panel">
        <h4>Slope of a curve</h4>
        <p class="card-meta"><span class="level">Intermediate</span></p>
        <p>Move a point along a curve and see the slope change, and why.</p>
        <p class="card-score" id="score-slope"></p>
        <a class="button primary" href="#slope">Open Slope</a>
      </li>
      <li class="card panel">
        <h4>Graph Lab</h4>
        <p class="card-meta"><span class="level">Open sandbox</span></p>
        <p>Type your own formulas and see them drawn at once.</p>
        <a class="button primary" href="#lab">Open Graph Lab</a>
      </li>
    </ul>
  </section>

  <section id="view-transform" class="view" aria-labelledby="transform-title" hidden>
    <h2 id="transform-title" class="view-title" tabindex="-1">Transform a function <span class="level">Beginner</span></h2>
    ${MODE_TABS}
  <div class="layout">
    <div class="graph-panel">
      <canvas id="graph" role="img" aria-label="Graph of the function. A text description is under the equation. Drag with the right mouse button or use the arrow keys to move the view, plus and minus to zoom."></canvas>
      <div class="graph-foot">
        <ul class="legend">
          <li><span class="swatch swatch-mine" aria-hidden="true"></span>Your graph</li>
          <li><span class="swatch swatch-start" aria-hidden="true"></span>Starting graph f(x)</li>
          <li><span class="swatch swatch-target" aria-hidden="true"></span>Target in the activity</li>
        </ul>
        <div class="view-controls" id="graph-view" role="group" aria-label="Graph view"></div>
      </div>
    </div>
    <section class="controls panel" aria-label="Graph controls">
      <p class="formula">y = a·f(b(x − c)) + d</p>
      <p id="equation" class="equation"></p>
      <p id="description" class="description" aria-live="polite"></p>
      <label class="slider">
        <span>f(x)</span>
        <select id="fn">
          ${Object.entries(FUNCTIONS)
            .map(([key, f]) => `<option value="${key}">${f.label}</option>`)
            .join('')}
        </select>
      </label>
      <div id="sliders"></div>
      <div class="actions">
        <button id="reset" type="button">Reset</button>
        <button id="hint-btn" type="button" class="primary">Hint</button>
      </div>
      <div id="hint-box" class="hint-box" hidden>
        <p id="hint" class="hint" aria-live="polite">
          <span id="hint-text"></span>
          <span id="hint-stale" class="hint-stale" hidden>Values changed. Ask again for a new tip.</span>
        </p>
        <button id="hint-hide" class="hint-hide" type="button" aria-label="Hide hint"><span aria-hidden="true">×</span></button>
      </div>
    </section>
    <section id="quiz" class="quiz" aria-labelledby="quiz-title"></section>
  </div>
    <p class="practice-link"><a href="#practice">Test yourself: open Practice</a></p>
  </section>

  <section id="view-slope" class="view" aria-labelledby="slope-title" hidden>
    <h2 id="slope-title" class="view-title" tabindex="-1">Slope of a curve <span class="level">Intermediate</span></h2>
    ${MODE_TABS}
    <div class="layout" id="slope-sim"></div>
    <p class="practice-link"><a href="#practice">Test yourself: open Practice</a></p>
  </section>
  <section id="view-lab" class="view" aria-labelledby="lab-title" hidden>
    <h2 id="lab-title" class="view-title" tabindex="-1">Graph Lab <span class="level">Open sandbox</span></h2>
    <div class="lab" id="graph-lab"></div>
  </section>
  <section id="view-explorer" class="view" aria-labelledby="explorer-title" hidden>
    <h2 id="explorer-title" class="view-title" tabindex="-1">Explorer <span class="level">Derivatives</span></h2>
    ${MODE_TABS}
    <div id="explorer"></div>
  </section>
  <section id="view-integration" class="view" aria-labelledby="integration-title" hidden>
    <h2 id="integration-title" class="view-title" tabindex="-1">Integration <span class="level">Area under a curve</span></h2>
    ${MODE_TABS}
    <div id="integration"></div>
  </section>
  <section id="view-learn" class="view" aria-labelledby="learn-title" hidden>
    <h2 id="learn-title" class="view-title" tabindex="-1">Learn <span class="level">Step by step</span></h2>
    <div id="learn"></div>
  </section>
  <section id="view-practice" class="view" aria-labelledby="practice-title" hidden>
    <h2 id="practice-title" class="view-title" tabindex="-1">Practice <span class="level">Predict, then check</span></h2>
    <p class="practice-intro">Predict first, then check. Pick a topic. Press "Show me" on a question to see it in the simulation.</p>
    <h3 class="explorer-h">Transform a function</h3>
    <section id="kc-transform" class="kc panel" aria-labelledby="kc-transform-title"></section>
    <h3 class="explorer-h">Slope of a curve</h3>
    <section id="kc-slope" class="kc panel" aria-labelledby="kc-slope-title"></section>
  </section>
  <section id="view-about" class="view about" aria-labelledby="about-title" hidden>
    <h2 id="about-title" class="view-title" tabindex="-1">About Shape Shifter</h2>
    <section class="panel about-card">
      <h3 class="explorer-h">What this is</h3>
      <p>Shape Shifter helps you see how maths works. You change a number or move a point and the graph moves with you. It is made for anyone who wants to learn maths, and it works best when you can see the idea.</p>
      <h3 class="explorer-h">How to start</h3>
      <ol>
        <li>Open <a href="#explorer">Explore</a> and type a function such as x^2.</li>
        <li>Drag the point along the curve. Watch the tangent line, the slope and the derivative graph.</li>
        <li>Read the explanation, then try <a href="#learn">Learn</a> and <a href="#practice">Practice</a>.</li>
      </ol>
      <h3 class="explorer-h">Privacy</h3>
      <p>We do not ask you to sign in and we do not collect personal data. Your scores, saved experiments and theme stay in your own browser. The optional Hint button sends only maths numbers, such as the sliders, to an AI service. It never sends your name or anything you type in free text.</p>
      <h3 class="explorer-h">Limits</h3>
      <p>The maths is exact where we can make it exact. When we cannot, the site says so. Known limits are listed in the project notes on GitHub.</p>
      <p><a href="https://github.com/71ctor/shape-shifter-math">See the code on GitHub</a></p>
    </section>
  </section>
  </main>
  <footer class="site-foot"><a href="#about">About and privacy</a></footer>
`

const canvas = document.querySelector<HTMLCanvasElement>('#graph')!
const select = document.querySelector<HTMLSelectElement>('#fn')!
const equation = document.querySelector<HTMLParagraphElement>('#equation')!
const description = document.querySelector<HTMLParagraphElement>('#description')!
const hintButton = document.querySelector<HTMLButtonElement>('#hint-btn')!
const hintBox = document.querySelector<HTMLParagraphElement>('#hint')!
const hintText = document.querySelector<HTMLSpanElement>('#hint-text')!
const hintStale = document.querySelector<HTMLSpanElement>('#hint-stale')!
const hintBoxFrame = document.querySelector<HTMLDivElement>('#hint-box')! // hint text plus the × button

// The values the hint on screen was made for (null = no hint yet).
let shownKey: string | null = null

let params: Params = { ...DEFAULTS }

// Canvas colours come from CSS variables, so the graph follows the theme.
// Read once per theme change, not on every slider move.
function readColors(): { graph: GraphColors; mine: string; start: string; target: string } {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string) => css.getPropertyValue(name).trim()
  return {
    graph: { background: v('--canvas-bg'), grid: v('--canvas-grid'), axis: v('--canvas-axis'), label: v('--canvas-label') },
    mine: v('--curve-mine'),
    start: v('--curve-start'),
    target: v('--curve-target'),
  }
}
let colors = readColors()

// Zoom buttons, mouse wheel, drag to pan and keys for the main graph.
const graphView = attachViewControls(canvas, document.querySelector('#graph-view')!, () => render())

// Redraws everything from the current dropdown and slider values.
// In free play the dashed line is the original f. In the quiz it is the target.
function render(): void {
  const f = FUNCTIONS[select.value].fn
  const mine = { fn: transform(f, params), color: colors.mine, width: 3 }
  const question = quiz.target()
  drawGraph(
    canvas,
    question
      ? [mine, { fn: transform(f, question.target), color: colors.target, width: 2.5, dashed: true }]
      : [{ fn: f, color: colors.start, width: 1.5, dashed: true }, mine],
    colors.graph,
    [],
    graphView.view(),
  )
  equation.textContent = equationText(select.value, params)
  // The CSS uses the length to shrink long equations so they stay on one line.
  equation.style.setProperty('--chars', String(equation.textContent.length))
  markStaleHint()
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
window.addEventListener('resize', () => {
  render() // canvas size changes, so redraw
  slope.render()
  lab.render()
})

// The quiz sets the function, locks the dropdown and starts from f(x).
const quiz = createQuiz(document.querySelector('#quiz')!, {
  params: () => params,
  show: (question) => {
    if (question) select.value = question.f
    select.disabled = question !== null // f is part of the question
    sliders.reset() // redraws
    announce()
  },
  onCheck: (correct, wrongAnswers) => {
    markStaleHint() // the wrong-answer count is part of the hint request
    if (shouldAutoHint(correct, wrongAnswers)) void showHint(true) // once, after the 2nd wrong Check
  },
})

// --- Explorer ---
const explorer = createExplorer(document.querySelector('#explorer')!, () => {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string) => css.getPropertyValue(name).trim()
  return { graph: colors.graph, f: v('--curve-mine'), tangent: v('--curve-target'), derivative: v('--curve-start') }
})

// --- Integration ---
const integration = createIntegration(document.querySelector('#integration')!, () => {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string) => css.getPropertyValue(name).trim()
  return { graph: colors.graph, f: v('--curve-mine'), area: v('--curve-start') }
})

// --- Learn ---
const learn = createLearn(document.querySelector('#learn')!, CONCEPTS, () => {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string) => css.getPropertyValue(name).trim()
  return { graph: colors.graph, f: v('--curve-mine'), tangent: v('--curve-target') }
})

// Sets light or dark (device setting first, then the saved choice) and redraws.
// --- Simulation 2 and the knowledge checks ---
const slope = createSlopeSim(document.querySelector('#slope-sim')!, () => colors)

// "Show me" for Simulation 1: set f and the four sliders. Not while the match
// activity runs, because the activity locks f to its own question.
createKnowledgeCheck(document.querySelector('#kc-transform')!, 'transform', (demo) => {
  if (quiz.target() !== null || !demo.params) return false
  select.value = demo.f
  sliders.setValues(demo.params) // redraws
  announce()
  showView('transform') // the simulation lives on its own page
  canvas.scrollIntoView({ block: 'center' })
  return true
})
createKnowledgeCheck(document.querySelector('#kc-slope')!, 'slope', (demo) => {
  showView('slope')
  slope.show(demo.f, demo.x ?? 0)
  document.querySelector('#slope-graph')!.scrollIntoView({ block: 'center' })
  return true
})

// --- Graph Lab ---
const lab = createGraphLab(
  document.querySelector('#graph-lab')!,
  () => colors.graph,
  () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
)

// Sets light or dark (device setting first, then the saved choice) and redraws.
setupThemeToggle(document.querySelector('#theme-toggle')!, () => {
  colors = readColors()
  render()
  slope.render()
  lab.render()
  explorer.render()
  integration.render()
  learn.render()
})
announce()

// --- Concept library and moving between screens ---
// The address ends in #library, #transform or #slope, so Back works and links can be shared.
const VIEWS = ['library', 'transform', 'slope', 'lab', 'explorer', 'integration', 'learn', 'practice', 'about'] as const
type View = (typeof VIEWS)[number]

function updateCards(): void {
  for (const sim of SIMS) {
    const { score, answered } = savedScore(storage, sim)
    document.querySelector(`#score-${sim}`)!.textContent =
      answered === 0 ? 'Knowledge check: not started' : `Knowledge check: ${score} of ${CHECK_SET_SIZE} right`
  }
}

// Opens a screen from code (used by "Show me" on the Practice page). The hash change draws it.
function showView(view: View): void {
  if (location.hash.slice(1).split('?')[0] === view) return
  history.replaceState(null, '', `#${view}`) // no hashchange event, so focus stays where the learner is. replaceState keeps Back from filling up (tests/explorer-share.test.ts)
  lastHash = location.hash
  route(false)
}

// The skip link must not change the hash, because the hash picks the page.
document.querySelector<HTMLAnchorElement>('#skip-link')!.addEventListener('click', (e) => {
  e.preventDefault()
  document.querySelector<HTMLElement>('#main')!.focus()
})

function route(moveFocus: boolean): void {
  const name = location.hash.slice(1).split('?')[0]
  const view: View = (VIEWS as readonly string[]).includes(name) ? (name as View) : 'library'
  for (const v of VIEWS) document.querySelector<HTMLElement>(`#view-${v}`)!.hidden = v !== view
  const navTarget = ['integration', 'transform', 'slope'].includes(view) ? 'explorer' : view
  document.querySelectorAll<HTMLAnchorElement>('.site-nav a').forEach((link) => {
    if (link.hash === `#${navTarget}`) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  })
  document.querySelectorAll<HTMLAnchorElement>('.mode-tabs a').forEach((link) => {
    if (link.hash === `#${view}`) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  })
  // Canvases have no size while hidden, so draw them when their screen opens.
  if (view === 'transform') render()
  if (view === 'slope') slope.render()
  if (view === 'lab') lab.render()
  if (view === 'explorer') explorer.render()
  if (view === 'integration') integration.render()
  if (view === 'learn') learn.render()
  if (view === 'library') updateCards()
  // Move focus to the new screen's heading, so keyboard and screen reader users start there.
  if (moveFocus) document.querySelector<HTMLElement>(`#view-${view} .view-title`)!.focus()
}

// The Explorer link: #explorer?f=x%5E2&x=3. It is read on load and when a link is pasted into this tab, and
// written (with replaceState, at most 3 times a second) while the Explorer changes. It holds maths state only.
// `lastHash` is the last address this code wrote or read. If the address is something else (a link was just pasted),
// a late write must not overwrite it.
let lastHash = location.hash
const writeShare = createThrottle(() => {
  if (!location.hash.startsWith('#explorer') || location.hash !== lastHash) return
  history.replaceState(null, '', '#' + encodeShare(explorer.getShare()))
  lastHash = location.hash
}, 333)
let applying = false
function applyHash(): void {
  if (!isExplorerHash(location.hash)) return
  const share = decodeShare(location.hash)
  if (Object.keys(share).length === 0) return // plain #explorer or a broken link: keep what is there
  applying = true
  try { explorer.applyShare(share) } finally { applying = false }
}
explorer.onShare(() => { if (!applying && location.hash.startsWith('#explorer')) writeShare() })
window.addEventListener('hashchange', () => { applyHash(); lastHash = location.hash; route(true) })
applyHash()
if (isExplorerHash(location.hash) && !location.hash.startsWith('#explorer')) history.replaceState(null, '', '#explorer?' + location.hash.slice(1))
lastHash = location.hash
route(false)

// --- Hint ---
// The AI is called only when the student presses Hint, or once by itself after
// the 2nd wrong Check on a question. Rules live in hints.ts.

// Shown if the server cannot be reached at all (offline, or `npm run dev`).
const OFFLINE_HINT = 'Hint not available right now. Move one slider at a time and compare with the dashed line.'

// The current question's target, or undefined in free play.
// JSON.stringify leaves out undefined fields, so free play sends no target.
function targetForHint() {
  const question = quiz.target()
  return question ? { f: question.f, ...question.target } : undefined
}

// What we would send right now: function, values, wrong answers and target.
function currentRequest(): HintRequest {
  // Wrong answers on the current quiz question (0 in free play). The server allows at most 20.
  const wrongAnswers = Math.min(quiz.wrongAnswers(), 20)
  return { f: select.value, ...params, wrongAnswers, target: targetForHint() }
}

// The real network call. hints.ts only runs it when a call is allowed.
async function fetchHint(request: HintRequest): Promise<HintReply> {
  hintBoxFrame.hidden = false
  hintText.textContent = 'Thinking…'
  hintBox.classList.remove('stale')
  hintStale.hidden = true
  restHintButton()
  try {
    const response = await fetch('/api/hint', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request), // only the function name and numbers
      signal: AbortSignal.timeout(13000), // server waits 10 s for Gemini, plus margin
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    return await response.json()
  } catch {
    return { text: OFFLINE_HINT, source: 'offline' }
  }
}

const hints = createHintClient(fetchHint)

// After a call the button rests for 3 seconds. aria-disabled, not disabled,
// so keyboard focus stays on the button.
function restHintButton(): void {
  hintButton.setAttribute('aria-disabled', 'true')
  setTimeout(() => hintButton.setAttribute('aria-disabled', 'false'), COOLDOWN_MS)
}

// Asks for a hint (or takes the cached one) and shows it.
// Said without the AI when the question is already solved or the curve matches.
const MATCHED_MESSAGES = {
  solved: "You've matched it! Press Next or pick another question for the next challenge.",
  matches: 'Your curve matches the target! Press Check to score it.',
}

async function showHint(auto = false): Promise<void> {
  const request = currentRequest()

  // Nothing left to hint, so no /api/hint call.
  const state = quiz.matchState()
  if (state === 'solved' || state === 'matches') {
    hintBoxFrame.hidden = false
    hintText.textContent = MATCHED_MESSAGES[state]
    shownKey = hintKey(request)
    markStaleHint()
    return
  }

  const result = await hints.ask(request, auto)
  if (!result) return // resting, and nothing cached for these values
  const { reply } = result
  const prefix = reply.source === 'gemini' ? 'AI tutor: ' : reply.source === 'fallback' ? 'Hint: ' : ''
  hintBoxFrame.hidden = false // shows a hidden hint again; from the cache this costs no API call
  hintText.textContent = prefix + reply.text
  shownKey = hintKey(request)
  markStaleHint() // in case the values changed while we waited
}

// When sliders, f or the question change, keep the hint but fade it and say so.
// No API call. Moving back to the same values makes it fresh again.
function markStaleHint(): void {
  if (shownKey === null) return
  const stale = hintKey(currentRequest()) !== shownKey
  hintBox.classList.toggle('stale', stale)
  hintStale.hidden = !stale
}

hintButton.addEventListener('click', () => void showHint())

// × hides the hint. Focus goes back to Hint, because the × button disappears.
document.querySelector('#hint-hide')!.addEventListener('click', () => {
  hintBoxFrame.hidden = true
  hintButton.focus()
})

// Powers in the page text read as x², not x^2.
prettifyPowers(document.querySelector<HTMLElement>('#app')!)
