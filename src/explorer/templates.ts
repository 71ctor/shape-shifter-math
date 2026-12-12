// templates.ts: function templates with parameters, and the tidy text they produce.
// Pure, no DOM. buildExpression writes ordinary parser text, so the plotted curve, the
// derivative and the shown equation all come from the same string and cannot disagree.

export interface ParamSpec {
  name: string
  label: string
  min: number
  max: number
  step: number
  default: number
  help?: (v: number) => string // one line saying what this slider does at its current value
}

export interface Template {
  id: string
  label: string // shown in the picker, for example "a x² + b x + c"
  params: ParamSpec[]
  build: (p: Record<string, number>) => string
  base?: string // the untransformed curve, drawn as a dashed ghost
  problem?: (p: Record<string, number>) => string | null // a clear message when the values make no graph
}

const spec = (name: string, label: string, def: number): ParamSpec => ({ name, label, min: -10, max: 10, step: 0.1, default: def })

// A number as short text: no float noise (0.30000000000000004 becomes 0.3), no "-0".
export function num(v: number): string {
  const r = Number(v.toFixed(4))
  return String(Object.is(r, -0) ? 0 : r)
}

// A coefficient in front of some symbols: 1 is dropped, -1 becomes a sign, 0 gives ''.
function term(coef: number, symbols: string): string {
  const c = Number(coef.toFixed(4))
  if (c === 0) return ''
  if (symbols === '') return num(c)
  if (c === 1) return symbols
  if (c === -1) return `-${symbols}`
  return `${num(c)}${symbols}`
}

// Joins terms with " + " or " - ", so a negative term never shows as "+ -2x".
function sum(terms: string[]): string {
  const parts = terms.filter((t) => t !== '')
  if (parts.length === 0) return '0'
  return parts.map((t, i) => (i === 0 ? t : t.startsWith('-') ? ` - ${t.slice(1)}` : ` + ${t}`)).join('')
}

export const TEMPLATES: Template[] = [
  {
    id: 'quadratic',
    label: 'a x² + b x + c',
    params: [spec('a', 'a', 1), spec('b', 'b', 0), spec('c', 'c', 0)],
    build: ({ a, b, c }) => sum([term(a, 'x^2'), term(b, 'x'), term(c, '')]),
  },
  {
    id: 'sine',
    label: 'a sin(b x)',
    params: [spec('a', 'a', 1), spec('b', 'b', 1)],
    build: ({ a, b }) => {
      if (Number(a.toFixed(4)) === 0 || Number(b.toFixed(4)) === 0) return '0'
      return term(a, `sin(${term(b, 'x')})`)
    },
  },
  {
    id: 'gaussian',
    label: 'a exp(-b x²)',
    params: [spec('a', 'a', 1), spec('b', 'b', 1)],
    build: ({ a, b }) => {
      if (Number(a.toFixed(4)) === 0) return '0'
      const inner = Number(b.toFixed(4)) === 0 ? '' : `exp(-${term(b, 'x^2')})`.replace('exp(--', 'exp(')
      if (inner === '') return num(a)
      return term(a, inner)
    },
  },
]

// Transformations: a f(b (x - h)) + k for a short list of base functions.
const BASES: Array<{ id: string; label: string; base: string; wrap: (u: string) => string }> = [
  { id: 'x2', label: 'x²', base: 'x^2', wrap: (u) => (u === 'x' ? 'x^2' : `(${u})^2`) },
  { id: 'sin', label: 'sin(x)', base: 'sin(x)', wrap: (u) => `sin(${u})` },
  { id: 'exp', label: 'exp(x)', base: 'exp(x)', wrap: (u) => `exp(${u})` },
  { id: 'abs', label: 'abs(x)', base: 'abs(x)', wrap: (u) => `abs(${u})` },
]

const TRANSFORM_PARAMS: ParamSpec[] = [
  { ...spec('a', 'a', 1), help: (v) => (v === 0 ? 'a = 0 flattens the graph to a line.' : `a stretches the graph up and down by ${num(Math.abs(v))}${v < 0 ? ' and flips it upside down' : ''}.`) },
  { ...spec('b', 'b', 1), help: (v) => (v === 0 ? 'b cannot be 0: the graph would not depend on x.' : `b squeezes the graph sideways by ${num(Math.abs(v))}${v < 0 ? ' and flips it left to right' : ''}.`) },
  { ...spec('h', 'h', 0), help: (v) => `h moves the graph ${v < 0 ? 'left' : 'right'} by ${num(Math.abs(v))}.`.replace('right by 0.', 'nowhere.') },
  { ...spec('k', 'k', 0), help: (v) => `k moves the graph ${v < 0 ? 'down' : 'up'} by ${num(Math.abs(v))}.`.replace('up by 0.', 'nowhere.') },
]

// The inside b (x - h), written the short way.
function inside({ b, h }: Record<string, number>): string {
  const bb = Number(b.toFixed(4))
  const hh = Number(h.toFixed(4))
  const shifted = hh === 0 ? 'x' : `(x ${hh < 0 ? '+' : '-'} ${num(Math.abs(hh))})`
  if (bb === 1) return shifted === 'x' ? 'x' : shifted.slice(1, -1)
  return term(bb, shifted)
}

export function transformText(baseId: string, p: Record<string, number>): string {
  const base = BASES.find((x) => x.id === baseId)!
  return sum([term(p.a, base.wrap(inside(p))), term(p.k, '')])
}

for (const base of BASES) {
  TEMPLATES.push({
    id: `transform-${base.id}`,
    label: `a·f(b(x − h)) + k, f = ${base.label}`,
    params: TRANSFORM_PARAMS,
    base: base.base,
    build: (p) => transformText(base.id, p),
    problem: ({ b }) => (Number(b.toFixed(4)) === 0 ? 'b = 0 makes the graph the same at every x. Move b away from 0 to see the transformation.' : null),
  })
}

export const CUSTOM = 'custom'

export function getTemplate(id: string): Template | undefined {
  return TEMPLATES.find((t) => t.id === id)
}

export function defaultParams(t: Template): Record<string, number> {
  return Object.fromEntries(t.params.map((p) => [p.name, p.default]))
}

export function buildExpression(t: Template, params: Record<string, number>): string {
  return t.build(params)
}
