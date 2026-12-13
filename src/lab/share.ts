// share.ts: the Graph Lab as a page link, for example `lab?f=y%3Dx%5E2&f=sin(x)&c=0,1&s=a:2:-5:5`.
// Pure, no DOM. The link holds formulas, colours, which rows are hidden and slider values, nothing else.
// Decoding never throws and returns null for anything that is not a valid lab.
import { MAX_ROWS, MAX_CHARS, type LabState, type LabRow } from './store.ts'
import { PALETTE } from './palette.ts'

const COLORS = PALETTE.light.length
const num = (v: number) => String(Number(v.toPrecision(8)))

export function encodeLab(state: LabState): string {
  const rows = state.rows.filter((r) => r.text.trim() !== '')
  if (!rows.length) return 'lab'
  const p = new URLSearchParams()
  for (const r of rows) p.append('f', r.text)
  p.set('c', rows.map((r) => r.color).join(','))
  const hidden = rows.flatMap((r, i) => (r.hidden ? [i] : []))
  if (hidden.length) p.set('h', hidden.join(','))
  for (const [letter, s] of Object.entries(state.sliders)) p.append('s', `${letter}:${num(s.value)}:${num(s.min)}:${num(s.max)}`)
  return `lab?${p.toString()}`
}

export function isLabLink(hash: string): boolean {
  return /^#lab\?/.test(hash)
}

export function decodeLab(hash: string): LabState | null {
  try {
    const query = hash.replace(/^#?lab\?/, '')
    const p = new URLSearchParams(query)
    const texts = p.getAll('f')
    if (!texts.length || texts.length > MAX_ROWS || texts.some((t) => t.length > MAX_CHARS || t.trim() === '')) return null
    const colors = (p.get('c') ?? '').split(',').map((c) => Number(c))
    const hidden = new Set((p.get('h') ?? '').split(',').filter(Boolean).map(Number))
    const rows: LabRow[] = texts.map((text, i) => ({
      id: `s${i}`,
      text,
      hidden: hidden.has(i),
      color: Number.isInteger(colors[i]) && colors[i] >= 0 && colors[i] < COLORS ? colors[i] : i % COLORS,
    }))
    const sliders: LabState['sliders'] = {}
    for (const part of p.getAll('s')) {
      const [letter, value, min, max] = part.split(':')
      const [v, lo, hi] = [value, min, max].map(Number)
      if (!/^[a-z]$/.test(letter ?? '') || ![v, lo, hi].every(Number.isFinite) || !(lo < hi) || v < lo || v > hi) continue
      sliders[letter] = { value: v, min: lo, max: hi }
    }
    return { rows, sliders }
  } catch {
    return null
  }
}
