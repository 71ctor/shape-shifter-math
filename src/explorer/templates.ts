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
}

export interface Template {
  id: string
  label: string // shown in the picker, for example "a x² + b x + c"
  params: ParamSpec[]
  build: (p: Record<string, number>) => string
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
