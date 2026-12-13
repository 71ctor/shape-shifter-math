// graph-inspect.ts: hover a curve to read its coordinates, click to keep a labelled point there.
// Pure helpers first (unit tested), then attachInspector, which draws small HTML marks over a canvas.
import { screenToWorld, worldToScreen, type View } from './graph.ts'
import { roundToPixel } from './lab/trace.ts'

export interface InspectCurve {
  id: string
  fn: (x: number) => number
  color: string
  name?: string // what to call the curve in the spoken message (default: the id)
}

export interface Hit {
  id: string
  x: number
  y: number
  color: string
}

export const HOVER_PIXELS = 12 // how close (in pixels) the pointer must be to a curve
export const MAX_STUCK = 8

// The curve closest to the pointer, measured up and down on screen at the pointer's x. Null when none is near.
export function snapToCurve(curves: InspectCurve[], view: View, px: number, py: number, width: number, height: number, tolerancePx = HOVER_PIXELS): Hit | null {
  const world = screenToWorld(view, px, py, width, height)
  let best: Hit | null = null
  let bestGap = tolerancePx
  for (const c of curves) {
    const y = c.fn(world.x)
    if (!Number.isFinite(y)) continue
    const gap = Math.abs(worldToScreen(view, world.x, y, width, height).y - py)
    if (gap <= bestGap) {
      bestGap = gap
      best = { id: c.id, x: world.x, y, color: c.color }
    }
  }
  return best
}

// "(1.25, 1.56)" with only the digits one pixel can show.
export function coordText(x: number, y: number, perPixel: number): string {
  const r = (v: number) => String(roundToPixel(v, perPixel)).replace('-', '−')
  return `(${r(x)}, ${r(y)})`
}

interface Stuck {
  id: string
  x: number
  y: number
  color: string
  dot: HTMLElement
  tip: HTMLElement
}

export interface Inspector {
  stick(event: PointerEvent, prefer?: (world: { x: number; y: number }, perPixel: number) => Hit | null): boolean
  clear(): void
  count(): number
}

// Adds the hover mark and the kept points over `canvas`. `view` and `curves` are read each time, so the owner
// only has to keep them current. The marks follow the view because drawing a graph fires "graphdrawn".
export function attachInspector(canvas: HTMLCanvasElement, view: () => View, curves: () => InspectCurve[], options: { hover?: boolean } = {}): Inspector {
  const host = canvas.parentElement!
  if (getComputedStyle(host).position === 'static') host.style.position = 'relative'
  const layer = document.createElement('div')
  layer.className = 'graph-inspect'
  layer.setAttribute('aria-hidden', 'true')
  const live = document.createElement('span')
  live.className = 'sr-only'
  live.setAttribute('role', 'status')
  host.append(layer, live)

  const mark = (cls: string) => {
    const dot = Object.assign(document.createElement('span'), { className: `gi-dot ${cls}` })
    const tip = Object.assign(document.createElement('span'), { className: `gi-tip ${cls}` })
    layer.append(dot, tip)
    return { dot, tip }
  }
  const hover = mark('gi-hover')
  hover.dot.hidden = hover.tip.hidden = true
  let stuck: Stuck[] = []

  const size = () => ({ w: canvas.clientWidth, h: canvas.clientHeight })
  const perPixel = () => (2 * view().half) / Math.max(1, canvas.clientWidth)

  function place(dot: HTMLElement, tip: HTMLElement, x: number, y: number, color: string): boolean {
    const { w, h } = size()
    const p = worldToScreen(view(), x, y, w, h)
    if (!(p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h)) return false
    const ox = canvas.offsetLeft
    const oy = canvas.offsetTop
    dot.style.left = `${ox + p.x}px`
    dot.style.top = `${oy + p.y}px`
    dot.style.background = color
    tip.textContent = coordText(x, y, perPixel())
    tip.style.borderColor = color
    // The label sits above and to the right of the dot, and flips when it would leave the graph.
    tip.classList.toggle('gi-left', p.x > w - 110)
    tip.classList.toggle('gi-below', p.y < 34)
    tip.style.left = `${ox + p.x}px`
    tip.style.top = `${oy + p.y}px`
    return true
  }

  function refresh(): void {
    const fns = curves()
    stuck = stuck.filter((s) => {
      const c = fns.find((k) => k.id === s.id)
      const y = c ? c.fn(s.x) : NaN
      // The curve changed (a new function or a slider moved), so the kept point no longer lies on it.
      const keep = c !== undefined && Number.isFinite(y) && Math.abs(y - s.y) <= 1e-9 * Math.max(1, Math.abs(s.y))
      if (!keep) { s.dot.remove(); s.tip.remove() }
      return keep
    })
    for (const s of stuck) {
      const shown = place(s.dot, s.tip, s.x, s.y, s.color)
      s.dot.hidden = s.tip.hidden = !shown
    }
    hideHover()
  }

  function hideHover(): void {
    hover.dot.hidden = hover.tip.hidden = true
  }

  function hitAt(event: PointerEvent): Hit | null {
    const box = canvas.getBoundingClientRect()
    return snapToCurve(curves(), view(), event.clientX - box.left, event.clientY - box.top, box.width, box.height)
  }

  canvas.addEventListener('pointermove', (event) => {
    if (options.hover === false) return
    if (event.pointerType !== 'mouse' || event.buttons !== 0) { hideHover(); return }
    const hit = hitAt(event)
    if (hit && place(hover.dot, hover.tip, hit.x, hit.y, hit.color)) {
      hover.dot.hidden = hover.tip.hidden = false
      canvas.style.cursor = 'pointer'
    } else {
      hideHover()
      canvas.style.cursor = ''
    }
  })
  canvas.addEventListener('pointerleave', hideHover)
  canvas.addEventListener('graphdrawn', refresh)

  function clear(): void {
    for (const s of stuck) { s.dot.remove(); s.tip.remove() }
    stuck = []
  }
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && stuck.length) { clear(); live.textContent = 'Kept points removed.' }
  })

  function keep(x: number, y: number, id: string, color: string): void {
    if (stuck.length >= MAX_STUCK) { const first = stuck.shift()!; first.dot.remove(); first.tip.remove() }
    const m = mark('gi-stuck')
    stuck.push({ id, x, y, color, ...m })
    place(m.dot, m.tip, x, y, color)
    const name = curves().find((c) => c.id === id)?.name ?? id
    live.textContent = `Kept point ${coordText(x, y, perPixel())} on ${name}.`
  }

  return {
    // A tap or click: keep the point on the curve under the pointer, or remove a kept point that was tapped.
    stick(event, prefer) {
      const box = canvas.getBoundingClientRect()
      const px = event.clientX - box.left
      const py = event.clientY - box.top
      const old = stuck.findIndex((s) => {
        const p = worldToScreen(view(), s.x, s.y, box.width, box.height)
        return Math.hypot(p.x - px, p.y - py) <= 10
      })
      if (old >= 0) {
        stuck[old].dot.remove()
        stuck[old].tip.remove()
        stuck.splice(old, 1)
        live.textContent = 'Kept point removed.'
        return true
      }
      const hit = prefer?.(screenToWorld(view(), px, py, box.width, box.height), perPixel()) ?? hitAt(event)
      if (!hit) return false
      keep(hit.x, hit.y, hit.id, hit.color)
      return true
    },
    clear,
    count: () => stuck.length,
  }
}
