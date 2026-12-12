// history.ts: undo and redo for the maths editor. Each step keeps the whole
// state (formula and cursor), so undo puts the cursor back where it was.
import type { EditorState } from './model.ts'

export const MAX_STEPS = 100

export interface History {
  past: EditorState[]
  present: EditorState
  future: EditorState[]
}

export function startHistory(s: EditorState): History {
  return { past: [], present: s, future: [] }
}

// A new step: the old present can be undone to; anything that was redone is gone.
export function record(h: History, s: EditorState): History {
  return { past: [...h.past, h.present].slice(-MAX_STEPS), present: s, future: [] }
}

export function undo(h: History): History {
  if (!h.past.length) return h
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] }
}

export function redo(h: History): History {
  if (!h.future.length) return h
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) }
}
