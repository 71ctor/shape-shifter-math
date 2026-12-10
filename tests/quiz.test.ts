// Tests for the answer checking and the navigation in src/quiz.ts.
import { describe, it, expect } from 'vitest'
import {
  QUESTIONS, curvesMatch, pointsFor, checkAnswer, newProgress,
  totalScore, isFinished, loadProgress, saveProgress,
  goTo, goNext, goPrev, canGoNext, canGoPrev, solvedCount, firstUnsolved, stepLabel,
} from '../src/quiz.ts'

describe('curvesMatch', () => {
  it('matches the exact target', () => {
    const t = { a: 1, b: 1, c: 2, d: 0 }
    expect(curvesMatch('square', t, t)).toBe(true)
  })

  it('rejects a curve that is a little off', () => {
    expect(curvesMatch('square', { a: 1, b: 1, c: 1.75, d: 0 }, { a: 1, b: 1, c: 2, d: 0 })).toBe(false)
    expect(curvesMatch('sine', { a: 2, b: 2, c: 0.25, d: 1 }, { a: 2, b: 2, c: 0, d: 1 })).toBe(false)
  })

  it('accepts different values that draw the same curve', () => {
    // 2·(0.5x)² = 0.5x², and 1·|2x| = 2·|x|
    expect(curvesMatch('square', { a: 2, b: 0.5, c: 1, d: -2 }, { a: 0.5, b: 1, c: 1, d: -2 })).toBe(true)
    expect(curvesMatch('abs', { a: 1, b: 2, c: 0, d: 0 }, { a: 2, b: 1, c: 0, d: 0 })).toBe(true)
  })
})

describe('questions', () => {
  it('has 5 targets the sliders can reach, none already solved at the start', () => {
    expect(QUESTIONS).toHaveLength(5)
    const onGrid = (v: number, min: number, max: number) => v >= min && v <= max && Number.isInteger(v * 4)
    for (const q of QUESTIONS) {
      const { a, b, c, d } = q.target
      expect(onGrid(a, -3, 3) && onGrid(b, 0.25, 3) && onGrid(c, -5, 5) && onGrid(d, -5, 5)).toBe(true)
      expect(curvesMatch(q.f, { a: 1, b: 1, c: 0, d: 0 }, q.target)).toBe(false)
    }
  })
})

describe('pointsFor', () => {
  it('gives 3, 2, then 1 point', () => {
    expect([0, 1, 2, 7].map(pointsFor)).toEqual([3, 2, 1, 1])
  })
})

describe('checkAnswer', () => {
  const wrong = { a: 1, b: 1, c: 0, d: 0 }
  const right = QUESTIONS[0].target

  it('counts a wrong answer without changing the old progress', () => {
    const start = newProgress()
    const { correct, progress } = checkAnswer(start, wrong)
    expect(correct).toBe(false)
    expect(progress.wrong[0]).toBe(1)
    expect(progress.results[0]).toBeNull()
    expect(start.wrong[0]).toBe(0)
  })

  it('gives fewer points after wrong answers', () => {
    let p = checkAnswer(newProgress(), wrong).progress
    const result = checkAnswer(p, right)
    p = result.progress
    expect(result.correct).toBe(true)
    expect(p.results[0]).toBe(2)
    expect(totalScore(p)).toBe(2)
  })

  it('does not change a question that is already solved', () => {
    const solved = checkAnswer(newProgress(), right).progress
    const again = checkAnswer(solved, wrong)
    expect(again.correct).toBe(true)
    expect(again.progress).toBe(solved)
  })

  it('is finished when every question is solved', () => {
    expect(isFinished(newProgress())).toBe(false)
    expect(isFinished({ ...newProgress(), results: [3, 3, 2, 1, 3] })).toBe(true)
  })
})

describe('saving progress', () => {
  // A tiny stand-in for localStorage.
  const fakeStore = () => {
    const data = new Map<string, string>()
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
  }

  it('saves and loads the same progress', () => {
    const store = fakeStore()
    const p = { current: 2, results: [3, 2, null, null, null], wrong: [0, 1, 4, 0, 0] }
    saveProgress(store, p)
    expect(loadProgress(store)).toEqual(p)
  })

  it('starts fresh when nothing is saved or the data is broken', () => {
    expect(loadProgress(fakeStore())).toEqual(newProgress())
    for (const bad of ['{not json', '{"current":9,"results":[],"wrong":[]}', '{"current":0,"results":[9,null,null,null,null],"wrong":[0,0,0,0,0]}']) {
      const store = fakeStore()
      store.setItem('shape-shifter-quiz-v1', bad)
      expect(loadProgress(store)).toEqual(newProgress())
    }
  })

  it('keeps working if storage is blocked', () => {
    const blocked = { getItem: () => null, setItem: () => { throw new Error('blocked') } }
    expect(() => saveProgress(blocked, newProgress())).not.toThrow()
  })
})

describe('navigation', () => {
  const at = (current: number) => ({ ...newProgress(), current })

  it('jumps to any question', () => {
    expect(goTo(newProgress(), 3).current).toBe(3)
    expect(goTo(at(4), 0).current).toBe(0)
  })

  it('ignores a jump outside the 5 questions', () => {
    const p = at(2)
    for (const bad of [-1, 5, 99, 1.5, NaN]) expect(goTo(p, bad)).toBe(p)
  })

  it('moves one step with Next and Previous', () => {
    expect(goNext(at(1)).current).toBe(2)
    expect(goPrev(at(1)).current).toBe(0)
  })

  it('stops at the first and last question', () => {
    expect(canGoPrev(at(0))).toBe(false)
    expect(goPrev(at(0)).current).toBe(0)
    expect(canGoNext(at(4))).toBe(false)
    expect(goNext(at(4)).current).toBe(4)
    expect(canGoPrev(at(4)) && canGoNext(at(0))).toBe(true)
  })

  it('keeps score and wrong answers, and does not change the old progress', () => {
    const p = { current: 0, results: [3, null, 2, null, null], wrong: [0, 4, 1, 0, 0] }
    const moved = goTo(p, 3)
    expect(moved.results).toEqual(p.results)
    expect(moved.wrong).toEqual(p.wrong)
    expect(totalScore(moved)).toBe(5)
    expect(p.current).toBe(0)
  })

  it('checks the question you jumped to', () => {
    const p = goTo(newProgress(), 2)
    const { correct, progress } = checkAnswer(p, QUESTIONS[2].target)
    expect(correct).toBe(true)
    expect(progress.results).toEqual([null, null, 3, null, null])
  })

  it('saves the question you are on', () => {
    const data = new Map<string, string>()
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) }
    saveProgress(store, goTo(newProgress(), 4))
    expect(loadProgress(store).current).toBe(4)
  })
})

describe('done / not done', () => {
  const p = { current: 0, results: [3, null, 1, null, null], wrong: [0, 0, 2, 0, 0] }

  it('counts solved questions for the progress bar', () => {
    expect(solvedCount(newProgress())).toBe(0)
    expect(solvedCount(p)).toBe(2)
  })

  it('finds the first question that is not done', () => {
    expect(firstUnsolved(p)).toBe(1)
    expect(firstUnsolved({ ...p, results: [3, 3, 3, 3, 3] })).toBe(-1)
  })

  it('labels each numbered button for screen readers', () => {
    expect(stepLabel(p, 0)).toBe('Question 1, Shift it sideways, done')
    expect(stepLabel(p, 1)).toBe('Question 2, Shift it two ways, not done')
  })
})
