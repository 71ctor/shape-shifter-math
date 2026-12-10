// Tests for the question bank and the random picks (src/questions.ts).
import { describe, it, expect } from 'vitest'
import { MATCH_BANK, pickSet, pickMatchSet, validPick } from '../src/questions.ts'
import { curvesMatch } from '../src/quiz.ts'
import { RANGES } from '../src/sliders.ts'

const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
}

describe('match the graph bank', () => {
  it('has 20 questions with different titles and difficulties 1 to 3', () => {
    expect(MATCH_BANK).toHaveLength(20)
    expect(new Set(MATCH_BANK.map((q) => q.title)).size).toBe(20)
    for (const q of MATCH_BANK) expect([1, 2, 3]).toContain(q.difficulty)
  })

  it('has targets the sliders can reach (0.05 steps, inside each range)', () => {
    const onGrid = (v: number, min: number, max: number) =>
      v >= min && v <= max && Math.abs(v * 20 - Math.round(v * 20)) < 1e-9
    for (const q of MATCH_BANK) {
      for (const key of ['a', 'b', 'c', 'd'] as const) {
        expect(onGrid(q.target[key], RANGES[key].min, RANGES[key].max), `${q.title} ${key}`).toBe(true)
      }
    }
  })

  it('has no target that is already solved at the start (sliders at a = 1, b = 1, c = 0, d = 0)', () => {
    for (const q of MATCH_BANK) expect(curvesMatch(q.f, { a: 1, b: 1, c: 0, d: 0 }, q.target), q.title).toBe(false)
  })

  it('has no two questions with the same curve', () => {
    MATCH_BANK.forEach((p, i) =>
      MATCH_BANK.slice(i + 1).forEach((q) => {
        if (p.f === q.f) expect(curvesMatch(p.f, p.target, q.target), `${p.title} / ${q.title}`).toBe(false)
      }),
    )
  })
})

describe('random picks', () => {
  it('never picks the same question twice', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const ids = pickSet(20, 5, seeded(seed))
      expect(new Set(ids).size).toBe(5)
      expect(validPick(ids, 20, 5)).toBe(true)
    }
  })

  it('sorts the 5 match questions from easy to hard', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const levels = pickMatchSet(seeded(seed)).map((i) => MATCH_BANK[i].difficulty)
      expect(levels).toEqual([...levels].sort())
    }
  })

  it('gives different sets for different random numbers', () => {
    const sets = new Set(Array.from({ length: 20 }, (_, s) => pickMatchSet(seeded(s + 1)).join(',')))
    expect(sets.size).toBeGreaterThan(10)
  })

  it('rejects saved picks that are broken', () => {
    expect(validPick([0, 1, 2, 3, 4], 20, 5)).toBe(true)
    expect(validPick([0, 1, 2, 3, 3], 20, 5)).toBe(false) // repeat
    expect(validPick([0, 1, 2, 3, 20], 20, 5)).toBe(false) // outside the bank
    expect(validPick([0, 1, 2, 3], 20, 5)).toBe(false) // too short
    expect(validPick('0,1,2,3,4', 20, 5)).toBe(false)
  })
})
