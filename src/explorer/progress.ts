// progress.ts: which lessons are finished and with what practice score. Pure, no DOM.
// A lesson is finished when its practice round is finished. The score is the one practice.ts counts
// (right on the first try), never counted again here.
import type { Concept } from '../content/schema.ts'
import type { Store } from '../storage.ts'

export const PROGRESS_KEY = 'shape-shifter-learn-v1'

export interface LessonResult {
  score: number
  total: number
}

export type Progress = Record<string, LessonResult> // by concept id

const validResult = (v: unknown): v is LessonResult => {
  const r = v as LessonResult | null
  return typeof r === 'object' && r !== null && Number.isInteger(r.score) && Number.isInteger(r.total) && r.total > 0 && r.score >= 0 && r.score <= r.total
}

// Broken or blocked storage gives an empty or partial record, never an error.
export function loadProgressRecord(store: Store): Progress {
  const out: Progress = {}
  try {
    const data: unknown = JSON.parse(store.getItem(PROGRESS_KEY) ?? 'null')
    if (typeof data !== 'object' || data === null || Array.isArray(data)) return out
    for (const [id, r] of Object.entries(data)) if (validResult(r)) out[id] = { score: r.score, total: r.total }
  } catch {
    // bad JSON or blocked storage
  }
  return out
}

export function saveProgressRecord(store: Store, p: Progress): void {
  try {
    store.setItem(PROGRESS_KEY, JSON.stringify(p))
  } catch {
    // blocked or full: progress lasts until the page closes
  }
}

// Keeps the best score of a lesson.
export function finishLesson(p: Progress, id: string, score: number, total: number): Progress {
  const old = p[id]
  const best = old && old.total === total ? Math.max(old.score, score) : score
  return { ...p, [id]: { score: best, total } }
}

export const lessonLabel = (c: Concept, p: Progress): string => (p[c.id] ? `✓ ${c.title} (${p[c.id].score} of ${p[c.id].total})` : c.title)

// Prerequisites of `concept` that are lessons here and are not finished yet.
export function missingPrerequisites(concept: Concept, concepts: readonly Concept[], p: Progress): Concept[] {
  return concept.prerequisites.flatMap((id) => concepts.filter((c) => c.id === id && !p[c.id]))
}
