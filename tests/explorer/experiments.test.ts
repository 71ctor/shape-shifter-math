import { describe, it, expect } from 'vitest'
import { loadExperiments, saveExperiments, addExperiment, renameExperiment, removeExperiment, STORAGE_KEY, MAX_ENTRIES, type Experiment } from '../../src/explorer/experiments.ts'
import { encodeShare, decodeShare } from '../../src/explorer/share.ts'
import { memoryStorage } from '../../src/storage.ts'

const state = { f: 'sin(x)', x: 1.25, view: { cx: 0, cy: 0, half: 5 }, keys: true, taylor: { n: 5, a: 0 }, limit: 0, second: true }
const entry = (id: string, q = encodeShare(state)): Experiment => ({ id, name: id, q })
const withRaw = (text: string) => { const s = memoryStorage(); s.setItem(STORAGE_KEY, text); return s }

describe('encode and decode', () => {
  it('gives back the same state, toggles included', () => {
    expect(decodeShare(encodeShare(state))).toEqual(state)
  })
  it('drops bad Taylor and limit values', () => {
    expect(decodeShare('explorer?f=x&tn=99&ta=0&la=abc')).toEqual({ f: 'x' })
    expect(decodeShare('explorer?f=x&tn=2.5&ta=0')).toEqual({ f: 'x' })
  })
})

describe('the saved list', () => {
  it('saves, loads again and keeps only the link text (no f(x) or derivative values)', () => {
    const store = memoryStorage()
    const added = addExperiment([], '  My   sine ', encodeShare(state), 'a')
    expect(added.ok).toBe(true)
    if (!added.ok) return
    expect(saveExperiments(store, added.entries)).toBe(true)
    const loaded = loadExperiments(store)
    expect(loaded.message).toBe('')
    expect(loaded.entries).toEqual([{ id: 'a', name: 'My sine', q: encodeShare(state) }])
    expect(Object.keys(loaded.entries[0]).sort()).toEqual(['id', 'name', 'q'])
  })
  it('renames and removes, and ignores an empty new name', () => {
    const list = [entry('a'), entry('b')]
    expect(renameExperiment(list, 'b', 'new')[1].name).toBe('new')
    expect(renameExperiment(list, 'b', '   ')[1].name).toBe('b')
    expect(removeExperiment(list, 'a').map((e) => e.id)).toEqual(['b'])
  })
  it('stops at 50 entries and refuses a function that does not parse', () => {
    const full = Array.from({ length: MAX_ENTRIES }, (_, i) => entry(String(i)))
    const r = addExperiment(full, 'x', encodeShare(state), 'z')
    expect(r.ok === false && r.message).toMatch(/50/)
    expect(addExperiment([], 'x', 'explorer?f=%3C', 'z').ok).toBe(false)
    const named = addExperiment([], '', encodeShare(state), 'z')
    expect(named.ok && named.entries[0].name).toBe('Experiment 1')
  })
})

describe('broken storage', () => {
  it('corrupt JSON gives an empty list and a message', () => {
    for (const text of ['{oops', '{"a":1}', 'null', '5']) {
      const r = loadExperiments(withRaw(text))
      expect(r.entries).toEqual([])
      expect(r.message).toMatch(/could not be read/)
    }
  })
  it('skips bad and old entries and says how many', () => {
    const data = [entry('ok'), null, 3, { id: 'a', name: 'old', f: 'x' }, entry('bad', 'explorer?f=%29%28'), entry('js', 'javascript:alert(1)')]
    const r = loadExperiments(withRaw(JSON.stringify(data)))
    expect(r.entries.map((e) => e.id)).toEqual(['ok'])
    expect(r.message).toMatch(/5 saved entries could not be read and were skipped/)
  })
  it('a store that throws gives a message and saving returns false', () => {
    const broken = { getItem: () => { throw new Error('no') }, setItem: () => { throw new Error('no') } }
    expect(loadExperiments(broken).message).toMatch(/does not allow saving/)
    expect(saveExperiments(broken, [])).toBe(false)
  })
})
