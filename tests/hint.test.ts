// Tests for api/hint.ts. None of these reach Gemini: they stop at the
// method check or the validation, or test the fallback text directly.
import { describe, it, expect } from 'vitest'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { RANGES } from '../src/sliders.ts'
import handler, { validate, fallbackHint, leaksAnswer, buildPrompt, allowRequest } from '../api/hint.ts'

const good = { f: 'square', a: 2, b: 1, c: 1, d: 3, wrongAnswers: 0 }

// Calls the handler with a fake request and records what it sends back.
async function call(method: string, body: unknown) {
  const result = { status: 0, json: undefined as unknown }
  const res = {
    status(s: number) {
      result.status = s
      return res
    },
    json(j: unknown) {
      result.json = j
      return res
    },
  }
  await handler({ method, body } as VercelRequest, res as unknown as VercelResponse)
  return result
}

describe('handler', () => {
  it('rejects GET with 405', async () => {
    expect((await call('GET', good)).status).toBe(405)
  })

  it('rejects bad input with 400', async () => {
    expect((await call('POST', { ...good, f: 'cube' })).status).toBe(400)
  })
})

describe('validate', () => {
  it('accepts good input', () => {
    expect(validate(good)).toEqual(good)
  })

  it('rejects an unknown f', () => {
    expect(validate({ ...good, f: 'cube' })).toBeNull()
    expect(validate({ ...good, f: 'toString' })).toBeNull() // not a real key
  })

  it.each([
    ['a too big', { a: 11 }],
    ['b too small', { b: 0 }],
    ['c too small', { c: -11 }],
    ['d too big', { d: 10.5 }],
    ['a as text', { a: '2' }],
    ['b not a number', { b: NaN }],
    ['wrongAnswers not whole', { wrongAnswers: 1.5 }],
    ['wrongAnswers too big', { wrongAnswers: 21 }],
  ])('rejects %s', (_name, change) => {
    expect(validate({ ...good, ...change })).toBeNull()
  })

  it('rejects missing or too long bodies', () => {
    expect(validate(null)).toBeNull()
    expect(validate({ f: 'square' })).toBeNull()
    expect(validate({ ...good, extra: 'x'.repeat(400) })).toBeNull()
  })
})

describe('fallbackHint', () => {
  it('explains each changed value', () => {
    expect(fallbackHint(good)).toBe('|a| = 2 makes it 2 times taller. c = 1 moves it 1 to the right. d = 3 moves it 3 up.')
  })

  it('mentions the flip and the width', () => {
    const text = fallbackHint({ ...good, a: -0.5, b: 2, c: 0, d: 0 })
    expect(text).toContain('flipped upside down')
    expect(text).toContain('flatter')
    expect(text).toContain('narrower')
  })

  it('handles the starting values', () => {
    expect(fallbackHint({ ...good, a: 1, c: 0, d: 0 })).toContain('just f(x)')
  })
})

// --- Target-aware hints (during the activity) ---

const target = { f: 'square', a: 1, b: 1, c: 2, d: 0 }
const withTarget = { ...good, a: 1, c: 0, d: 0, target } // student at f(x), target moved right

describe('validate with a target', () => {
  it('accepts a valid target', () => {
    expect(validate(withTarget)).toEqual(withTarget)
  })

  it('still accepts a request without a target', () => {
    expect(validate(good)?.target).toBeUndefined()
  })

  it.each([
    ['unknown f', { f: 'cube' }],
    ['built-in name as f', { f: 'toString' }],
    ['a different f from the current one', { f: 'sine' }],
    ['a too big', { a: 11 }],
    ['b too small', { b: 0 }],
    ['c too small', { c: -11 }],
    ['d as text', { d: '1' }],
    ['a not a number', { a: NaN }],
  ])('rejects a target with %s', (_name, change) => {
    expect(validate({ ...withTarget, target: { ...target, ...change } })).toBeNull()
  })

  it('rejects a target that is not an object', () => {
    for (const bad of [null, 'c=2', 5, []]) expect(validate({ ...withTarget, target: bad })).toBeNull()
  })

  it('returns 400 for a bad target', async () => {
    expect((await call('POST', { ...withTarget, target: { ...target, c: 99 } })).status).toBe(400)
  })
})

describe('fallbackHint with a target', () => {
  // Student values: start from the target and change some of them.
  const hintFor = (student: object, wrongAnswers = 0) =>
    fallbackHint({ ...target, ...student, wrongAnswers, target } as Parameters<typeof fallbackHint>[0])

  it('names one slider and a direction', () => {
    expect(hintFor({ c: 0 })).toBe('Your curve is too far left. Move the c slider up to shift it right.')
    expect(hintFor({ c: 3 })).toContain('Move the c slider down')
    expect(hintFor({ d: 2 })).toBe('Your curve is too high. Move the d slider down to lower it.')
    expect(hintFor({ a: -1 })).toContain('upside down')
    expect(hintFor({ a: 2 })).toBe('The target is flatter than yours. Move the a slider closer to 0.')
    expect(hintFor({ b: 0.5 })).toBe('The target is narrower than yours. Move the b slider up.')
  })

  it('fixes left/right first when several sliders are wrong', () => {
    const text = hintFor({ c: -1, d: 3, a: 2 })
    expect(text).toContain('c slider')
    expect(text).not.toMatch(/\b[abd] slider/)
  })

  it('never gives the target number', () => {
    const text = hintFor({ c: -3 }, 5)
    expect(text).not.toContain('2')
  })

  it('tells a stuck student roughly how big the change is', () => {
    expect(hintFor({ c: 1.5 }, 2)).toContain('small change')
    expect(hintFor({ c: -3 }, 2)).toContain('big change')
    expect(hintFor({ c: -3 }, 1)).not.toContain('change.')
  })

  it('says when the curve already matches, even with different values', () => {
    expect(hintFor({})).toContain('already matches')
    // 0.5·x² drawn two ways
    const goal = { f: 'square', a: 0.5, b: 1, c: 0, d: 0 }
    const text = fallbackHint({ f: 'square', a: 2, b: 0.5, c: 0, d: 0, wrongAnswers: 0, target: goal })
    expect(text).toContain('already matches')
  })

  it('uses wave words for sine', () => {
    const goal = { f: 'sine', a: 2, b: 2, c: 0, d: 1 }
    const text = fallbackHint({ ...goal, b: 1, wrongAnswers: 0, target: goal })
    expect(text).toBe('The target repeats more often than yours. Move the b slider up.')
  })
})

describe('Gemini guard and prompt', () => {
  const input = { ...withTarget, wrongAnswers: 0 }

  it('spots a reply that gives away a target value', () => {
    expect(leaksAnswer('Set c to 2 to move it right.', input)).toBe(true)
    expect(leaksAnswer('Try c = 2.', input)).toBe(true)
    expect(leaksAnswer('Move the c slider up to shift the graph right.', input)).toBe(false)
    expect(leaksAnswer('Set c to 25.', input)).toBe(false) // a different number
    expect(leaksAnswer('Set c to 2.5.', input)).toBe(false) // also different
  })

  it('asks Gemini to compare and pick one slider only when a target is sent', () => {
    expect(buildPrompt(input)).toContain('Choose ONE slider')
    expect(buildPrompt(input)).toContain('Do not give the target values')
    expect(buildPrompt(good)).not.toContain('target')
  })
})

describe('0.05 steps on the server', () => {
  it('accepts 0.95 and 1.35 for the values and the target', () => {
    const body = { f: 'square', a: 0.95, b: 1.35, c: 1.35, d: -0.95, wrongAnswers: 0, target: { f: 'square', a: 0.95, b: 1, c: 1.35, d: 0 } }
    expect(validate(body)).toEqual(body)
  })
})

describe('exact typed values on the server', () => {
  it('accepts any number inside the range, not only 0.05 steps', () => {
    const body = { f: 'sine', a: 0.67, b: 1.2345, c: -2.718, d: 0.67, wrongAnswers: 1, target: { f: 'sine', a: 1.2345, b: 0.67, c: -2.718, d: -2.718 } }
    expect(validate(body)).toEqual(body)
  })

  it('still rejects values outside the range', () => {
    expect(validate({ ...good, a: 10.0001 })).toBeNull()
    expect(validate({ ...good, b: 0.2499 })).toBeNull()
  })
})

describe('body length with exact values', () => {
  it('fits the longest possible request under the 300 character limit', () => {
    const v = { a: -2.7183, b: 2.7183, c: -4.7183, d: -4.7183 }
    const body = { f: 'square', ...v, wrongAnswers: 20, target: { f: 'square', ...v } }
    expect(JSON.stringify(body).length).toBeLessThan(300)
    expect(validate(body)).toEqual(body)
  })
})

describe('server ranges match the sliders', () => {
  it('accepts the min and max of each slider, and rejects just outside them', () => {
    for (const [key, { min, max }] of Object.entries(RANGES)) {
      expect(validate({ ...good, [key]: min }), `${key} = ${min}`).not.toBeNull()
      expect(validate({ ...good, [key]: max }), `${key} = ${max}`).not.toBeNull()
      expect(validate({ ...good, [key]: min - 0.01 }), `${key} below min`).toBeNull()
      expect(validate({ ...good, [key]: max + 0.01 }), `${key} above max`).toBeNull()
    }
  })
})

describe('allowRequest', () => {
  it('allows 15 requests a minute per visitor, then blocks, then allows again', () => {
    const t0 = 1_000_000
    for (let i = 0; i < 15; i++) expect(allowRequest('v1', t0 + i)).toBe(true)
    expect(allowRequest('v1', t0 + 20)).toBe(false)
    expect(allowRequest('v2', t0 + 20)).toBe(true) // another visitor is not affected
    expect(allowRequest('v1', t0 + 61_000)).toBe(true) // the window has passed
  })
})
