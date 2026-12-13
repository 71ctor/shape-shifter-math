// view.ts: the Explorer screen. Two canvases (f on top, f' below), a readout, the
// expression box and the explanation. All numbers come from the state store; this file
// only draws and listens. The drawing itself is done by the helpers in ../graph.ts.
import { drawGraph, attachViewControls, screenToWorld, type GraphColors, type Curve, type Point } from '../graph.ts'
import { createExpressionInput } from './input.ts'
import { createExplorerState, type ExplorerStore } from './state.ts'
import { drawSpec, describeTop, describeBottom, readout, toNotation } from './readout.ts'
import { explainSlope, type Level } from '../engine/explain.ts'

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
      <div class="explorer-graphs">
        <section class="graph-panel" aria-labelledby="explorer-f-title">
          <p id="explorer-f-title" class="explorer-graph-title">Function <span class="notation" id="explorer-f-text"></span></p>
          <canvas id="explorer-top" role="img" aria-label="Graph of the function"></canvas>
        </section>
        <section class="graph-panel" aria-labelledby="explorer-d-title">
          <p id="explorer-d-title" class="explorer-graph-title">Derivative <span class="notation" id="explorer-d-text"></span></p>
          <p class="explorer-plain">Plain text to copy: <code id="explorer-d-plain"></code></p>
          <canvas id="explorer-bottom" role="img" aria-label="Graph of the derivative"></canvas>
        </section>
        <div class="graph-foot">
          <ul class="legend">
            <li><svg class="legend-line" width="32" height="10" aria-hidden="true"><line x1="0" y1="5" x2="32" y2="5" stroke="var(--curve-mine)" stroke-width="3"/></svg>f(x), solid line</li>
            <li><svg class="legend-line" width="32" height="10" aria-hidden="true"><line x1="0" y1="5" x2="32" y2="5" stroke="var(--curve-target)" stroke-width="3" stroke-dasharray="6 4"/></svg>Tangent, dashed line, and the round point</li>
            <li><svg class="legend-line" width="32" height="10" aria-hidden="true"><line x1="0" y1="5" x2="32" y2="5" stroke="var(--curve-start)" stroke-width="2"/></svg>f′(x), thin line, and the square marker</li>
          </ul>
          <div class="view-controls" id="explorer-view" role="group" aria-label="Graph view"></div>
        </div>
      </div>
      <div class="explorer-side">
        <section class="panel" aria-label="Function input"><div id="explorer-input-box"></div></section>
        <section class="panel" aria-labelledby="explorer-read-title">
          <h3 id="explorer-read-title" class="explorer-h">At the selected point</h3>
          <label class="explorer-label" for="explorer-x">x (type a value, or click a graph)</label>
          <input id="explorer-x" class="explorer-input" type="number" step="any" min="${-X_LIMIT}" max="${X_LIMIT}" />
          <dl class="explorer-readout">
            <div><dt>f(x)</dt><dd id="explorer-fx"></dd></div>
            <div><dt>Slope f′(x)</dt><dd id="explorer-slope"></dd></div>
            <div><dt>Tangent line</dt><dd id="explorer-tangent"></dd></div>
          </dl>
          <p id="explorer-note" class="explorer-note"></p>
        </section>
        <section class="panel" aria-labelledby="explorer-explain-title">
          <h3 id="explorer-explain-title" class="explorer-h">What this means</h3>
          <label class="explorer-label" for="explorer-level">Explanation style</label>
          <select id="explorer-level" class="explorer-select">
            <option value="plain">Plain words</option>
            <option value="slope" selected>Slope words</option>
            <option value="notation">Notation</option>
          </select>
          <div id="explorer-explain" class="explorer-explain" aria-live="polite"></div>
        </section>
      </div>
    </div>
  `
  const q = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!
  const top = q<HTMLCanvasElement>('#explorer-top')
  const bottom = q<HTMLCanvasElement>('#explorer-bottom')
  const xBox = q<HTMLInputElement>('#explorer-x')
  const level = q<HTMLSelectElement>('#explorer-level')

  // Zoom, pan and keys act on the top graph. The bottom graph uses the same x range.
  const controls = attachViewControls(top, q('#explorer-view'), () => {
    render()
    const v = controls.view()
    store.setView({ xMin: v.cx - v.half, xMax: v.cx + v.half, yMin: v.cy - v.half, yMax: v.cy + v.half })
  }, { pan: true })
  bottom.tabIndex = 0

  const expressionInput = createExpressionInput(q('#explorer-input-box'), (fn) => store.setExpression(fn.text), store.getState().expression)

  function render(): void {
    const s = store.getState()
    const c = colors()
    const spec = drawSpec(s)
    const view = controls.view()
    const topCurves: Curve[] = [{ fn: spec.top.curve, color: c.f, width: 3 }]
    if (spec.top.tangent) topCurves.push({ fn: spec.top.tangent, color: c.tangent, width: 2.5, dashed: true })
    const topPoints: Point[] = spec.top.point ? [{ ...spec.top.point, color: c.tangent, shape: 'circle' }] : []
    drawGraph(top, topCurves, c.graph, topPoints, view)

    const bottomCurves: Curve[] = spec.bottom.curve ? [{ fn: spec.bottom.curve, color: c.derivative, width: 2 }] : []
    const bottomPoints: Point[] = spec.bottom.marker ? [{ ...spec.bottom.marker, color: c.derivative, shape: 'square' }] : []
    drawGraph(bottom, bottomCurves, c.graph, bottomPoints, { cx: view.cx, cy: 0, half: view.half })

    q('#explorer-f-text').textContent = `f(x) = ${toNotation(s.expression)}`
    q('#explorer-d-text').textContent = s.derivativeFn ? `f′(x) = ${toNotation(s.derivativeText)}` : '(not available)'
    q('#explorer-d-plain').textContent = s.derivativeFn ? `f'(x) = ${s.derivativeText}` : s.derivativeError
    top.setAttribute('aria-label', describeTop(s))
    bottom.setAttribute('aria-label', describeBottom(s))

    const r = readout(s)
    if (document.activeElement !== xBox) xBox.value = String(s.selectedX)
    q('#explorer-fx').textContent = r.fx
    q('#explorer-slope').textContent = r.slope
    q('#explorer-tangent').textContent = r.tangent || 'none'
    q('#explorer-note').textContent = r.note
    const explanation = s.tangent ? explainSlope(s.tangent, level.value as Level) : null
    q('#explorer-explain').innerHTML = explanation
      ? `<p class="explorer-explain-title">${escapeHtml(explanation.title)}</p>${explanation.lines.map((l) => `<p>${escapeHtml(l)}</p>`).join('')}`
      : ''
  }

  // Click or tap either graph, or type x, to move the point (dragging comes in a later ticket).
  function pick(canvas: HTMLCanvasElement, event: PointerEvent): void {
    const box = canvas.getBoundingClientRect()
    const x = screenToWorld(controls.view(), event.clientX - box.left, 0, box.width, box.height).x
    store.setSelectedX(Math.round(Math.min(X_LIMIT, Math.max(-X_LIMIT, x)) * 100) / 100)
  }
  for (const canvas of [top, bottom]) {
    canvas.addEventListener('click', (event) => pick(canvas, event as unknown as PointerEvent))
  }
  xBox.addEventListener('input', () => {
    const v = xBox.valueAsNumber
    if (Number.isFinite(v)) store.setSelectedX(Math.min(X_LIMIT, Math.max(-X_LIMIT, v)))
  })
  level.addEventListener('change', render)
  store.subscribe(render)
  render()

  return { render, store, setExpression: (text: string) => expressionInput.set(text) }
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}
