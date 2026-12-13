import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { encodeShare, decodeShare, isExplorerHash, createThrottle, MAX_TEXT, type ShareState } from '../src/explorer/share.ts'
import { createExplorerState } from '../src/explorer/state.ts'

describe('encode and decode round trip', () => {
  it('f and x', () => {
    const s: ShareState = { f: '3x^2 - 2x + 1', x: 1 }
    const hash = encodeShare(s)
    expect(hash).toBe('explorer?f=3x%5E2+-+2x+%2B+1&x=1')
    expect(decodeShare('#' + hash)).toEqual(s)
  })
  it('everything: f, g, x, view, secant, f″', () => {
    const s: ShareState = { f: 'sin(x)', g: 'x^3', x: -2.5, view: { cx: 1.5, cy: -2, half: 4 }, secant: 0.5, second: true }
    expect(decodeShare(encodeShare(s))).toEqual(s)
    expect(decodeShare('#' + encodeShare(s))).toEqual(s)
  })
  it('a minimal state has no query', () => {
    expect(encodeShare({})).toBe('explorer')
    expect(decodeShare('#explorer')).toEqual({})
  })
  it('numbers lose only float noise', () => {
    const d = decodeShare(encodeShare({ f: 'x', x: 0.1 + 0.2 }))
    expect(d.x).toBeCloseTo(0.3, 12)
  })
  it('round trip of 3x^2 - 2x + 1 at x = 1 restores slope 4', () => {
    const d = decodeShare(encodeShare({ f: '3x^2 - 2x + 1', x: 1 }))
    const store = createExplorerState(d.f)
    store.setSelectedX(d.x!)
    expect(store.getState().slope).toBe(4)
  })
  it('the bare form from the ticket also works: #f=x%5E2&x=3', () => {
    expect(decodeShare('#f=x%5E2&x=3')).toEqual({ f: 'x^2', x: 3 })
    expect(isExplorerHash('#f=x%5E2&x=3')).toBe(true)
  })
})

describe('broken links never throw and give defaults', () => {
  it('#f=sin(&x=abc loads nothing', () => {
    expect(decodeShare('#f=sin(&x=abc')).toEqual({})
    expect(decodeShare('#explorer?f=sin(&x=abc')).toEqual({})
  })
  it('keeps the good parts and drops the bad ones', () => {
    expect(decodeShare('#explorer?f=x%5E2&x=abc&g=((')).toEqual({ f: 'x^2' })
    expect(decodeShare('#explorer?f=1/&x=4')).toEqual({ x: 4 })
  })
  it('clamps x, and rejects a view outside the zoom and pan limits', () => {
    expect(decodeShare('#explorer?x=5000').x).toBe(100)
    expect(decodeShare('#explorer?x=-5000').x).toBe(-100)
    expect(decodeShare('#explorer?cx=0&cy=0&half=0.1').view).toBeUndefined()
    expect(decodeShare('#explorer?cx=0&cy=0&half=1000').view).toBeUndefined()
    expect(decodeShare('#explorer?cx=99999&cy=0&half=5').view).toBeUndefined()
    expect(decodeShare('#explorer?cx=0&cy=0').view).toBeUndefined()
    expect(decodeShare('#explorer?cx=0&cy=0&half=5').view).toEqual({ cx: 0, cy: 0, half: 5 })
  })
  it('rejects Infinity, NaN, empty, secant outside 0 to 1, and a very long function', () => {
    expect(decodeShare('#explorer?x=Infinity')).toEqual({})
    expect(decodeShare('#explorer?x=NaN')).toEqual({})
    expect(decodeShare('#explorer?x=')).toEqual({})
    expect(decodeShare('#explorer?sec=2')).toEqual({})
    expect(decodeShare('#explorer?sec=-1')).toEqual({})
    expect(decodeShare('#explorer?f=' + 'x%2B'.repeat(MAX_TEXT))).toEqual({})
  })
  it('does not throw on odd text', () => {
    for (const h of ['', '#', '#?', '#explorer?', '#explorer?%', '#explorer?%E0%A4%A', '#f=%', '#explorer??f=x', '#=&=&', '#x=1&x=2', '#__proto__=1']) {
      expect(() => decodeShare(h), h).not.toThrow()
    }
    expect(decodeShare('#explorer?%')).toEqual({})
  })
  it('a function that is code, not maths, is dropped', () => {
    expect(decodeShare('#explorer?f=alert(1)')).toEqual({})
    expect(decodeShare('#explorer?f=constructor')).toEqual({})
    expect(decodeShare('#explorer?g=%3Cscript%3E')).toEqual({})
  })
})

describe('the hash holds maths state only', () => {
  it('writes only the known keys, and ignores unknown ones when reading', () => {
    const wild = { f: 'x', token: 'secret', user: 'vic', key: 'abc' } as unknown as ShareState
    const hash = encodeShare(wild)
    expect(hash).toBe('explorer?f=x')
    const keys = [...new URLSearchParams(encodeShare({ f: 'x', g: 'x^2', x: 1, view: { cx: 0, cy: 0, half: 5 }, secant: 0.1, second: true }).split('?')[1]).keys()]
    expect(keys.sort()).toEqual(['cx', 'cy', 'd2', 'f', 'g', 'half', 'sec', 'x'])
    expect(decodeShare('#explorer?f=x&token=secret&user=vic')).toEqual({ f: 'x' })
  })
  it('does not touch storage, cookies or the network', () => {
    const src = readFileSync('src/explorer/share.ts', 'utf8')
    expect(src).not.toMatch(/localStorage|sessionStorage|document\.cookie|fetch\(|XMLHttpRequest/)
  })
})

describe('writing is throttled', () => {
  it('at most one write per gap, the last request wins', () => {
    let t = 0
    const timers: Array<{ fn: () => void; at: number }> = []
    let writes = 0
    const request = createThrottle(() => writes++, 333, () => t, (fn, ms) => timers.push({ fn, at: t + ms }))
    request() // at once
    expect(writes).toBe(1)
    for (let i = 0; i < 50; i++) { t += 5; request() } // a drag: 250 ms of requests
    expect(writes).toBe(1)
    expect(timers.length).toBe(1)
    t = 333
    timers.shift()!.fn()
    expect(writes).toBe(2)
    t = 1000
    request()
    expect(writes).toBe(3)
  })
})

describe('main.ts uses replaceState, not pushState', () => {
  it('so the Back button is not filled with every drag', () => {
    const src = readFileSync('src/main.ts', 'utf8')
    expect(src).toMatch(/history\.replaceState/)
    expect(src).not.toMatch(/history\.pushState/)
  })
})
