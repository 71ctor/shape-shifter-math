// trace.ts: which curve the pointer is on. Given a point (x, y) in maths
// coordinates, it returns the curve whose value at that x is closest to y,
// if it is within `tolerance` (also in maths units).

export function nearestCurve(
  curves: { id: string; fn: (x: number) => number }[],
  x: number,
  y: number,
  tolerance: number,
): { id: string; x: number; y: number } | null {
  let best: { id: string; x: number; y: number } | null = null
  let bestGap = tolerance
  for (const c of curves) {
    const cy = c.fn(x)
    if (!Number.isFinite(cy)) continue
    const gap = Math.abs(cy - y)
    if (gap <= bestGap) {
      bestGap = gap
      best = { id: c.id, x, y: cy }
    }
  }
  return best
}

// A pointer position rounded to what one pixel can show (2 decimals at the
// usual zoom), so the hover label does not show digits that mean nothing.
export function roundToPixel(v: number, perPixel: number): number {
  const decimals = Math.min(4, Math.max(0, Math.ceil(-Math.log10(perPixel))))
  const k = 10 ** decimals
  return Math.round(v * k) / k || 0
}
