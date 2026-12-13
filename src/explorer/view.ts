// view.ts: the Explorer screen. Two canvases (f on top, f' below), a readout, the
// expression box and the explanation. All numbers come from the state store; this file
// only draws and listens. The drawing itself is done by the helpers in ../graph.ts.
import { attachSuperscriptTyping } from '../lab/superscript.ts'
import { attachViewControls, type GraphColors, type Curve, type Point } from '../graph.ts'
import { attachInspector, type InspectCurve } from '../graph-inspect.ts'
import { createLayeredGraph } from '../graph-layers.ts'
import { createExpressionInput, decideInput, type ParsedFunction } from './input.ts'
import type { ShareState } from './share.ts'
import { limitAt, limitTable, describeLimit, about, STEPS, TABLE_STEPS } from '../engine/limits.ts'
import { taylor, taylorError, MAX_DEGREE, type TaylorResult } from '../engine/taylor.ts'
import { stepPoint, distanceFor, STEP_MS, STEPS_PER_VIEW, type Speed } from './animate.ts'
import { createExperiments, EXPERIMENTS_HTML } from './experiments-view.ts'
import { analyseDomain, type DomainInfo } from '../engine/domain.ts'
import { derivationSteps } from '../engine/steps.ts'
import { keyPoints, describeKeyPoint, KEY_SHORT, type KeyPoint } from '../engine/keypoints.ts'
import { secondDerivative, explainBend, secondTitle } from './second.ts'
import { createCompare, compareAt, compareSentence } from './compare.ts'
import { createExplorerState, type ExplorerStore } from './state.ts'
import { drawSpec, readout, viewModel, functionNotation, mathsHtml } from './readout.ts'
import { formatText, formatTree, escapeHtml as safe } from '../engine/notation.ts'
import { CONCEPTS, getConcept } from '../content/index.ts'
import { DEFAULT_X } from './pointer.ts'
import type { Level } from '../engine/explain.ts'
import { createParamControls } from './params.ts'
import { skipLink } from './skip.ts'
import { createAnnouncer, describeExplorer } from './announce.ts'
import { parseFunction } from '../engine/expression.ts'
import { secantAt, secantText, hFromSlider, type SecantResult } from '../engine/secant.ts'
import { pointerToX, nextX, visibleRange } from './pointer.ts'
import { worldToScreen } from '../graph.ts'

export interface ExplorerColors {
  graph: GraphColors
  f: string // the function
  tangent: string // the tangent line and the point on f
  derivative: string // f' and its marker
}

const X_LIMIT = 100

export function createExplorer(root: HTMLElement, colors: () => ExplorerColors, store: ExplorerStore = createExplorerState('x^2')) {
  root.innerHTML = `
    <div class="explorer-grid">
          <section class="panel ex-input" aria-label="Function input"><div id="explorer-input-box"></div></section>
      <div class="explorer-graphs">
        <section class="graph-panel" aria-labelledby="explorer-f-title">
          <p id="explorer-f-title" class="explorer-graph-title">Function <span class="notation" id="explorer-f-text"></span></p>
          <div class="explorer-canvas-wrap">
            <canvas id="explorer-top" role="img" aria-label="Graph of the function"></canvas>
            <div id="explorer-handle" class="explorer-handle" role="slider" tabindex="0" aria-label="Selected point on f. Arrow keys move it, Shift and arrow move it further, Home resets."></div>
          </div>
        </section>
        <section class="graph-panel" aria-labelledby="explorer-d-title">
          <p id="explorer-d-title" class="explorer-graph-title">Derivative <span class="notation" id="explorer-d-text"></span></p>
          <p class="explorer-plain">Plain text to copy: <code id="explorer-d-plain"></code></p>
          <canvas id="explorer-bottom" role="img" aria-label="Graph of the derivative"></canvas>
        </section>
        <section class="graph-panel" id="explorer-second-panel" aria-labelledby="explorer-s-title" hidden>
          <p id="explorer-s-title" class="explorer-graph-title">Second derivative <span class="notation" id="explorer-s-text"></span></p>
          <canvas id="explorer-second" role="img" aria-label="Graph of the second derivative"></canvas>
        </section>
        <div class="graph-foot">
          <ul class="legend">
            <li><svg class="legend-line" width="32" height="10" aria-hidden="true"><line x1="0" y1="5" x2="32" y2="5" stroke="var(--curve-mine)" stroke-width="3"/></svg>f(x), solid line</li>
            <li><svg class="legend-line" width="32" height="10" aria-hidden="true"><line x1="0" y1="5" x2="32" y2="5" stroke="var(--curve-target)" stroke-width="3" stroke-dasharray="6 4"/></svg>Tangent, dashed line, and the round point</li>
            <li><svg class="legend-line" width="32" height="10" aria-hidden="true"><line x1="0" y1="5" x2="32" y2="5" stroke="var(--curve-start)" stroke-width="2"/></svg>f′(x), thin line, and the square marker</li>
            <li id="explorer-g-legend" hidden><svg class="legend-line" width="32" height="10" aria-hidden="true"><line x1="0" y1="5" x2="32" y2="5" stroke="var(--curve-start)" stroke-width="3" stroke-dasharray="12 4"/></svg>g(x), long dashes, and the triangle markers</li>
            <li id="explorer-secant-legend" hidden><svg class="legend-line" width="32" height="10" aria-hidden="true"><line x1="0" y1="5" x2="32" y2="5" stroke="var(--curve-mine)" stroke-width="2.5" stroke-dasharray="2 5"/></svg>Secant, dotted line, and the ring at x + h</li>
          </ul>
          <div class="view-controls" id="explorer-view" role="group" aria-label="Graph view"></div>
        </div>
      </div>
        <section class="panel ex-read" aria-labelledby="explorer-read-title">
          <h3 id="explorer-read-title" class="explorer-h">At the selected point</h3>
          <label class="explorer-label" for="explorer-x">x (type a value, or drag the point)</label>
          <input id="explorer-x" class="explorer-input" type="number" step="any" min="${-X_LIMIT}" max="${X_LIMIT}" />
          <div class="play-row" role="group" aria-label="Animate the selected point">
            <button type="button" id="explorer-play" class="view-btn" aria-pressed="false">Play</button>
            <button type="button" id="explorer-pause" class="view-btn">Pause</button>
            <button type="button" id="explorer-play-reset" class="view-btn">Reset point</button>
          </div>
          <dl class="explorer-readout">
            <div><dt>f(x)</dt><dd id="explorer-fx"></dd></div>
            <div><dt>Slope f′(x)</dt><dd id="explorer-slope"></dd></div>
            <div><dt>Tangent line</dt><dd id="explorer-tangent"></dd></div>
          </dl>
          <p id="explorer-note" class="explorer-note"></p>
          <dl class="explorer-readout" id="explorer-g-readout" hidden>
            <div><dt>g(x)</dt><dd id="explorer-gx"></dd></div>
            <div><dt>Slope g′(x)</dt><dd id="explorer-gslope"></dd></div>
          </dl>
          <p id="explorer-compare" class="explorer-note" hidden></p>
          <p id="explorer-domain" class="explorer-note"></p>
        </section>
        <section class="panel ex-explain" aria-labelledby="explorer-explain-title">
          <h3 id="explorer-explain-title" class="explorer-h">What this means</h3>
          <div id="explorer-explain" class="explorer-explain"></div>
          <details id="explorer-how" class="explorer-how">
            <summary>How we got f′</summary>
            <p id="explorer-how-note" class="explorer-help"></p>
            <ol id="explorer-how-list" class="explorer-steps"></ol>
          </details>
          <p id="explorer-live" class="sr-only" role="status" aria-live="polite"></p>
        </section>
        <details class="panel ex-more" id="explorer-more">
          <summary class="explorer-h">More tools</summary>
          <p class="explorer-help">Templates with sliders, compare with g(x), key points, limits, Taylor, f″, secant, saved experiments and related concepts.</p>
        <section class="panel ex-params" aria-label="Parameters"><div id="explorer-params"></div>
          <div class="compare-box">
            <label class="explorer-label" for="explorer-g">Compare with g(x) (optional)</label>
            <input id="explorer-g" class="explorer-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="explorer-g-error" placeholder="for example x³">
            <p id="explorer-g-error" class="explorer-error" aria-live="polite"></p>
          </div>
        </section>
          <div class="more-speed">
            <label for="explorer-speed">Speed</label>
            <select id="explorer-speed" class="explorer-select">
              <option value="slow">Slow</option>
              <option value="medium" selected>Medium</option>
              <option value="fast">Fast</option>
            </select>
          </div>
          <div class="more-style">
          <label class="explorer-label" for="explorer-level">Explanation style</label>
          <select id="explorer-level" class="explorer-select">
            <option value="plain">Plain words</option>
            <option value="slope" selected>Slope words</option>
            <option value="notation">Notation</option>
          </select>
          </div>
          <div class="keys-box">
            <label class="explorer-label"><input id="explorer-keys-on" type="checkbox"> Key points</label>
            <div id="explorer-keys-readout" hidden>
              <p class="explorer-help">Found by sampling the visible range. Only points in view are listed.</p>
              <ul id="explorer-keys-list" class="explorer-related"></ul>
            </div>
          </div>
          <div class="limit-box">
            <label class="explorer-label"><input id="explorer-limit-on" type="checkbox"> Explore a limit</label>
            <div id="explorer-limit-controls" hidden>
              <label class="explorer-label" for="explorer-limit-a">x approaches a =</label>
              <input id="explorer-limit-a" class="explorer-input" type="number" step="any" value="0" />
              <label class="explorer-label" for="explorer-limit-h">Walk closer (markers at a − h and a + h)</label>
              <input id="explorer-limit-h" class="explorer-input" type="range" min="0" max="${TABLE_STEPS - 1}" step="1" value="0" aria-valuetext="h = 0.1">
              <div id="explorer-limit-text" class="explorer-note"></div>
              <table class="limit-table">
                <caption>Values near a (numerical)</caption>
                <thead><tr><th scope="col">x from the left</th><th scope="col">f(x)</th><th scope="col">x from the right</th><th scope="col">f(x)</th></tr></thead>
                <tbody id="explorer-limit-rows"></tbody>
              </table>
            </div>
          </div>
          <div class="taylor-box">
            <label class="explorer-label"><input id="explorer-taylor-on" type="checkbox"> Taylor polynomial</label>
            <div id="explorer-taylor-controls" hidden>
              <label class="explorer-label" for="explorer-taylor-n">Degree (0 to ${MAX_DEGREE})</label>
              <input id="explorer-taylor-n" class="explorer-input" type="range" min="0" max="${MAX_DEGREE}" step="1" value="3" aria-valuetext="degree 3">
              <button type="button" id="explorer-taylor-centre" class="view-btn">Use the selected point as centre a</button>
              <p id="explorer-taylor-text" class="explorer-note"></p>
              <p id="explorer-taylor-error" class="explorer-note"></p>
            </div>
          </div>
          <div class="second-box">
            <label class="explorer-label"><input id="explorer-second-on" type="checkbox"> Show f″</label>
            <div id="explorer-second-readout" hidden>
              <dl class="explorer-readout"><div><dt>Second derivative f″(x)</dt><dd id="explorer-s-value"></dd></div></dl>
              <p id="explorer-s-title-line" class="explorer-explain-title"></p>
              <p id="explorer-s-explain" class="explorer-note"></p>
            </div>
          </div>
          <div class="secant-box">
            <label class="explorer-label"><input id="explorer-secant-on" type="checkbox"> Show secant</label>
            <div id="explorer-secant-controls" hidden>
              <label class="explorer-label" for="explorer-h">Step h (0.001 to 2, smaller on the right)</label>
              <input id="explorer-h" class="explorer-input" type="range" min="0" max="1" step="0.005" value="0" aria-valuetext="h = 2">
              <dl class="explorer-readout">
                <div><dt>h</dt><dd id="explorer-h-value"></dd></div>
                <div><dt>Secant slope</dt><dd id="explorer-secant-slope"></dd></div>
                <div><dt>Slope f′(x)</dt><dd id="explorer-secant-exact"></dd></div>
                <div><dt>Gap</dt><dd id="explorer-secant-gap"></dd></div>
              </dl>
              <p id="explorer-secant-note" class="explorer-note"></p>
            </div>
          </div>
        <section class="panel ex-saved" aria-labelledby="explorer-saved-title">${EXPERIMENTS_HTML}
        </section>
        <section class="panel ex-related" aria-labelledby="explorer-related-title">
          <h3 id="explorer-related-title" class="explorer-h">Related concepts</h3>
          <ul id="explorer-related" class="explorer-related"></ul>
          <button id="explorer-reset" class="explorer-reset" type="button">Reset the explorer</button>
        </section>
        </details>
    </div>
  `
  const q = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!
  const top = q<HTMLCanvasElement>('#explorer-top')
  const bottom = q<HTMLCanvasElement>('#explorer-bottom')
  const xBox = q<HTMLInputElement>('#explorer-x')
  const level = q<HTMLSelectElement>('#explorer-level')
  const secantOn = q<HTMLInputElement>('#explorer-secant-on')
  const secondOn = q<HTMLInputElement>('#explorer-second-on')
  const keysOn = q<HTMLInputElement>('#explorer-keys-on')
  const taylorOn = q<HTMLInputElement>('#explorer-taylor-on')
  const taylorN = q<HTMLInputElement>('#explorer-taylor-n')
  let taylorCentre = 0
  let taylorCache: { key: string; result: TaylorResult | null } = { key: '', result: null }
  const limitOn = q<HTMLInputElement>('#explorer-limit-on')
  const limitA = q<HTMLInputElement>('#explorer-limit-a')
  const limitH = q<HTMLInputElement>('#explorer-limit-h')
  const secondCanvas = q<HTMLCanvasElement>('#explorer-second')
  const hBox = q<HTMLInputElement>('#explorer-h')

  // Zoom, pan and keys act on the top graph. The bottom graph uses the same x range.
  // The selected point on each graph, in maths units. A press on it drags the point. A press anywhere else
  // pans the graph, and a tap on a curve keeps its coordinates (see graph-inspect.ts).
  let topMarker: { x: number; y: number } | null = null
  let bottomMarker: { x: number; y: number } | null = null
  let topInspect: InspectCurve[] = []
  let bottomInspect: InspectCurve[] = []
  let controls: ReturnType<typeof attachViewControls>
  const bottomView = () => ({ cx: controls.view().cx, cy: 0, half: controls.view().half })
  const nearMarker = (canvas: HTMLCanvasElement, event: PointerEvent): boolean => {
    const marker = canvas === top ? topMarker : canvas === bottom ? bottomMarker : null
    if (!marker) return false
    const box = canvas.getBoundingClientRect()
    const p = worldToScreen(canvas === top ? controls.view() : bottomView(), marker.x, marker.y, box.width, box.height)
    const reach = event.pointerType === 'mouse' ? 14 : 26
    return Math.hypot(p.x - (event.clientX - box.left), p.y - (event.clientY - box.top)) <= reach
  }
  const moveToPointer = (canvas: HTMLCanvasElement, event: MouseEvent) => {
    const box = canvas.getBoundingClientRect()
    store.setSelectedX(pointerToX(controls.view(), event.clientX - box.left, box.width))
  }
  const topKeep = { current: null as null | ReturnType<typeof attachInspector> }
  const bottomKeep = { current: null as null | ReturnType<typeof attachInspector> }
  controls = attachViewControls(top, q('#explorer-view'), () => {
    render()
    const v = controls.view()
    store.setView({ xMin: v.cx - v.half, xMax: v.cx + v.half, yMin: v.cy - v.half, yMax: v.cy + v.half })
  }, {
    linked: [bottom, secondCanvas],
    hooks: { claim: (e) => nearMarker(top, e), onTap: (e) => { topKeep.current?.stick(e) }, onDouble: (e) => { pause(); moveToPointer(top, e) } },
    linkedHooks: [{ claim: (e) => nearMarker(bottom, e), onTap: (e) => { bottomKeep.current?.stick(e) }, onDouble: (e) => { pause(); moveToPointer(bottom, e) } }],
  })
  topKeep.current = attachInspector(top, () => controls.view(), () => topInspect)
  bottomKeep.current = attachInspector(bottom, bottomView, () => bottomInspect)
  bottom.tabIndex = 0
  const handle = q<HTMLElement>('#explorer-handle')
  skipLink(root, () => handle)
  const announcer = createAnnouncer(q('#explorer-live'))
  // Each graph keeps its backdrop and curve in an offscreen layer: moving the point only
  // redraws the tangent, the point and the marker on top of it.
  let domainCache: { key: string; info: DomainInfo | null } = { key: '', info: null }
  const topGraph = createLayeredGraph(top)
  const bottomGraph = createLayeredGraph(bottom)
  const secondGraph = createLayeredGraph(secondCanvas)

  // Sliders rewrite the box through the same path as typing. Typing or a chip hides them.
  let fromSliders = false
  let ghost: ((x: number) => number) | null = null
  let ghostText = ''
  const params = createParamControls(q('#explorer-params'), (text) => {
    fromSliders = true
    expressionInput.set(text)
    fromSliders = false
  }, (base) => {
    ghostText = base ?? ''
    const parsed = base ? parseFunction(base) : null
    ghost = parsed && parsed.ok ? parsed.fn : null
    render()
  })
  const expressionInput = createExpressionInput(q('#explorer-input-box'), (fn) => {
    if (!fromSliders) params.markCustom()
    store.setExpression(fn.text)
  }, store.getState().expression)

  // g lives in its own store: typing in g never touches f's store, and moving the point never touches g's.
  const compare = createCompare()
  const gBox = q<HTMLInputElement>('#explorer-g')
  attachSuperscriptTyping(gBox)
  let lastG: ParsedFunction | null = null
  gBox.addEventListener('input', () => {
    if (gBox.value.trim() === '') {
      lastG = null
      q('#explorer-g-error').textContent = ''
      gBox.removeAttribute('aria-invalid')
      compare.setExpression('')
      return
    }
    const d = decideInput(gBox.value, lastG)
    lastG = d.current
    q('#explorer-g-error').textContent = d.error
    gBox.toggleAttribute('aria-invalid', d.error !== '')
    if (d.emit) compare.setExpression(d.emit.text)
  })
  compare.subscribe(() => render())

  // Key points are found again only when f or the visible range changes, not when the point moves.
  let keysCache: { key: string; points: Array<KeyPoint & { text: string }> } = { key: '', points: [] }
  function keysFor(s: ReturnType<typeof store.getState>, lo: number, hi: number): Array<KeyPoint & { text: string }> {
    const key = `${s.expression}|${lo}|${hi}`
    if (keysCache.key !== key && s.fn) {
      const pts = keyPoints(s.fn, s.derivativeFn, secondDerivative(s).fn, lo, hi)
      keysCache = { key, points: pts.map((p) => ({ ...p, text: describeKeyPoint(p) })) }
    }
    return keysCache.points
  }

  // The rule steps are worked out only for the open panel, and again only when f changes (not when the point moves).
  let stepsFor = ''
  function showSteps(s: ReturnType<typeof store.getState>): void {
    const details = q<HTMLDetailsElement>('#explorer-how')
    if (!details.open || !s.tree || stepsFor === s.expression) return
    stepsFor = s.expression
    const r = derivationSteps(s.tree)
    const list = q('#explorer-how-list')
    if (!r.ok) {
      list.replaceChildren()
      q('#explorer-how-note').textContent = r.message
      return
    }
    q('#explorer-how-note').textContent = r.truncated ? 'Only the first steps are shown.' : ''
    list.replaceChildren(...r.steps.map((st) => {
      const li = document.createElement('li')
      const title = document.createElement('strong')
      title.textContent = st.rule
      const rest = document.createElement('span')
      rest.innerHTML = ` on ${mathsHtml('', formatText(st.applied))}: ${safe(plainSays(st.says))} Result: ${mathsHtml('', formatTree(st.resultTree))}`
      li.append(title, rest)
      return li
    }))
  }

  // The step sentences hold maths in parser notation: show powers, minus signs and pi the readable way.
  const plainSays = (t: string) => t.replace(/\^(\d+)/g, (_, d: string) => [...d].map((c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)]).join('')).replace(/\*/g, '·').replace(/\bpi\b/g, 'π')

  function showLimit(f: (x: number) => number, points: Point[], color: string): void {
    const a = limitA.value.trim() === '' ? NaN : Number(limitA.value)
    const text = q('#explorer-limit-text')
    const rows = q('#explorer-limit-rows')
    if (!Number.isFinite(a) || Math.abs(a) > X_LIMIT) {
      text.textContent = `Type a number for a, from −${X_LIMIT} to ${X_LIMIT}.`
      rows.replaceChildren()
      return
    }
    const r = limitAt(f, a)
    const step = STEPS[limitH.valueAsNumber] * Math.max(1, Math.abs(a))
    for (const x of [a - step, a + step]) if (Number.isFinite(f(x))) points.push({ x, y: f(x), color, shape: 'square', small: true })
    if ((r.status === 'hole' || r.status === 'differs') && r.value !== null) points.push({ x: a, y: r.value, color, hollow: true, label: 'hole' })
    limitH.setAttribute('aria-valuetext', `h = ${about(step)}`)
    text.replaceChildren(...describeLimit(r, a).map((t) => Object.assign(document.createElement('p'), { textContent: t })))
    const cell = (v: number) => Object.assign(document.createElement('td'), { textContent: Number.isFinite(v) ? String(Number(v.toPrecision(7))).replace('-', '−') : 'undefined' })
    rows.replaceChildren(...limitTable(f, a).map((row, i) => {
      const tr = document.createElement('tr')
      if (i === limitH.valueAsNumber) tr.setAttribute('aria-current', 'true')
      tr.append(cell(row.leftX), cell(row.leftY), cell(row.rightX), cell(row.rightY))
      return tr
    }))
  }

  function domainSentence(d: DomainInfo): string {
    const num = (v: number) => String(Number(v.toPrecision(4))).replace('-', '−')
    const lines = [d.text]
    if (d.poles.length) lines.push(`Vertical asymptote (dashed) at x = ${d.poles.slice(0, 6).map(num).join(', ')}${d.poles.length > 6 ? ' and more' : ''}.`)
    if (d.horizontal.length) lines.push(`Horizontal asymptote (dashed, estimated) y = ${d.horizontal.map(num).join(' and y = ')}.`)
    return lines.join(' ')
  }

  function render(): void {
    const s = store.getState()
    const g = compare.getState()
    const c = colors()
    const spec = drawSpec(s)
    const view = controls.view()
    const topCurves: Curve[] = [{ fn: spec.top.curve, color: c.f, width: 3 }]
    // The original base curve, dashed and grey, drawn first so the transformed curve sits on top.
    if (ghost) topCurves.unshift({ fn: ghost, color: c.graph.label, width: 2, dashed: true })
    const topOverlays: Curve[] = spec.top.tangent && spec.top.tangentLine
      ? [{ fn: spec.top.tangent, line: spec.top.tangentLine, color: c.tangent, width: 2.5, dashed: true }]
      : []
    const topPoints: Point[] = spec.top.point ? [{ ...spec.top.point, color: c.tangent, shape: 'circle' }] : []
    // g, when there is one: long dashes and triangle markers, so it differs from f by pattern and shape.
    const gv = compareAt(g, s.selectedX)
    if (g.fn) {
      topCurves.push({ fn: g.fn, color: c.derivative, width: 2.5, dashed: true })
      if (Number.isFinite(gv.gx)) topPoints.push({ x: s.selectedX, y: gv.gx, color: c.derivative, shape: 'triangle' })
    }
    // Key points: x-intercepts, maximum, minimum, flat and inflection points in view. Off by default.
    q('#explorer-keys-readout').hidden = !keysOn.checked
    if (keysOn.checked) {
      const kp = keysFor(s, view.cx - view.half, view.cx + view.half)
      for (const p of kp) topPoints.push({ x: p.x, y: p.y, color: c.derivative, hollow: true, small: true, label: KEY_SHORT[p.kind] })
      q('#explorer-keys-list').replaceChildren(...(kp.length ? kp.map((p) => p.text) : ['No key points in view.']).map((t) => Object.assign(document.createElement('li'), { textContent: t })))
    }
    // A limit: two square markers walk towards a, and a ring marks the estimate where f itself does not reach it.
    q('#explorer-limit-controls').hidden = !limitOn.checked
    if (limitOn.checked && s.fn) showLimit(s.fn, topPoints, c.derivative)
    // Taylor polynomial around the centre a, chosen from the selected point. Built again only when f, a or the degree change.
    q('#explorer-taylor-controls').hidden = !taylorOn.checked
    let taylorFn: ((x: number) => number) | null = null
    let taylorKey = ''
    if (taylorOn.checked && s.tree && s.fn) {
      const n = taylorN.valueAsNumber
      const key = `${s.expression}|${taylorCentre}|${n}`
      if (taylorCache.key !== key) taylorCache = { key, result: taylor(s.tree, taylorCentre, n) }
      const t = taylorCache.result!
      taylorN.setAttribute('aria-valuetext', `degree ${n}`)
      const short = (v: number) => (Number.isFinite(v) ? String(Number(v.toPrecision(4))).replace('-', '−') : 'undefined')
      if (t.ok) {
        taylorFn = t.fn
        taylorKey = key
        topCurves.push({ fn: t.fn, color: c.derivative, width: 2.5, dots: true })
        topPoints.push({ x: t.a, y: t.coefficients[0], color: c.derivative, hollow: true, small: true, label: 'a' })
        q('#explorer-taylor-text').textContent = `T${n}(x) around a = ${short(t.a)}: ${t.text}`
        q('#explorer-taylor-error').textContent = `|f(x) − T${n}(x)| at x = ${short(s.selectedX)}: ${short(taylorError(s.fn, taylorFn, s.selectedX))}`
      } else {
        q('#explorer-taylor-text').textContent = t.message
        q('#explorer-taylor-error').textContent = ''
      }
    }
    // The secant uses only f, never the derivative, so moving the point does not recompute f'.
    const secant: SecantResult | null = secantOn.checked && s.fn ? secantAt(s.fn, s.selectedX, hFromSlider(hBox.valueAsNumber)) : null
    if (secant && secant.kind === 'secant') {
      topOverlays.push({ fn: (x) => secant.slope * x + secant.intercept, line: { slope: secant.slope, intercept: secant.intercept }, color: c.f, width: 2.5, dots: true })
      topPoints.push({ x: secant.x + secant.h, y: secant.y1, color: c.f, hollow: true, shape: 'circle' })
    }
    q('#explorer-g-readout').hidden = !g.fn
    q('#explorer-compare').hidden = !g.fn
    q('#explorer-g-legend').hidden = !g.fn
    if (g.fn) {
      const fmtv = (v: number) => (Number.isFinite(v) ? String(Number(v.toPrecision(6))).replace('-', '−') : 'undefined')
      q('#explorer-gx').textContent = fmtv(gv.gx)
      q('#explorer-gslope').textContent = fmtv(gv.gSlope)
      q('#explorer-compare').textContent = compareSentence(s.tangent?.kind === 'tangent' ? s.tangent.slope : NaN, gv.gSlope)
    }
    const st = secantText(secant, s.tangent?.kind === 'tangent' ? s.tangent.slope : NaN)
    q('#explorer-secant-controls').hidden = !secantOn.checked
    q('#explorer-secant-legend').hidden = !secantOn.checked
    q('#explorer-h-value').textContent = String(hFromSlider(hBox.valueAsNumber))
    q('#explorer-secant-slope').textContent = st.secant
    q('#explorer-secant-exact').textContent = st.exact
    q('#explorer-secant-gap').textContent = st.gap || '–'
    q('#explorer-secant-note').textContent = st.note
    hBox.setAttribute('aria-valuetext', `h = ${hFromSlider(hBox.valueAsNumber)}`)
    // Where f has no values and where it blows up, for the range on screen. Worked out again only when f or the range change.
    let domain: DomainInfo | null = null
    if (s.fn) {
      const key = `${s.expression}|${view.cx}|${view.half}`
      if (domainCache.key !== key) domainCache = { key, info: analyseDomain(s.fn, view.cx - view.half, view.cx + view.half) }
      domain = domainCache.info
    }
    q('#explorer-domain').textContent = domain ? domainSentence(domain) : ''
    const marks = domain ? { bands: domain.gaps, vertical: domain.poles, horizontal: domain.horizontal, color: c.graph.axis } : undefined
    topMarker = spec.top.point
    topInspect = [{ id: 'f(x)', fn: spec.top.curve, color: c.f }]
    if (ghost) topInspect.push({ id: 'base', fn: ghost, color: c.graph.label })
    topGraph.draw({ key: `f:${s.expression}|ghost:${ghostText}|g:${g.text}|t:${taylorKey}`, curves: topCurves, overlays: topOverlays, points: topPoints, colors: c.graph, view, marks })
    placeHandle(spec.top.point, view)

    const bottomCurves: Curve[] = spec.bottom.curve ? [{ fn: spec.bottom.curve, color: c.derivative, width: 2 }] : []
    const bottomPoints: Point[] = spec.bottom.marker ? [{ ...spec.bottom.marker, color: c.derivative, shape: 'square' }] : []
    if (g.derivativeFn) {
      bottomCurves.push({ fn: g.derivativeFn, color: c.tangent, width: 2, dashed: true })
      if (Number.isFinite(gv.gSlope)) bottomPoints.push({ x: s.selectedX, y: gv.gSlope, color: c.tangent, shape: 'triangle' })
    }
    bottomMarker = spec.bottom.marker
    bottomInspect = spec.bottom.curve ? [{ id: "f′(x)", fn: spec.bottom.curve, color: c.derivative }] : []
    bottomGraph.draw({
      key: `d:${s.derivativeText || s.derivativeError}|g:${g.derivativeFn ? g.text : ''}`,
      curves: bottomCurves,
      overlays: [],
      points: bottomPoints,
      colors: c.graph,
      view: { cx: view.cx, cy: 0, half: view.half },
    })

    // f'' is shown only when asked for. It is exact, and remembered for each f' tree.
    q('#explorer-second-panel').hidden = !secondOn.checked
    q('#explorer-second-readout').hidden = !secondOn.checked
    if (secondOn.checked) {
      const info = secondDerivative(s)
      const v = info.fn ? info.fn(s.selectedX) : NaN
      secondGraph.draw({
        key: `s:${info.text || info.error}`,
        curves: info.fn ? [{ fn: info.fn, color: c.derivative, width: 2, dashed: true }] : [],
        overlays: [],
        points: Number.isFinite(v) ? [{ x: s.selectedX, y: v, color: c.derivative, shape: 'triangle' }] : [],
        colors: c.graph,
        view: { cx: view.cx, cy: 0, half: view.half },
      })
      const bend = explainBend(info, s.selectedX)
      q('#explorer-s-text').textContent = secondTitle(info)
      q('#explorer-s-value').textContent = Number.isFinite(v) ? String(Number(v.toPrecision(6))).replace('-', '−') : 'undefined'
      q('#explorer-s-title-line').textContent = bend.title
      q('#explorer-s-explain').textContent = bend.lines.join(' ')
      secondCanvas.setAttribute('aria-label', `Graph of the second derivative. ${bend.title}. ${bend.lines.join(' ')}`)
    }
    showSteps(s)
    const m = viewModel(s, level.value as Level)
    q('#explorer-f-text').innerHTML = mathsHtml('f(x) = ', functionNotation(s))
    if (s.derivativeFn && s.derivativeTree) q('#explorer-d-text').innerHTML = mathsHtml('f′(x) = ', formatTree(s.derivativeTree))
    else q('#explorer-d-text').textContent = m.derivativeTitle
    q('#explorer-d-plain').textContent = m.derivativePlain
    top.setAttribute('aria-label', domain ? `${m.topLabel} ${domainSentence(domain)}` : m.topLabel)
    bottom.setAttribute('aria-label', m.bottomLabel)

    if (!playing) announcer.say(describeExplorer(m)) // while playing it would talk without stopping; Pause reads the result
    onShare?.()
    const r = m.readout
    if (document.activeElement !== xBox) xBox.value = String(s.selectedX)
    q('#explorer-fx').textContent = r.fx
    q('#explorer-slope').textContent = r.slope
    if (s.tangent?.kind === 'tangent') q('#explorer-tangent').innerHTML = mathsHtml('', formatText(s.tangent.line.text))
    else q('#explorer-tangent').textContent = 'none'
    q('#explorer-note').textContent = r.note
    const explanation = m.explanation
    q('#explorer-explain').innerHTML = explanation
      ? `<p class="explorer-explain-title">${escapeHtml(explanation.title)}</p>${explanation.lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('')}`
      : ''
  }

  // Drag with a mouse or a finger on either graph: the pointer's x becomes the selected x.
  // Pointer capture keeps the drag going when the pointer leaves the canvas.
  // Only setSelectedX is called, so the derivative is never recomputed while dragging.
  // Play moves the selected x through the view with the same setSelectedX a manual move uses, so the point,
  // tangent, slope and f' marker are computed fresh for every frame.
  const speedBox = q<HTMLSelectElement>('#explorer-speed')
  const playButton = q<HTMLButtonElement>('#explorer-play')
  let playing = false
  let playFrame = 0
  let playStart: number | null = null // x before the first Play, for Reset point
  let pos = 0
  let last = 0
  const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

  function pause(): void {
    if (!playing) return
    playing = false
    cancelAnimationFrame(playFrame)
    playButton.setAttribute('aria-pressed', 'false')
    render()
  }
  function tick(now: number): void {
    if (!playing) return
    if (document.hidden || top.clientWidth === 0) return pause()
    const s = store.getState()
    const stepping = reduced()
    const elapsed = now - last
    if (s.fn && (!stepping || elapsed >= STEP_MS)) {
      const [lo, hi] = visibleRange(controls.view())
      const distance = stepping ? (hi - lo) / STEPS_PER_VIEW : distanceFor(elapsed, speedBox.value as Speed, hi - lo)
      const f = s.fn
      const move = stepPoint(pos, distance, lo, hi, (x) => Number.isFinite(f(x)))
      last = now
      if (!move) return pause()
      pos = move.pos
      if (move.x !== s.selectedX) store.setSelectedX(move.x)
    }
    playFrame = requestAnimationFrame(tick)
  }
  playButton.addEventListener('click', () => {
    if (playing || typeof requestAnimationFrame === 'undefined') return
    playing = true
    pos = store.getState().selectedX
    playStart ??= pos
    last = performance.now()
    playButton.setAttribute('aria-pressed', 'true')
    playFrame = requestAnimationFrame(tick)
  })
  q('#explorer-pause').addEventListener('click', pause)
  q('#explorer-play-reset').addEventListener('click', () => {
    pause()
    if (playStart !== null) store.setSelectedX(playStart)
    playStart = null
  })
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })

  for (const canvas of [top, bottom]) {
    let dragging = false
    let startX = 0
    let capture = -1
    // Escape during a drag puts the point back where it started and ends the drag.
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !dragging) return
      store.setSelectedX(startX)
      stop()
    }
    const move = (event: PointerEvent) => {
      const box = canvas.getBoundingClientRect()
      store.setSelectedX(pointerToX(controls.view(), event.clientX - box.left, box.width))
    }
    canvas.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      if (!nearMarker(canvas, event)) return // anywhere else the press pans the graph
      pause()
      dragging = true
      startX = store.getState().selectedX
      capture = event.pointerId
      document.addEventListener('keydown', onKey)
      canvas.setPointerCapture(event.pointerId)
      move(event)
    })
    canvas.addEventListener('pointermove', (event) => { if (dragging) move(event) })
    function stop(): void {
      dragging = false
      document.removeEventListener('keydown', onKey)
      if (capture >= 0 && canvas.hasPointerCapture?.(capture)) canvas.releasePointerCapture(capture)
      capture = -1
    }
    canvas.addEventListener('pointerup', stop)
    canvas.addEventListener('pointercancel', stop)
  }

  // The point handle: a focusable slider sitting on the point. Arrows step, Shift and arrow
  // take a big step, Home resets.
  handle.addEventListener('keydown', (event) => {
    const x = nextX(store.getState().selectedX, event.key, event.shiftKey, controls.view())
    if (x === null) return
    event.preventDefault()
    pause()
    store.setSelectedX(x)
  })

  // Puts the handle over the point and gives it a label that reads x and the slope.
  function placeHandle(point: { x: number; y: number } | null, view: { cx: number; cy: number; half: number }): void {
    const w = top.clientWidth
    const h = top.clientHeight
    if (!point || w === 0 || h === 0) return
    const p = worldToScreen(view, point.x, point.y, w, h)
    handle.style.left = `${(Math.min(w, Math.max(0, p.x)) / w) * 100}%`
    handle.style.top = `${(Math.min(h, Math.max(0, p.y)) / h) * 100}%`
    const s = store.getState()
    const r = readout(s)
    const [lo, hi] = visibleRange(view)
    handle.setAttribute('aria-valuemin', String(lo))
    handle.setAttribute('aria-valuemax', String(hi))
    handle.setAttribute('aria-valuenow', String(s.selectedX))
    handle.setAttribute('aria-valuetext', `x = ${r.x}, slope ${r.slope}`)
  }
  xBox.addEventListener('input', () => {
    pause()
    const v = xBox.valueAsNumber
    if (Number.isFinite(v)) store.setSelectedX(Math.min(X_LIMIT, Math.max(-X_LIMIT, v)))
  })
  level.addEventListener('change', render)
  secantOn.addEventListener('change', render)
  secondOn.addEventListener('change', render)
  q('#explorer-how').addEventListener('toggle', render)
  keysOn.addEventListener('change', render)
  taylorOn.addEventListener('change', () => {
    if (taylorOn.checked) taylorCentre = store.getState().selectedX
    render()
  })
  taylorN.addEventListener('input', render)
  q('#explorer-taylor-centre').addEventListener('click', () => {
    taylorCentre = store.getState().selectedX
    render()
  })
  limitOn.addEventListener('change', render)
  limitA.addEventListener('input', render)
  limitH.addEventListener('input', render)
  hBox.addEventListener('input', render)

  // Related concepts come from the content data (src/content), not from this file.
  const related = getConcept('derivative')?.related ?? []
  q('#explorer-related').innerHTML = related
    .flatMap((id) => {
      const known = CONCEPTS.find((c) => c.id === id)
      return known ? [`<li>${escapeHtml(known.title)}</li>`] : []
    })
    .join('')

  // Reset: back to x^2, the point at x = 1, the sliders hidden and the default view.
  q('#explorer-reset').addEventListener('click', () => {
    pause()
    playStart = null
    speedBox.value = 'medium'
    expressionInput.set('x^2')
    secantOn.checked = false
    secondOn.checked = false
    keysOn.checked = false
    taylorOn.checked = false
    taylorN.value = '3'
    limitOn.checked = false
    limitA.value = '0'
    limitH.value = '0'
    gBox.value = ''
    gBox.dispatchEvent(new Event('input'))
    hBox.value = '0'
    store.setSelectedX(DEFAULT_X)
    q<HTMLButtonElement>('#explorer-view .view-reset').click()
  })

  // Canvases follow their container: redraw whenever their size changes.
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(() => render())
    observer.observe(top)
    observer.observe(bottom)
    observer.observe(secondCanvas)
  }
  // Moves arrive faster than the screen refreshes, so redraws are batched: one per frame.
  let frame = 0
  store.subscribe(() => {
    if (typeof requestAnimationFrame === 'undefined') return render()
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      render()
    })
  })
  // The link: what a shared page needs to show the same thing. main.ts writes it to the address, throttled.
  let onShare: (() => void) | null = null
  function getShare(): ShareState {
    const s = store.getState()
    return {
      f: s.expression,
      g: compare.getState().text || undefined,
      x: s.selectedX,
      view: { ...controls.view() },
      secant: secantOn.checked ? hBox.valueAsNumber : undefined,
      second: secondOn.checked || undefined,
      keys: keysOn.checked || undefined,
      taylor: taylorOn.checked ? { n: taylorN.valueAsNumber, a: taylorCentre } : undefined,
      limit: limitOn.checked && limitA.value.trim() !== '' && Number.isFinite(Number(limitA.value)) ? Number(limitA.value) : undefined,
    }
  }
  // Values come from decodeShare, which has already checked them. A missing g, secant or f'' means "off".
  function applyShare(share: ShareState): void {
    pause()
    playStart = null
    if (share.f !== undefined) expressionInput.set(share.f)
    gBox.value = share.g ?? ''
    gBox.dispatchEvent(new Event('input'))
    if (share.x !== undefined) store.setSelectedX(share.x)
    if (share.view) controls.setView(share.view)
    secantOn.checked = share.secant !== undefined
    if (share.secant !== undefined) hBox.value = String(share.secant)
    secondOn.checked = share.second === true
    keysOn.checked = share.keys === true
    taylorOn.checked = share.taylor !== undefined
    if (share.taylor) {
      taylorN.value = String(share.taylor.n)
      taylorCentre = share.taylor.a
    }
    limitOn.checked = share.limit !== undefined
    if (share.limit !== undefined) limitA.value = String(share.limit)
    render()
  }
  createExperiments(root, getShare, applyShare)
  render()

  return {
    render, store, setExpression: (text: string) => expressionInput.set(text), getShare, applyShare,
    onShare: (fn: () => void) => { onShare = fn },
  }
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}
