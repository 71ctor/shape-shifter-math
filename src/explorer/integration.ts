// integration.ts: the Integration view. integrationModel is pure (text and rectangles for one state);
// createIntegration wires it to the page. Sums are always called approximate. A value is called exact only
// when it comes from an antiderivative (src/engine/integrate.ts).
import { parseFunction } from '../engine/expression.ts'
import { riemannSum, antiderivative, exactIntegral, MAX_N, type Rule, type Rect } from '../engine/integrate.ts'
import { accumulate, slopeOfA, type Accumulation } from '../engine/accumulate.ts'
import { toNotation } from './readout.ts'
import { toText } from '../engine/derivative.ts'
import { skipLink } from './skip.ts'
import { createAnnouncer, toFraction } from './announce.ts'
import { attachSuperscriptTyping } from '../lab/superscript.ts'
import { drawGraph, attachRightPan, attachExpand, worldToScreen, DEFAULT_VIEW, attachViewControls, type GraphColors, type Curve, type View } from '../graph.ts'

export interface IntegrationInput {
  text: string
  a: number
  b: number
  n: number
  rule: Rule
}

export type IntegrationModel =
  | { ok: false; message: string }
  | {
      ok: true
      fn: (x: number) => number
      rects: Rect[]
      sumText: string // always says approximate
      exactText: string // says exact only when it comes from an antiderivative
      antiderivativeText: string
      differenceText: string
      below: number // how many rectangles are below the axis (they count as negative)
      description: string // one text for screen readers: bounds, n, rule, sum, exact value
    }

// Six significant digits, no float noise.
export function fmt(v: number): string {
  if (Math.abs(v) < 1e-12) return '0'
  return String(Number(v.toPrecision(6))).replace('-', '−')
}

const RULE_NAME: Record<Rule, string> = { left: 'left', right: 'right', midpoint: 'midpoint' }

export function integrationModel(input: IntegrationInput): IntegrationModel {
  const parsed = parseFunction(input.text)
  if (!parsed.ok) return { ok: false, message: parsed.message }
  const result = riemannSum(parsed.fn, input.a, input.b, input.n, input.rule)
  if (!result.ok) return { ok: false, message: result.message }
  const exact = exactIntegral(parsed.tree, input.a, input.b)
  const anti = antiderivative(parsed.tree)
  return {
    ok: true,
    fn: parsed.fn,
    rects: result.rects,
    sumText: `Approximate sum (${RULE_NAME[input.rule]} rule, ${input.n} rectangles): ${fmt(result.sum)}`,
    exactText: exact === null
      ? 'Exact value: not known for this function. Only the approximate sum is shown.'
      : `Exact value, from the antiderivative: ${fmt(exact)}`,
    antiderivativeText: anti.ok ? `∫ ${toNotation(toText(parsed.tree))} dx = ${toNotation(anti.text)} + C` : '',
    differenceText: exact === null ? '' : `Difference between the sum and the exact value: ${fmt(Math.abs(result.sum - exact))}`,
    below: result.rects.filter((r) => r.height < 0).length,
    description: describeIntegration(input, result.sum, exact, result.rects.filter((r) => r.height < 0).length),
  }
}

// The screen reader text for one state. The numbers use the same rounding (fmt) as the readout.
export function describeIntegration(input: IntegrationInput, sum: number, exact: number | null, below: number): string {
  const parts = [
    `Area under f(x) = ${toNotation(input.text.replace(/^\s*(f\(x\)|y)\s*=\s*/, ''))} from x = ${fmt(input.a)} to x = ${fmt(input.b)}, ${RULE_NAME[input.rule]} rule, ${input.n} ${input.n === 1 ? 'rectangle' : 'rectangles'}.`,
    `Approximate sum ${fmt(sum)}.`,
  ]
  if (exact === null) parts.push('The exact value is not known for this function.')
  else {
    const fraction = toFraction(exact)
    parts.push(`Exact value ${fmt(exact)}${fraction ? `, which is ${fraction}` : ''}, from the antiderivative.`)
  }
  if (below > 0) parts.push(`${below} ${below === 1 ? 'rectangle is' : 'rectangles are'} below the axis and count as negative area.`)
  return parts.join(' ')
}

// The text under the graph of A: the value at x, the slope of the tangent to A next to f(x), and where A stops.
export function accumulationLines(acc: Accumulation, f: (x: number) => number, x: number): { lines: string[]; value: number; slope: number } {
  if (!acc.ok) return { lines: [acc.message], value: NaN, slope: NaN }
  const value = acc.at(x)
  const slope = Number.isFinite(value) ? slopeOfA(acc.at, x) : NaN
  const stops = acc.stops.map((s) => s.message)
  if (!Number.isFinite(value)) return { lines: [`A has no value at x = ${fmt(x)}.`, ...stops], value, slope }
  const fx = f(x)
  return {
    lines: [
      `A(${fmt(x)}) is about ${fmt(value)}. This is a numerical approximation of the area from a = ${fmt(acc.a)}.`,
      `Slope of A at x = ${fmt(x)}: about ${fmt(Number(slope.toPrecision(4)))}. f(${fmt(x)}) = ${Number.isFinite(fx) ? fmt(Number(fx.toPrecision(4))) : 'undefined'}.`,
      'The slope of the area function is the height of f. That is the Fundamental Theorem of Calculus.',
      ...stops,
    ],
    value,
    slope,
  }
}

// Draws the rectangles on a canvas that drawGraph has just painted. Positive area has a solid light fill.
// Negative area has diagonal hatching and a dashed outline, so it differs by pattern and not colour alone.
export function paintRects(ctx: CanvasRenderingContext2D, rects: Rect[], view: View, w: number, h: number, fill: string, stroke: string): void {
  for (const r of rects) {
    const p0 = worldToScreen(view, r.x0, 0, w, h)
    const p1 = worldToScreen(view, r.x1, r.height, w, h)
    const x = Math.min(p0.x, p1.x)
    const y = Math.min(p0.y, p1.y)
    const rw = Math.abs(p1.x - p0.x)
    const rh = Math.abs(p1.y - p0.y)
    ctx.save()
    ctx.strokeStyle = stroke
    ctx.fillStyle = fill
    ctx.lineWidth = 1
    if (r.height >= 0) {
      ctx.globalAlpha = 0.25
      ctx.fillRect(x, y, rw, rh)
      ctx.globalAlpha = 1
      ctx.setLineDash([])
      ctx.strokeRect(x, y, rw, rh)
    } else {
      ctx.beginPath()
      ctx.rect(x, y, rw, rh)
      ctx.clip()
      ctx.globalAlpha = 0.6
      ctx.beginPath()
      for (let d = -rh; d < rw + rh; d += 6) {
        ctx.moveTo(x + d, y)
        ctx.lineTo(x + d + rh, y + rh)
      }
      ctx.stroke()
      ctx.restore()
      ctx.save()
      ctx.strokeStyle = stroke
      ctx.setLineDash([4, 3])
      ctx.strokeRect(x, y, rw, rh)
    }
    ctx.restore()
  }
}

export interface IntegrationColors {
  graph: GraphColors
  f: string
  area: string
}

export function createIntegration(root: HTMLElement, colors: () => IntegrationColors) {
  root.innerHTML = `
    <div class="explorer-grid integration">
      <section class="panel ex-input" aria-label="Integration settings">
        <label class="explorer-label" for="int-input">Function f(x)</label>
        <input id="int-input" class="explorer-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="x²" aria-describedby="int-message">
        <p id="int-message" class="explorer-hint" role="status" aria-live="polite"></p>
        <div class="int-row">
          <label class="explorer-label" for="int-a">Lower bound a</label>
          <input id="int-a" class="value-box" type="number" step="any" value="0">
          <label class="explorer-label" for="int-b">Upper bound b</label>
          <input id="int-b" class="value-box" type="number" step="any" value="1">
        </div>
        <label class="explorer-label" for="int-rule">Rule</label>
        <select id="int-rule" class="explorer-select">
          <option value="left">Left: height at the left edge</option>
          <option value="right">Right: height at the right edge</option>
          <option value="midpoint" selected>Midpoint: height in the middle</option>
        </select>
        <div class="slider">
          <label for="int-n">Rectangles n</label>
          <input id="int-n" type="range" min="1" max="${MAX_N}" step="1" value="4">
          <input id="int-n-box" type="number" class="value-box" min="1" max="${MAX_N}" step="1" value="4" aria-label="Number of rectangles, from 1 to ${MAX_N}">
        </div>
      </section>
      <div class="explorer-graphs">
        <section class="graph-panel" aria-label="Graph">
          <div class="graph-bar" id="int-bar"></div>
          <canvas id="int-canvas" role="img" aria-label="Graph of the function with rectangles under it"></canvas>
        </section>
        <section class="graph-panel" aria-label="Area function">
          <h3 class="graph-title">Area function A(x), from a to x (approximate)</h3>
          <canvas id="int-acc-canvas" role="img" aria-label="Graph of the area function A"></canvas>
          <div class="slider">
            <label for="int-acc-x">Selected x on A</label>
            <input id="int-acc-x" type="range" min="-10" max="10" step="0.1" value="1">
          </div>
          <div id="int-acc-text"></div>
        </section>
      </div>
      <section class="panel ex-read" aria-label="Result">
        <p id="int-sum"></p>
        <p id="int-exact"></p>
        <p id="int-diff"></p>
        <p id="int-anti"></p>
        <p id="int-explain" class="explorer-hint"></p>
        <p id="int-live" class="sr-only" role="status" aria-live="polite"></p>
      </section>
    </div>`
  const q = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!
  const canvas = q<HTMLCanvasElement>('#int-canvas')
  skipLink(root, () => canvas)
  const input = q<HTMLInputElement>('#int-input')
  attachSuperscriptTyping(input)
  const aBox = q<HTMLInputElement>('#int-a')
  const bBox = q<HTMLInputElement>('#int-b')
  const rule = q<HTMLSelectElement>('#int-rule')
  const range = q<HTMLInputElement>('#int-n')
  const nBox = q<HTMLInputElement>('#int-n-box')
  const controls = attachViewControls(canvas, q('#int-bar'), () => render())
  let last: IntegrationModel = { ok: false, message: '' }
  const announcer = createAnnouncer(q('#int-live'))
  const accCanvas = q<HTMLCanvasElement>('#int-acc-canvas')
  const accX = q<HTMLInputElement>('#int-acc-x')
  attachRightPan(accCanvas, controls.view, controls.setView, true) // A shares the x range of f
  attachExpand(accCanvas, () => render())
  let accCache: { key: string; result: Accumulation | null } = { key: '', result: null }

  // A shares the view of the f graph (so the x positions line up) and is rebuilt only when f, a or the range change.
  function showArea(model: IntegrationModel, view: View, c: IntegrationColors): void {
    const out = q('#int-acc-text')
    if (!model.ok) {
      out.replaceChildren()
      drawGraph(accCanvas, [], c.graph, [], view)
      accCanvas.setAttribute('aria-label', 'No graph of A: the function or the bounds need fixing.')
      return
    }
    const a = Number(aBox.value)
    const lo = view.cx - view.half
    const hi = view.cx + view.half
    accX.min = String(Math.round(lo * 10) / 10)
    accX.max = String(Math.round(hi * 10) / 10)
    const key = `${input.value}|${a}|${lo}|${hi}`
    if (accCache.key !== key) accCache = { key, result: accumulate(model.fn, a, lo, hi) }
    const acc = accCache.result!
    const x = accX.valueAsNumber
    const info = accumulationLines(acc, model.fn, x)
    const curves: Curve[] = acc.ok ? [{ fn: acc.at, id: `A:${key}`, color: c.area, width: 3 }] : []
    const points = []
    if (acc.ok && Number.isFinite(info.value) && Number.isFinite(info.slope)) {
      const line = { slope: info.slope, intercept: info.value - info.slope * x }
      curves.push({ fn: (t: number) => line.slope * t + line.intercept, line, color: c.f, width: 2, dashed: true })
      points.push({ x, y: info.value, color: c.f })
    }
    drawGraph(accCanvas, curves, c.graph, points, view)
    out.replaceChildren(...info.lines.map((t) => Object.assign(document.createElement('p'), { textContent: t })))
    accCanvas.setAttribute('aria-label', `Graph of the area function A. ${info.lines.join(' ')}`)
    accX.setAttribute('aria-valuetext', `x = ${fmt(x)}`)
  }

  function render(): void {
    const c = colors()
    const model = integrationModel({
      text: input.value,
      a: Number(aBox.value),
      b: Number(bBox.value),
      n: Math.round(Number(nBox.value)),
      rule: rule.value as Rule,
    })
    last = model
    const view = controls.view()
    const curves: Curve[] = model.ok ? [{ fn: model.fn, color: c.f, width: 3 }] : []
    drawGraph(canvas, curves, c.graph, [], view)
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (model.ok && w > 0 && h > 0) {
      const ctx = canvas.getContext('2d')!
      paintRects(ctx, model.rects, view, w, h, c.area, c.area)
    }
    showArea(model, view, c)
    q('#int-message').textContent = model.ok ? '' : model.message
    q('#int-sum').textContent = model.ok ? model.sumText : 'No sum: fix the message above.'
    q('#int-exact').textContent = model.ok ? model.exactText : ''
    q('#int-diff').textContent = model.ok ? model.differenceText : ''
    q('#int-anti').textContent = model.ok ? model.antiderivativeText : ''
    q('#int-explain').textContent = model.ok
      ? model.below > 0
        ? `${model.below} of ${model.rects.length} rectangles are below the axis. They are hatched with a dashed outline and count as negative area.`
        : 'Make n larger and the rectangles get thinner. The sum gets closer to the area under the curve.'
      : ''
    canvas.setAttribute('aria-label', model.ok ? `Graph. ${model.description}` : 'No graph: the function or the bounds need fixing.')
    announcer.say(model.ok ? model.description : model.message)
    range.setAttribute('aria-valuetext', `${nBox.value} ${nBox.value === '1' ? 'rectangle' : 'rectangles'}`)
  }

  for (const el of [input, aBox, bBox, rule, accX]) el.addEventListener('input', render)
  rule.addEventListener('change', render)
  range.addEventListener('input', () => {
    nBox.value = range.value
    render()
  })
  nBox.addEventListener('input', () => {
    const v = Math.min(MAX_N, Math.max(1, Math.round(Number(nBox.value) || 1)))
    range.value = String(v)
    render()
  })
  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => render())
  observer?.observe(canvas)
  render()
  return { render, model: () => last, view: () => controls.view() ?? DEFAULT_VIEW }
}
