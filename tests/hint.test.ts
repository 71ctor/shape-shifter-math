// Tests for api/hint.ts. None of these reach Gemini: they stop at the
// method check or the validation, or test the fallback text directly.
import { describe, it, expect } from 'vitest'
import type { VercelRequest, VercelResponse } from '@vercel/node'
import handler, { validate, fallbackHint } from '../api/hint.ts'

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
    ['a too big', { a: 4 }],
    ['b too small', { b: 0 }],
    ['c too small', { c: -6 }],
    ['d too big', { d: 5.5 }],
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
