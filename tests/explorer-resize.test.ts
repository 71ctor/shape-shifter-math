import { describe, it, expect } from 'vitest'
import { curveSegments, worldToScreen, DEFAULT_VIEW } from '../src/graph.ts'
import { createExplorerState } from '../src/explorer/state.ts'
import { drawSpec } from '../src/explorer/readout.ts'

describe('after a resize the point and the tangent still sit on the curve', () => {
  const store = createExplorerState('x^2')
  store.setSelectedX(3)
  const spec = drawSpec(store.getState())
  const sizes: Array<[number, number]> = [[320, 180], [360, 203], [768, 432], [1280, 720], [600, 600], [900, 300]]
  for (const [w, h] of sizes) {
    it(`${w} x ${h}`, () => {
      const p = spec.top.point!
      const screen = worldToScreen(DEFAULT_VIEW, p.x, p.y, w, h)
      // The curve, sampled for this canvas size, passes through the point.
      const segs = curveSegments(spec.top.curve, DEFAULT_VIEW, w, h)
      const near = segs.flat().reduce((best, pt) => (Math.abs(pt[0] - screen.x) < Math.abs(best[0] - screen.x) ? pt : best))
      expect(Math.abs(near[0] - screen.x)).toBeLessThan(1)
      // One pixel column spans (20 / w) of x; x^2 has slope 6, so allow that much y error in pixels.
      expect(Math.abs(near[1] - screen.y)).toBeLessThan(2 + (6 * 20 / w) * (h / (20 * h / w)))
      // The tangent touches the same screen point.
      const t = worldToScreen(DEFAULT_VIEW, p.x, spec.top.tangent!(p.x), w, h)
      expect(Math.abs(t.x - screen.x)).toBeLessThan(1e-9)
      expect(Math.abs(t.y - screen.y)).toBeLessThan(1e-9)
    })
  }
})
