// graph.ts: draws functions on a canvas.
// "World" = maths coordinates, x and y both from -10 to 10.
// "Screen" = canvas pixels, with (0, 0) in the top-left corner.

export type Fn = (x: number) => number

// One line to draw on the graph.
export interface Curve {
  fn: Fn
  color: string
  width: number
  dashed?: boolean
}

const RANGE = 10 // the graph shows -RANGE..RANGE on both axes

// Colours for the parts of the graph that are not curves.
// main.ts reads them from CSS variables, so they follow the light or dark theme.
export interface GraphColors {
  background: string
  grid: string
  axis: string
  label: string
}

const LIGHT: GraphColors = { background: '#fff', grid: '#e5e7eb', axis: '#6b7280', label: '#6b7280' }

// Clears the canvas, draws grid and axes, then every curve in the list.
export function drawGraph(canvas: HTMLCanvasElement, curves: Curve[], colors: GraphColors = LIGHT): void {
  // Match the canvas pixel size to its on-screen size times devicePixelRatio,
  // so lines stay sharp on phones. Setting width/height also clears it.
  const dpr = window.devicePixelRatio || 1
  const w = canvas.clientWidth
  const h = canvas.clientHeight
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0) // from here on we draw in CSS pixels

  // World to screen mapping. Screen y grows downward, so y is flipped.
  const toX = (x: number) => ((x + RANGE) / (2 * RANGE)) * w
  const toY = (y: number) => ((RANGE - y) / (2 * RANGE)) * h

  ctx.fillStyle = colors.background
  ctx.fillRect(0, 0, w, h)

  // Grid: one thin line per whole number.
  ctx.strokeStyle = colors.grid
  ctx.lineWidth = 1
  for (let i = -RANGE; i <= RANGE; i++) {
    line(ctx, toX(i), 0, toX(i), h)
    line(ctx, 0, toY(i), w, toY(i))
  }

  // Axes: darker lines through the origin.
  ctx.strokeStyle = colors.axis
  ctx.lineWidth = 1.5
  line(ctx, toX(0), 0, toX(0), h)
  line(ctx, 0, toY(0), w, toY(0))

  // Labels every 2 units along each axis.
  ctx.fillStyle = colors.label
  ctx.font = '11px system-ui, sans-serif'
  for (let i = -RANGE + 2; i < RANGE; i += 2) {
    if (i === 0) continue
    ctx.fillText(String(i), toX(i) - 4, toY(0) + 14) // x axis
    ctx.fillText(String(i), toX(0) + 5, toY(i) + 4) // y axis
  }

  for (const curve of curves) drawCurve(ctx, curve, w, toX, toY)
}

// Draws one function by sampling it at every screen pixel column.
function drawCurve(
  ctx: CanvasRenderingContext2D,
  curve: Curve,
  w: number,
  toX: Fn,
  toY: Fn,
): void {
  ctx.strokeStyle = curve.color
  ctx.lineWidth = curve.width
  ctx.setLineDash(curve.dashed ? [6, 6] : [])
  ctx.beginPath()
  let penDown = false
  for (let px = 0; px <= w; px++) {
    const x = (px / w) * 2 * RANGE - RANGE // screen column back to world x
    const y = curve.fn(x)
    if (!Number.isFinite(y)) {
      penDown = false // skip bad points and lift the pen
      continue
    }
    if (penDown) ctx.lineTo(toX(x), toY(y))
    else ctx.moveTo(toX(x), toY(y))
    penDown = true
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
