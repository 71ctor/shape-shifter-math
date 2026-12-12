// Undo and redo for the maths editor.
import { describe, it, expect } from 'vitest'
import { startHistory, record, undo, redo } from '../../src/lab/editor/history.ts'
import { emptyState, toText } from '../../src/lab/editor/model.ts'
import { typeText, moveLeft, debugView } from '../../src/lab/editor/commands.ts'

describe('history', () => {
  it('undo and redo restore both the text and the cursor', () => {
    const a = typeText(emptyState(), '1/2')
    const b = typeText(moveLeft(moveLeft(a)), '5')
    let h = record(startHistory(a), b)
    h = undo(h)
    expect(debugView(h.present)).toBe('{1}/{2‸}')
    h = redo(h)
    expect(debugView(h.present)).toBe(debugView(b))
  })

  it('does nothing when there is nothing to undo or redo', () => {
    const h = startHistory(emptyState())
    expect(undo(h)).toEqual(h)
    expect(redo(h)).toEqual(h)
  })

  it('clears the redo steps when something new is recorded after an undo', () => {
    const s0 = emptyState()
    let h = record(record(startHistory(s0), typeText(s0, 'x')), typeText(s0, 'xy'))
    h = record(undo(h), typeText(s0, 'xz'))
    expect(h.future).toEqual([])
    expect(toText(redo(h).present.root)).toBe('xz')
  })

  it('keeps at most 100 steps to undo', () => {
    let s = emptyState()
    let h = startHistory(s)
    for (let i = 0; i < 150; i++) {
      s = typeText(s, '1')
      h = record(h, s)
    }
    expect(h.past.length).toBe(100)
    for (let i = 0; i < 150; i++) h = undo(h)
    expect(toText(h.present.root)).toBe('1'.repeat(50))
  })
})
