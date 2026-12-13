// integration.ts: the Integration view. integrationModel is pure (text and rectangles for one state);
// createIntegration wires it to the page. Sums are always called approximate. A value is called exact only
// when it comes from an antiderivative (src/engine/integrate.ts).
import { parseFunction } from '../engine/expression.ts'
import { riemannSum, antiderivative, exactIntegral, MAX_N, type Rule, type Rect } from '../engine/integrate.ts'
import { toNotation } from './readout.ts'
import { toText } from '../engine/derivative.ts'
import { skipLink } from './skip.ts'
import { createAnnouncer, toFraction } from './announce.ts'
import { drawGraph, worldToScreen, DEFAULT_VIEW, attachViewControls, type GraphColors, type Curve, type View } from '../graph.ts'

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
        <input id="int-input" class="explorer-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="x^2" aria-describedby="int-message">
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
  const aBox = q<HTMLInputElement>('#int-a')
  const bBox = q<HTMLInputElement>('#int-b')
  const rule = q<HTMLSelectElement>('#int-rule')
  const range = q<HTMLInputElement>('#int-n')
  const nBox = q<HTMLInputElement>('#int-n-box')
  const controls = attachViewControls(canvas, q('#int-bar'), () => render(), { pan: true })
  let last: IntegrationModel = { ok: false, message: '' }
  const announcer = createAnnouncer(q('#int-live'))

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

  for (const el of [input, aBox, bBox, rule]) el.addEventListener('input', render)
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
