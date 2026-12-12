// store.ts: saves the Graph Lab rows in localStorage. Broken, old or oversized
// data gives a fresh start, and blocked storage never stops the lab working.
import { PALETTE } from './palette.ts'
import type { Slider } from './sheet.ts'

export interface LabRow {
  id: string
  text: string
  hidden: boolean
  color: number // index into PALETTE
}
export interface LabState {
  rows: LabRow[]
  sliders: Record<string, Slider> // by letter; kept even when no row uses the letter right now
}

export const MAX_ROWS = 50
export const MAX_CHARS = 200
const STORAGE_KEY = 'shape-shifter-graphlab-v1'
const COLORS = PALETTE.light.length
type Store = Pick<Storage, 'getItem' | 'setItem'>

// The first visit: 3 curves that show what typing a formula does.
export function defaultState(): LabState {
  return {
    rows: [
      { id: 'ex1', text: 'y = x^2 - 4', hidden: false, color: 0 },
      { id: 'ex2', text: 'y = sin(x)', hidden: false, color: 1 },
      { id: 'ex3', text: 'y = |x| - 2', hidden: false, color: 2 },
    ],
    sliders: {},
  }
}

// An empty row with the next colour in turn and an id no other row has.
export function newRow(state: LabState): LabRow {
  const last = state.rows.at(-1)
  const color = last ? (last.color + 1) % COLORS : 0
  let id = ''
  do id = 'r' + Math.random().toString(36).slice(2, 9)
  while (state.rows.some((r) => r.id === id))
  return { id, text: '', hidden: false, color }
}

function validRow(r: unknown): r is LabRow {
  if (typeof r !== 'object' || r === null) return false
  const row = r as Record<string, unknown>
  return (
    typeof row.id === 'string' && row.id !== '' &&
    typeof row.text === 'string' && row.text.length <= MAX_CHARS &&
    typeof row.hidden === 'boolean' &&
    Number.isInteger(row.color) && (row.color as number) >= 0 && (row.color as number) < COLORS
  )
}

function validSliders(v: unknown): v is Record<string, Slider> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return false
  return Object.entries(v).every(([letter, sl]) => {
    if (!/^[a-z]$/.test(letter) || typeof sl !== 'object' || sl === null) return false
    const { value, min, max } = sl as Record<string, unknown>
    return [value, min, max].every((n) => typeof n === 'number' && Number.isFinite(n)) &&
      (min as number) < (max as number) && (value as number) >= (min as number) && (value as number) <= (max as number)
  })
}

export function loadLab(store: Store): LabState {
  try {
    const saved = JSON.parse(store.getItem(STORAGE_KEY) ?? 'null') as { rows?: unknown; sliders?: unknown } | null
    const rows = saved?.rows
    const sliders = saved?.sliders ?? {} // Stage 1 saves have no sliders
    if (Array.isArray(rows) && rows.length <= MAX_ROWS && rows.every(validRow) && validSliders(sliders)) return { rows, sliders }
  } catch {
    // bad JSON or blocked storage: fresh start
  }
  return defaultState()
}

export function saveLab(store: Store, state: LabState): void {
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // storage blocked or full: the lab still works, it just is not saved
  }
}
