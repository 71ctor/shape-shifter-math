// graph-layers.ts: faster redraws for a graph whose curves rarely change but whose point moves a lot.
//  - createSampleCache: samples a curve once per (curve, view, size) and reuses it.
//  - createLayeredGraph: paints the backdrop and the curves into an offscreen canvas once, then each
//    redraw only copies that layer and draws the tangent, the point and the marker on top.
import {
  curveSegments, paintBackdrop, paintCurve, paintPoints, paintMarks, type Marks,
  type Curve, type Fn, type GraphColors, type Point, type View,
} from './graph.ts'

export type Segments = Array<Array<[number, number]>>

export interface SampleCache {
  get(id: string, fn: Fn, view: View, w: number, h: number): Segments
  readonly samples: number // how many times a curve was really sampled (for tests)
}

const KEEP = 8 // views remembered per cache

export function createSampleCache(): SampleCache {
  const store = new Map<string, Segments>()
  const cache: SampleCache = {
    samples: 0,
    get(id, fn, view, w, h) {
      const key = `${id}|${view.cx},${view.cy},${view.half}|${w}x${h}`
      const hit = store.get(key)
      if (hit) {
        store.delete(key) // keep the most recently used last
        store.set(key, hit)
        return hit
      }
      const segments = curveSegments(fn, view, w, h)
      ;(cache as { samples: number }).samples++
      store.set(key, segments)
      if (store.size > KEEP) store.delete(store.keys().next().value as string)
      return segments
    },
  }
  return cache
}

export interface LayeredArgs {
  key: string // changes whenever the curves in `curves` change (for example the expression text)
  curves: Curve[] // the curves that stay still while the point moves
  overlays: Curve[] // drawn on every redraw: the tangent
  points: Point[]
  colors: GraphColors
  view: View
  marks?: Marks // part of the still layer, so its values must follow from `key` and `view`
}

export interface LayeredGraph {
  draw(args: LayeredArgs): void
  readonly cache: SampleCache
}

export function createLayeredGraph(canvas: HTMLCanvasElement): LayeredGraph {
  const cache = createSampleCache()
  let layer: HTMLCanvasElement | null = null
  let signature = ''

  return {
    cache,
    draw({ key, curves, overlays, points, colors, view, marks }) {
      const dpr = window.devicePixelRatio || 1
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      const pw = Math.round(w * dpr)
      const ph = Math.round(h * dpr)
      // Resizing a canvas clears it and is slow, so only do it when the size really changed.
      if (canvas.width !== pw) canvas.width = pw
      if (canvas.height !== ph) canvas.height = ph
      const ctx = canvas.getContext('2d')!
      if (w === 0 || h === 0) return

      const sig = [key, w, h, dpr, view.cx, view.cy, view.half, colors.background, colors.grid, colors.axis, colors.label, curves.map((c) => c.color + c.width).join(), marks ? JSON.stringify(marks) : ''].join('|')
      if (!layer || sig !== signature) {
        layer ??= document.createElement('canvas')
        layer.width = pw
        layer.height = ph
        const lctx = layer.getContext('2d')!
        lctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        paintBackdrop(lctx, w, h, colors, view)
        if (marks) paintMarks(lctx, marks, view, w, h)
        curves.forEach((curve, i) => {
          const id = `${key}#${i}`
          paintCurve(lctx, curve, w, h, view, curve.line ? undefined : cache.get(id, curve.fn, view, w, h))
        })
        signature = sig
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, pw, ph)
      ctx.drawImage(layer, 0, 0)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      for (const curve of overlays) paintCurve(ctx, curve, w, h, view)
      paintPoints(ctx, points, colors, view, w, h)
      canvas.dispatchEvent(new Event('graphdrawn'))
    },
  }
}
