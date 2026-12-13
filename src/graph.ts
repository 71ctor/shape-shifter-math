// graph.ts: draws functions on a canvas, and lets the student zoom and pan.
// "World" = maths coordinates. "Screen" = canvas pixels, (0, 0) in the top-left corner.
// The "view" says which part of the world is on screen: its centre (cx, cy) and
// how far it reaches left and right of the centre (half). It starts at x and y
// from −10 to 10.

import { MAX_BISECT, poleBetween as poleAt } from './engine/poles.ts'

export type Fn = (x: number) => number

// One line to draw on the graph.
export interface Curve {
  fn: Fn
  id?: string // names the curve for the sample cache
  line?: { slope: number; intercept: number } // a straight line, drawn without sampling (fn must match)
  color: string
  width: number
  dashed?: boolean
  dots?: boolean // a dotted line (short dashes), so a second line differs from a dashed one by pattern
}

// A dot drawn on top of the curves, e.g. the point where Simulation 2 measures the slope.
export interface Point {
  x: number
  y: number
  color: string
  label?: string // short text drawn next to the dot (key points)
  small?: boolean // a smaller dot (key points)
  hollow?: boolean // a ring only: the curve has no value at this x
  shape?: 'circle' | 'square' | 'triangle' // default circle; a square lets a second marker differ by shape, not only colour
}

// Colours for the parts of the graph that are not curves.
// main.ts reads them from CSS variables, so they follow the light or dark theme.
export interface GraphColors {
  background: string
  grid: string
  axis: string
  label: string
}

const LIGHT: GraphColors = { background: '#fff', grid: '#e5e7eb', axis: '#6b7280', label: '#6b7280' }

// ---------------------------------------------------------------------------
// View maths (pure, tested in tests/view.test.ts)

export interface View {
  cx: number // world x at the centre of the screen
  cy: number // world y at the centre of the screen
  half: number // world distance from the centre to the left or right edge
  halfY?: number // half the world height, for a y scale of its own; without it both axes share one scale
}

export const DEFAULT_VIEW: View = { cx: 0, cy: 0, half: 10 }
export const MIN_HALF = 1 // most zoomed in: x from −1 to 1
export const MAX_HALF = 100 // most zoomed out: x from −100 to 100
const MAX_CENTRE = 1000 // do not pan further than this

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

// Zooms by `factor` (below 1 zooms in, above 1 zooms out). The `anchor` point
// stays at the same place on screen, so wheel zoom goes towards the mouse.
export function zoomView(v: View, factor: number, anchor: { x: number; y: number } = { x: v.cx, y: v.cy }): View {
  const half = clamp(v.half * factor, MIN_HALF, MAX_HALF)
  const k = half / v.half
  return {
    cx: clamp(anchor.x + (v.cx - anchor.x) * k, -MAX_CENTRE, MAX_CENTRE),
    cy: clamp(anchor.y + (v.cy - anchor.y) * k, -MAX_CENTRE, MAX_CENTRE),
    half,
  }
}

// Moves the view by (dx, dy) world units.
export function panView(v: View, dx: number, dy: number): View {
  return { ...v, cx: clamp(v.cx + dx, -MAX_CENTRE, MAX_CENTRE), cy: clamp(v.cy + dy, -MAX_CENTRE, MAX_CENTRE) }
}

// World coordinates of a pixel on a w × h canvas. y on screen grows downward.
export function screenToWorld(v: View, px: number, py: number, w: number, h: number): { x: number; y: number } {
  const halfY = v.halfY ?? (v.half * h) / w
  return { x: v.cx - v.half + (px / w) * 2 * v.half, y: v.cy + halfY - (py / h) * 2 * halfY }
}

// The pixel of a world point on a w × h canvas (the opposite of screenToWorld).
export function worldToScreen(v: View, x: number, y: number, w: number, h: number): { x: number; y: number } {
  const halfY = v.halfY ?? (v.half * h) / w
  return { x: ((x - (v.cx - v.half)) / (2 * v.half)) * w, y: ((v.cy + halfY - y) / (2 * halfY)) * h }
}

// A "nice" gap between axis labels (1, 2 or 5 times a power of 10), so that
// about 10 labels fit across the view. The default view gets 2, like before.
export function niceStep(span: number): number {
  const raw = span / 10
  const mag = 10 ** Math.floor(Math.log10(raw))
  for (const m of [1, 2, 5, 10]) if (m * mag >= raw * 0.999) return m * mag
  return 10 * mag
}

// Number of decimals in the step itself: 0.25 has 2, 0.5 has 1, 2 has 0.
export const decimalsFor = (step: number) => (String(step).split('.')[1] ?? '').length

// The multiples of `step` between min and max, without floating point noise.
export function ticks(min: number, max: number, step: number): number[] {
  const out: number[] = []
  const d = decimalsFor(step)
  for (let k = Math.ceil(min / step); k * step <= max + 1e-9; k++) out.push(Number((k * step).toFixed(d)))
  return out
}

// An axis label, e.g. "0.4", "2.5" or "−20" (no extra zeros like "3.0").
export function formatTick(value: number, step: number): string {
  return String(Number(value.toFixed(decimalsFor(step)))).replace('-', '−')
}

// Short text about what is on screen, e.g. "x from −10 to 10, y from −10 to 10".
export function describeView(v: View): string {
  const r = (n: number) => String(Math.round(n * 100) / 100).replace('-', '−')
  return `x from ${r(v.cx - v.half)} to ${r(v.cx + v.half)}, y from ${r(v.cy - v.half)} to ${r(v.cy + v.half)}`
}

// ---------------------------------------------------------------------------
// Drawing

// True when two neighbouring points of a curve are both off the canvas on
// opposite sides (one above the top, one below the bottom). That is a jump
// across an asymptote, like 1/x at 0, so no line is drawn between them.
export function breakBetween(sy1: number, sy2: number, h: number): boolean {
  return (sy1 < 0 && sy2 > h) || (sy1 > h && sy2 < 0)
}

// Clears the canvas, draws grid, axes and labels for the view, then every curve and dot.
export function drawGraph(
  canvas: HTMLCanvasElement,
  curves: Curve[],
  colors: GraphColors = LIGHT,
  points: Point[] = [],
  view: View = DEFAULT_VIEW,
): void {
  // Match the canvas pixel size to its on-screen size times devicePixelRatio,
  // so lines stay sharp on phones. Setting width/height also clears it.
  const dpr = window.devicePixelRatio || 1
  const w = canvas.clientWidth
  const h = canvas.clientHeight
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0) // from here on we draw in CSS pixels
  if (w === 0 || h === 0) return // hidden screen: nothing to draw yet

  paintBackdrop(ctx, w, h, colors, view)
  for (const curve of curves) paintCurve(ctx, curve, w, h, view)
  paintPoints(ctx, points, colors, view, w, h)
  canvas.dispatchEvent(new Event('graphdrawn'))
}

// Background, grid, axes and labels, in CSS pixels. Used by drawGraph and by the layered graph.
export function paintBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, colors: GraphColors, view: View): void {
  // World to screen mapping for this view. Screen y grows downward, so y is flipped.
  const halfY = view.halfY ?? (view.half * h) / w
  const left = view.cx - view.half
  const top = view.cy + halfY
  const toX = (x: number) => ((x - left) / (2 * view.half)) * w
  const toY = (y: number) => ((top - y) / (2 * halfY)) * h

  ctx.fillStyle = colors.background
  ctx.fillRect(0, 0, w, h)

  // Labels every `step`, thin grid lines every half step.
  const step = niceStep(2 * view.half)
  const minor = step / 2
  ctx.strokeStyle = colors.grid
  ctx.lineWidth = 1
  for (const x of ticks(left, view.cx + view.half, minor)) line(ctx, toX(x), 0, toX(x), h)
  const stepY = view.halfY === undefined ? step : niceStep(2 * view.halfY)
  for (const y of ticks(view.cy - halfY, top, stepY / 2)) line(ctx, 0, toY(y), w, toY(y))

  // Axes: darker lines through the origin, when it is on screen.
  ctx.strokeStyle = colors.axis
  ctx.lineWidth = 1.5
  line(ctx, toX(0), 0, toX(0), h)
  line(ctx, 0, toY(0), w, toY(0))

  // Labels sit next to the axes. When an axis is off screen, they stay at the edge.
  ctx.fillStyle = colors.label
  ctx.font = '11px system-ui, sans-serif'
  const labelY = clamp(toY(0) + 14, 12, h - 4)
  const labelX = clamp(toX(0) + 5, 2, w - 36)
  for (const x of ticks(left, view.cx + view.half, step)) {
    if (x !== 0) ctx.fillText(formatTick(x, step), toX(x) - 4, labelY)
  }
  for (const y of ticks(view.cy - halfY, top, stepY)) {
    if (y !== 0) ctx.fillText(formatTick(y, stepY), labelX, toY(y) + 4)
  }
}

// Extra marks behind the curves: shaded ranges where f has no value, and dashed lines for asymptotes.
export interface Marks {
  bands: Array<[number, number]> // x ranges to shade
  vertical: number[] // x of each vertical asymptote
  horizontal: number[] // y of each horizontal asymptote
  color: string
}

export function paintMarks(ctx: CanvasRenderingContext2D, marks: Marks, view: View, w: number, h: number): void {
  ctx.save()
  ctx.fillStyle = marks.color
  ctx.globalAlpha = 0.14
  for (const [from, to] of marks.bands) {
    const x0 = worldToScreen(view, from, 0, w, h).x
    const x1 = worldToScreen(view, to, 0, w, h).x
    ctx.fillRect(x0, 0, x1 - x0, h)
  }
  ctx.globalAlpha = 1
  ctx.strokeStyle = marks.color
  ctx.lineWidth = 1.5
  ctx.setLineDash([8, 6])
  for (const v of marks.vertical) {
    const x = worldToScreen(view, v, 0, w, h).x
    line(ctx, x, 0, x, h)
  }
  for (const v of marks.horizontal) {
    const y = worldToScreen(view, 0, v, w, h).y
    line(ctx, 0, y, w, y)
  }
  ctx.restore()
}

// Dots: filled circles with a ring in the background colour, so they stand out.
export function paintPoints(ctx: CanvasRenderingContext2D, points: Point[], colors: GraphColors, view: View, w: number, h: number): void {
  const halfY = view.halfY ?? (view.half * h) / w
  const toX = (x: number) => ((x - (view.cx - view.half)) / (2 * view.half)) * w
  const toY = (y: number) => ((view.cy + halfY - y) / (2 * halfY)) * h
  for (const p of points) {
    ctx.beginPath()
    const r = p.small ? 4 : 7
    if (p.shape === 'square') ctx.rect(toX(p.x) - 7, toY(p.y) - 7, 14, 14)
    else if (p.shape === 'triangle') {
      ctx.moveTo(toX(p.x), toY(p.y) - 9)
      ctx.lineTo(toX(p.x) + 8, toY(p.y) + 6)
      ctx.lineTo(toX(p.x) - 8, toY(p.y) + 6)
      ctx.closePath()
    }
    else ctx.arc(toX(p.x), toY(p.y), r, 0, 2 * Math.PI)
    if (p.hollow) {
      ctx.lineWidth = 3
      ctx.strokeStyle = p.color
      ctx.stroke()
      continue
    }
    ctx.fillStyle = p.color
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = colors.background
    ctx.stroke()
  }
  // Labels last, so no dot covers the text of another.
  ctx.font = '12px system-ui, sans-serif'
  ctx.fillStyle = colors.label
  for (const p of points) if (p.label) ctx.fillText(p.label, toX(p.x) + 8, toY(p.y) - 8)
}

// Poles and domain edges can sit between two pixel columns. When two neighbours change sign, or one
// is undefined, the interval is halved up to MAX_BISECT times to see what is really there.
// All the extra evaluations of one curve share one budget, so a frame stays fast.
export { MAX_BISECT }
export const EXTRA_EVALS_MAX = 1200 // extra evaluations of fn for one curve in one frame

// True when f has a pole between xa and xb (see poleBetween in engine/poles.ts).
export function polesBetween(fn: Fn, xa: number, ya: number, xb: number, yb: number, spend: () => boolean): boolean {
  return poleAt(fn, xa, ya, xb, yb, spend) !== null
}

// The last x between a defined x (xGood) and an undefined x (xBad) where fn is still finite.
function edgeBetween(fn: Fn, xGood: number, xBad: number, spend: () => boolean): { x: number; y: number } | null {
  let lo = xGood
  let hi = xBad
  let y = fn(xGood)
  for (let i = 0; i < MAX_BISECT; i++) {
    if (!spend()) break
    const m = (lo + hi) / 2
    const fm = fn(m)
    if (Number.isFinite(fm)) { lo = m; y = fm } else hi = m
  }
  return lo === xGood ? null : { x: lo, y }
}

// Samples one function at every screen pixel column and returns the pieces to
// draw, as lists of screen points. A new piece starts after any undefined or
// infinite value and across a pole, so no line is ever drawn over a gap.
export function curveSegments(fn: Fn, view: View, w: number, h: number): Array<Array<[number, number]>> {
  const halfY = view.halfY ?? (view.half * h) / w
  const left = view.cx - view.half
  const top = view.cy + halfY
  const toX = (x: number) => ((x - left) / (2 * view.half)) * w
  const toY = (y: number) => ((top - y) / (2 * halfY)) * h
  const segments: Array<Array<[number, number]>> = []
  let current: Array<[number, number]> | null = null
  let lastX = 0 // world x of the previous column
  let lastY = 0 // world y of the previous point
  let lastRaw = 0 // screen y of the previous point, before clamping
  let lastOk = false // was the previous column defined?
  let budget = EXTRA_EVALS_MAX
  const spend = () => budget-- > 0
  const screen = (x: number, y: number): [number, number] => [toX(x), clamp(toY(y), -h, 2 * h)]
  for (let px = 0; px <= w; px++) {
    const x = left + (px / w) * 2 * view.half // screen column back to world x
    const y = fn(x)
    if (!Number.isFinite(y)) {
      if (lastOk && current) {
        const edge = edgeBetween(fn, lastX, x, spend) // run the curve up to the edge of its domain
        if (edge) current.push(screen(edge.x, edge.y))
      }
      current = null // skip bad points and lift the pen
      lastOk = false
      lastX = x
      continue
    }
    const rawY = toY(y)
    if (current && (breakBetween(lastRaw, rawY, h) || poleBetween(lastY, y, lastRaw, rawY, h))) current = null
    else if (current && Math.sign(lastY) * Math.sign(y) < 0 && polesBetween(fn, lastX, lastY, x, y, spend)) current = null
    // Keep far-off points near the canvas, so very steep curves still draw cleanly.
    const point = screen(x, y)
    if (current) current.push(point)
    else {
      current = []
      if (!lastOk && px > 0) {
        const edge = edgeBetween(fn, x, lastX, spend) // start at the edge of the domain
        if (edge) current.push(screen(edge.x, edge.y))
      }
      current.push(point)
      segments.push(current)
    }
    lastX = x
    lastY = y
    lastRaw = rawY
    lastOk = true
  }
  return segments
}

// The two end points of y = slope x + intercept across the canvas, in screen pixels. The line is
// cut to three screen heights above and below the canvas, so a very steep line keeps its true slope.
export function lineSegment(line: { slope: number; intercept: number }, view: View, w: number, h: number): Array<Array<[number, number]>> {
  const halfY = view.halfY ?? (view.half * h) / w
  const toX = (x: number) => ((x - (view.cx - view.half)) / (2 * view.half)) * w
  const toY = (y: number) => ((view.cy + halfY - y) / (2 * halfY)) * h
  let x1 = view.cx - view.half
  let x2 = view.cx + view.half
  const { slope, intercept } = line
  if (!Number.isFinite(slope) || !Number.isFinite(intercept)) return []
  if (slope !== 0) {
    const xa = (view.cy - 3 * halfY - intercept) / slope
    const xb = (view.cy + 3 * halfY - intercept) / slope
    x1 = Math.max(x1, Math.min(xa, xb))
    x2 = Math.min(x2, Math.max(xa, xb))
    if (x1 > x2) return []
  }
  return [[[toX(x1), toY(slope * x1 + intercept)], [toX(x2), toY(slope * x2 + intercept)]]]
}

// A pole such as tan(x) at pi/2 flips sign with a jump taller than the canvas,
// even when only one of the two samples is on screen.
function poleBetween(y1: number, y2: number, sy1: number, sy2: number, h: number): boolean {
  return Math.sign(y1) * Math.sign(y2) < 0 && Math.abs(sy2 - sy1) > h
}

// Draws one function by sampling it at every screen pixel column. `segments` can be passed in
// when the caller has them cached; a straight `line` curve is drawn with two points.
export function paintCurve(
  ctx: CanvasRenderingContext2D,
  curve: Curve,
  w: number,
  h: number,
  view: View,
  segments?: Array<Array<[number, number]>>,
): void {
  ctx.strokeStyle = curve.color
  ctx.lineWidth = curve.width
  ctx.setLineDash(curve.dots ? [2, 5] : curve.dashed ? [6, 6] : [])
  ctx.beginPath()
  for (const segment of segments ?? (curve.line ? lineSegment(curve.line, view, w, h) : curveSegments(curve.fn, view, w, h))) {
    segment.forEach(([sx, sy], i) => (i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy)))
  }
  ctx.stroke()
  ctx.setLineDash([])
}

// Small helper: one straight line from (x1, y1) to (x2, y2).
function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}

// ---------------------------------------------------------------------------
// View controls: zoom buttons, mouse wheel, drag to pan, and keys.

const ZOOM_STEP = 1.25

// Dragging with the left mouse button or one finger pans a graph, like most graphing tools. A press that
// does not move (a tap or click) is passed to `onTap`. `claim` lets a page keep a press for itself, for
// example a press on the selected point, which drags the point and does not pan.
// `get` and `set` read and write the view. `xOnly` keeps the vertical position (for linked graphs).
export interface PanHooks {
  claim?: (event: PointerEvent) => boolean
  onTap?: (event: PointerEvent) => void
  onDouble?: (event: MouseEvent) => void
  onEnd?: (moved: boolean) => void
}
const TAP_SLOP = 4 // pixels a press may move and still count as a tap

export function attachPan(
  canvas: HTMLCanvasElement,
  get: () => View,
  set: (v: View) => void,
  xOnly = false,
  hooks: PanHooks = {},
): void {
  let last: { x: number; y: number } | null = null
  let origin = { x: 0, y: 0 }
  let moved = false
  canvas.style.touchAction = 'none' // a finger on the graph pans the graph, not the page
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (!event.isPrimary || hooks.claim?.(event)) return
    last = origin = { x: event.clientX, y: event.clientY }
    moved = false
    canvas.setPointerCapture(event.pointerId)
  })
  canvas.addEventListener('pointermove', (event) => {
    if (!last) return
    if (!moved && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) < TAP_SLOP) return
    moved = true
    canvas.classList.add('panning')
    const view = get()
    const box = canvas.getBoundingClientRect()
    const perPixel = (2 * view.half) / box.width
    set(panView(view, -(event.clientX - last.x) * perPixel, xOnly ? 0 : (event.clientY - last.y) * perPixel))
    last = { x: event.clientX, y: event.clientY }
  })
  const stop = (event: PointerEvent) => {
    if (!last) return
    const wasMoved = moved
    last = null
    moved = false
    canvas.classList.remove('panning')
    if (event.type === 'pointerup' && !wasMoved) hooks.onTap?.(event)
    hooks.onEnd?.(wasMoved)
  }
  canvas.addEventListener('pointerup', stop)
  canvas.addEventListener('pointercancel', stop)
  if (hooks.onDouble) canvas.addEventListener('dblclick', hooks.onDouble)
}

// Adds Zoom in, Zoom out and Reset view buttons into `bar`, and wheel and key
// handling on the canvas. Dragging pans (also on `linked` canvases that share the x range). It also
// adds an Expand button. `hooks` and `linkedHooks` let a page react to taps and claim presses.
// `onChange` runs after every change, so the page can redraw.
export function attachViewControls(
  canvas: HTMLCanvasElement,
  bar: HTMLElement,
  onChange: () => void,
  options: { linked?: HTMLCanvasElement[]; hooks?: PanHooks; linkedHooks?: PanHooks[] } = {},
): { view: () => View; setView: (v: View) => void } {
  let view = DEFAULT_VIEW

  bar.innerHTML = `
    <button type="button" class="view-btn" data-zoom="in" aria-label="Zoom in"><span aria-hidden="true">+</span></button>
    <button type="button" class="view-btn" data-zoom="out" aria-label="Zoom out"><span aria-hidden="true">−</span></button>
    <button type="button" class="view-btn view-reset">Reset view</button>
    <span class="view-range" aria-live="polite"></span>
  `
  const range = bar.querySelector<HTMLElement>('.view-range')!

  // Caption text. Only updated after a finished action, so screen readers are not flooded.
  const caption = () => (range.textContent = describeView(view))

  function set(next: View, announce = true): void {
    view = next
    onChange()
    if (announce) caption()
  }

  bar.querySelector('[data-zoom="in"]')!.addEventListener('click', () => set(zoomView(view, 1 / ZOOM_STEP)))
  bar.querySelector('[data-zoom="out"]')!.addEventListener('click', () => set(zoomView(view, ZOOM_STEP)))
  bar.querySelector('.view-reset')!.addEventListener('click', () => set(DEFAULT_VIEW))

  // Mouse wheel: zoom towards the mouse pointer.
  let wheelTimer: ReturnType<typeof setTimeout> | undefined
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault() // zoom the graph, do not scroll the page
      const box = canvas.getBoundingClientRect()
      const anchor = screenToWorld(view, event.clientX - box.left, event.clientY - box.top, box.width, box.height)
      set(zoomView(view, event.deltaY > 0 ? ZOOM_STEP : 1 / ZOOM_STEP, anchor), false)
      clearTimeout(wheelTimer)
      wheelTimer = setTimeout(caption, 300) // announce once the wheel stops
    },
    { passive: false },
  )

  // Drag pans every graph. The linked canvases (the derivative graph) move the x range only.
  attachPan(canvas, () => view, (v) => set(v, false), false, { ...options.hooks, onEnd: (moved) => { if (moved) caption() } })
  ;(options.linked ?? []).forEach((other, i) => attachPan(other, () => view, (v) => set(v, false), true, options.linkedHooks?.[i]))

  // Keys when the graph has focus: arrows move the view, + and − zoom, 0 resets.
  canvas.tabIndex = 0
  canvas.addEventListener('keydown', (event) => {
    const move = view.half / 5
    const actions: Record<string, () => View> = {
      ArrowLeft: () => panView(view, -move, 0),
      ArrowRight: () => panView(view, move, 0),
      ArrowUp: () => panView(view, 0, move),
      ArrowDown: () => panView(view, 0, -move),
      '+': () => zoomView(view, 1 / ZOOM_STEP),
      '=': () => zoomView(view, 1 / ZOOM_STEP),
      '-': () => zoomView(view, ZOOM_STEP),
      '0': () => DEFAULT_VIEW,
    }
    const action = actions[event.key]
    if (!action) return
    event.preventDefault() // arrows would otherwise scroll the page
    set(action())
  })

  attachExpand(canvas, onChange)
  for (const other of options.linked ?? []) attachExpand(other, onChange)

  caption()
  // Sets the view from outside (a shared link). The numbers are kept inside the zoom and pan limits.
  const setView = (v: View) => set({ cx: clamp(v.cx, -MAX_CENTRE, MAX_CENTRE), cy: clamp(v.cy, -MAX_CENTRE, MAX_CENTRE), half: clamp(v.half, MIN_HALF, MAX_HALF) })
  return { view: () => view, setView }
}

// ---------------------------------------------------------------------------
// Expand: a button on the graph that fills the window with its panel. Escape or the button closes it.
// `redraw` runs after the size changes, so the canvas is drawn again at the new size.
export function attachExpand(canvas: HTMLCanvasElement, redraw: () => void): void {
  const panel = canvas.closest<HTMLElement>('.graph-panel')
  const holder = canvas.parentElement
  if (!panel || !holder) return
  const button = document.createElement('button')
  button.type = 'button'
  button.className = 'graph-expand'
  const label = (open: boolean) => {
    button.textContent = open ? 'Close full view' : 'Expand'
    button.setAttribute('aria-label', open ? 'Close the full view of this graph' : 'Expand this graph to the full window')
    button.setAttribute('aria-expanded', String(open))
  }
  label(false)
  const set = (open: boolean) => {
    panel.classList.toggle('expanded', open)
    document.documentElement.classList.toggle('graph-expanded-open', open)
    label(open)
    redraw()
    requestAnimationFrame(() => {
      redraw()
      window.dispatchEvent(new Event('resize'))
    })
  }
  button.addEventListener('click', () => set(!panel.classList.contains('expanded')))
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && panel.classList.contains('expanded')) {
      set(false)
      button.focus()
    }
  })
  holder.append(button)
}
