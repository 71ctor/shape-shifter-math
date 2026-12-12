import { describe, it, expect } from 'vitest'
import { loadProgressRecord, saveProgressRecord, finishLesson, lessonLabel, missingPrerequisites, PROGRESS_KEY } from '../../src/explorer/progress.ts'
import { CONCEPTS, getConcept } from '../../src/content/index.ts'
import { memoryStorage } from '../../src/storage.ts'

const derivative = getConcept('derivative')!
const riemann = getConcept('riemann-sum')!
const limits = getConcept('limits')!

describe('progress store', () => {
  it('a finished lesson is still there after loading again', () => {
    const store = memoryStorage()
    saveProgressRecord(store, finishLesson({}, 'derivative', 4, 5))
    const p = loadProgressRecord(store)
    expect(p).toEqual({ derivative: { score: 4, total: 5 } })
    expect(lessonLabel(derivative, p)).toBe(`✓ ${derivative.title} (4 of 5)`)
    expect(lessonLabel(riemann, p)).toBe(riemann.title)
  })
  it('keeps the best score', () => {
    const p = finishLesson(finishLesson({}, 'derivative', 4, 5), 'derivative', 1, 5)
    expect(p.derivative.score).toBe(4)
    expect(finishLesson(p, 'derivative', 5, 5).derivative.score).toBe(5)
  })
  it('ignores corrupt data safely', () => {
    for (const text of ['{oops', 'null', '[1]', '"x"', '{"derivative":{"score":9,"total":5}}', '{"derivative":5}', '{"derivative":{"score":-1,"total":5}}']) {
      const s = memoryStorage()
      s.setItem(PROGRESS_KEY, text)
      expect(loadProgressRecord(s)).toEqual({})
    }
    const broken = { getItem: () => { throw new Error('no') }, setItem: () => { throw new Error('no') } }
    expect(loadProgressRecord(broken)).toEqual({})
    expect(() => saveProgressRecord(broken, {})).not.toThrow()
  })
})

describe('prerequisites', () => {
  it('the Riemann lesson suggests the derivative lesson until it is finished', () => {
    expect(missingPrerequisites(riemann, CONCEPTS, {})).toEqual([derivative])
    expect(missingPrerequisites(riemann, CONCEPTS, finishLesson({}, 'derivative', 0, 5))).toEqual([])
  })
  it('topics that are not lessons here are not suggested', () => {
    expect(missingPrerequisites(limits, CONCEPTS, {})).toEqual([])
  })
  it('the derivative lesson suggests the limits lesson first', () => {
    expect(missingPrerequisites(derivative, CONCEPTS, {})).toEqual([limits])
  })
})
