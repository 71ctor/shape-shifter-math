// slope.ts: Simulation 2, "Slope of a curve".
// The student picks f and moves x (slider, or drag on the graph). The page draws
// the tangent line at that point and shows the slope live, with a short
// explanation of why it changes. The maths is in maths.ts, the drawing in graph.ts.
import { drawGraph, attachViewControls, screenToWorld, worldToScreen, type GraphColors } from './graph.ts'
import { attachInspector } from './graph-inspect.ts'
import { attachNumberBox } from './sliders.ts'
import { FUNCTIONS, tangentLine, slopeText, slopeExplanation } from './maths.ts'

export interface SimColors {
  graph: GraphColors
  mine: string
  target: string
}

// Where the point can go: the same −10 to 10 as the sliders in Simulation 1.
export const X_MIN = -10
export const X_MAX = 10
const X_STEP = 0.01

export function createSlopeSim(root: HTMLElement, colors: () => SimColors) {
  root.innerHTML = `
    <div class="graph-panel">
      <canvas id="slope-graph" role="img"
        aria-label="Graph of the curve with its tangent line at the chosen point. The slope and an explanation are next to the graph. Arrow keys move the view, plus and minus zoom."></canvas>
      <div class="graph-foot">
        <ul class="legend">
          <li><span class="swatch swatch-mine" aria-hidden="true"></span>The curve y = f(x)</li>
          <li><span class="swatch swatch-tangent" aria-hidden="true"></span>Tangent line at your point</li>
        </ul>
        <div class="view-controls" id="slope-view" role="group" aria-label="Graph view"></div>
      </div>
    </div>
    <section class="controls panel" aria-label="Slope controls">
      <p class="formula">Slope of y = f(x) at one point</p>
      <p id="slope-value" class="equation"></p>
      <p id="slope-explain" class="description" aria-live="polite"></p>
      <label class="slider">
        <span>f(x)</span>
        <select id="slope-fn">
          ${Object.entries(FUNCTIONS).map(([key, f]) => `<option value="${key}">${f.label}</option>`).join('')}
        </select>
      </label>
      <div class="slider">
        <label for="slope-x">x: where to measure the slope</label>
        <input id="slope-x" type="range" min="${X_MIN}" max="${X_MAX}" step="${X_STEP}" value="1">
        <input id="slope-x-box" type="number" class="value-box" step="any"
          aria-valuemin="${X_MIN}" aria-valuemax="${X_MAX}"
          aria-label="x value, from ${X_MIN} to ${X_MAX}">
      </div>
      <p class="tip">Tip: drag the point to move it. Drag the rest of the graph to pan it.</p>
    </section>
    <section class="panel try" aria-labelledby="slope-try-title">
      <h2 id="slope-try-title">Try this</h2>
      <ol>
        <li>Pick x² and move x to 0. Why is the slope 0 there?</li>
        <li>Move x to 2, then to −2. What changes about the slope, and what stays the same?</li>
        <li>Pick sin x. Find two places where the slope is 0.</li>
        <li>Pick |x| and move x across 0. What happens to the slope?</li>
      </ol>
    </section>
  `

  const canvas = root.querySelector<HTMLCanvasElement>('#slope-graph')!
  const select = root.querySelector<HTMLSelectElement>('#slope-fn')!
  const slider = root.querySelector<HTMLInputElement>('#slope-x')!
  const xBox = root.querySelector<HTMLInputElement>('#slope-x-box')!
  const value = root.querySelector<HTMLParagraphElement>('#slope-value')!
  const explain = root.querySelector<HTMLParagraphElement>('#slope-explain')!

  // The real x. A typed value is kept exactly, even though the slider can only
  // show its nearest 0.01 step.
  let xValue = Number(slider.value)
  const x = () => xValue
  function setX(v: number): void {
    xValue = v
    slider.value = String(v)
  }

  // Zoom buttons, wheel and keys. Dragging the graph pans it. Dragging the point itself moves the point.
  const nearPoint = (event: PointerEvent): boolean => {
    const box = canvas.getBoundingClientRect()
    const p = worldToScreen(viewControls.view(), x(), FUNCTIONS[select.value].fn(x()), box.width, box.height)
    return Math.hypot(p.x - (event.clientX - box.left), p.y - (event.clientY - box.top)) <= (event.pointerType === 'mouse' ? 14 : 26)
  }
  const viewControls = attachViewControls(canvas, root.querySelector('#slope-view')!, () => render(), {
    hooks: { claim: nearPoint, onTap: (e) => { keep.stick(e) } },
  })
  const keep = attachInspector(canvas, () => viewControls.view(), () => [{ id: select.value, fn: FUNCTIONS[select.value].fn, color: colors().mine }])

  // Redraws the curve, the tangent and the point, and updates the slope number.
  function render(): void {
    const fname = select.value
    const f = FUNCTIONS[fname].fn
    const c = colors()
    const tangent = tangentLine(fname, x())
    drawGraph(
      canvas,
      [
        { fn: f, color: c.mine, width: 3 },
        ...(tangent ? [{ fn: tangent, color: c.target, width: 2.5 }] : []),
      ],
      c.graph,
      [{ x: x(), y: f(x()), color: c.target }],
      viewControls.view(),
    )
    if (document.activeElement !== xBox) xBox.value = String(x()) // do not fight the student's typing
    slider.setAttribute('aria-valuetext', `x equals ${x() < 0 ? 'minus ' : ''}${Math.abs(x())}`)
    value.textContent = `Slope = ${slopeText(fname, x())}`
    value.style.setProperty('--chars', String(value.textContent.length))
  }

  // Tells screen readers why, on release (not on every step of a drag).
  function announce(): void {
    explain.textContent = slopeExplanation(select.value, x())
  }

  slider.addEventListener('input', () => {
    xValue = Number(slider.value)
    render()
  })
  slider.addEventListener('change', announce)
  attachNumberBox(xBox, X_MIN, X_MAX, x, (v) => {
    setX(v)
    render()
  })
  xBox.addEventListener('change', announce)
  select.addEventListener('change', () => {
    render()
    announce()
  })

  // Drag on the graph: the pointer's x position becomes the new x (rounded to 0.01).
  let dragging = false
  function moveTo(event: PointerEvent): void {
    const box = canvas.getBoundingClientRect()
    const worldX = screenToWorld(viewControls.view(), event.clientX - box.left, 0, box.width, box.height).x
    setX(Math.round(Math.min(X_MAX, Math.max(X_MIN, worldX)) * 100) / 100)
    render()
  }
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (!nearPoint(event)) return // anywhere else the press pans the graph
    dragging = true
    canvas.setPointerCapture(event.pointerId)
    moveTo(event)
  })
  canvas.addEventListener('pointermove', (event) => {
    if (dragging) moveTo(event)
  })
  canvas.addEventListener('pointerup', () => {
    dragging = false
    announce()
  })

  render()
  announce()

  return {
    render,
    // For "Show me" in the knowledge check.
    show(fname: string, newX: number): void {
      select.value = fname
      setX(newX)
      render()
      announce()
    },
  }
}
