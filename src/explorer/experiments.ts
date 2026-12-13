// experiments.ts: saved Explorer states ("My experiments"). Pure list functions, no DOM.
// An entry keeps the same text as a share link (share.ts), never f(x) values, derivatives or tangents:
// after loading, the engine computes those again. Every loaded entry is checked through decodeShare.
import { decodeShare } from './share.ts'
import type { Store } from '../storage.ts'

export const STORAGE_KEY = 'shape-shifter-experiments-v1'
export const MAX_ENTRIES = 50
export const MAX_NAME = 60
const MAX_QUERY = 1000

export interface Experiment {
  id: string
  name: string
  q: string // for example "explorer?f=x%5E2&x=3"
}

export const cleanName = (name: string): string => name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME)

export function validEntry(v: unknown): v is Experiment {
  const e = v as Experiment | null
  return (
    typeof e === 'object' && e !== null &&
    typeof e.id === 'string' && e.id !== '' &&
    typeof e.name === 'string' && cleanName(e.name) !== '' &&
    typeof e.q === 'string' && e.q.length <= MAX_QUERY && e.q.startsWith('explorer?') &&
    decodeShare(e.q).f !== undefined
  )
}

export interface Loaded {
  entries: Experiment[]
  message: string // empty when everything was read
}

export function loadExperiments(store: Store): Loaded {
  let text: string | null
  try {
    text = store.getItem(STORAGE_KEY)
  } catch {
    return { entries: [], message: 'This browser does not allow saving.' }
  }
  if (text === null) return { entries: [], message: '' }
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    data = null
  }
  if (!Array.isArray(data)) return { entries: [], message: 'The saved experiments could not be read, so the list starts empty.' }
  const entries = data.filter(validEntry).slice(0, MAX_ENTRIES)
  const skipped = data.length - entries.length
  return { entries, message: skipped > 0 ? `${skipped} saved ${skipped === 1 ? 'entry' : 'entries'} could not be read and ${skipped === 1 ? 'was' : 'were'} skipped.` : '' }
}

export function saveExperiments(store: Store, entries: Experiment[]): boolean {
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(entries))
    return true
  } catch {
    return false
  }
}

export type Added = { ok: true; entries: Experiment[] } | { ok: false; message: string }

// The newest entry comes first. An empty name becomes "Experiment N".
export function addExperiment(entries: Experiment[], name: string, q: string, id: string): Added {
  if (entries.length >= MAX_ENTRIES) return { ok: false, message: `There are already ${MAX_ENTRIES} experiments. Delete one first.` }
  const entry = { id, name: cleanName(name) || `Experiment ${entries.length + 1}`, q }
  if (!validEntry(entry)) return { ok: false, message: 'Nothing to save: type a function that works first.' }
  return { ok: true, entries: [entry, ...entries] }
}

export function renameExperiment(entries: Experiment[], id: string, name: string): Experiment[] {
  const next = cleanName(name)
  return next ? entries.map((e) => (e.id === id ? { ...e, name: next } : e)) : entries
}

export const removeExperiment = (entries: Experiment[], id: string): Experiment[] => entries.filter((e) => e.id !== id)
