import { describe, it, expect } from 'vitest'
import { encodeLab, decodeLab, isLabLink } from '../src/lab/share.ts'
import type { LabState } from '../src/lab/store.ts'

const state: LabState = {
  rows: [
    { id: 'a', text: 'y = x^2 - 4', hidden: false, color: 0 },
    { id: 'b', text: 'y = a*sin(x)', hidden: true, color: 3 },
    { id: 'c', text: '', hidden: false, color: 1 },
  ],
  sliders: { a: { value: 2, min: -5, max: 5 } },
}

describe('lab share link', () => {
  it('round trips formulas, colours, hidden rows and sliders, and drops empty rows', () => {
    const link = '#' + encodeLab(state)
    expect(isLabLink(link)).toBe(true)
    const back = decodeLab(link)!
    expect(back.rows.map((r) => [r.text, r.color, r.hidden])).toEqual([['y = x^2 - 4', 0, false], ['y = a*sin(x)', 3, true]])
    expect(back.sliders).toEqual(state.sliders)
    expect(new Set(back.rows.map((r) => r.id)).size).toBe(2)
  })
  it('an empty lab encodes to plain lab and does not count as a link', () => {
    expect(encodeLab({ rows: [], sliders: {} })).toBe('lab')
    expect(isLabLink('#lab')).toBe(false)
  })
  it('rejects broken or hostile links without throwing', () => {
    expect(decodeLab('#lab?')).toBeNull()
    expect(decodeLab('#lab?f=' + 'x'.repeat(500))).toBeNull()
    expect(decodeLab('#lab?' + Array.from({ length: 60 }, () => 'f=x').join('&'))).toBeNull()
    expect(decodeLab('#lab?f=%E0%A4%A')).not.toBeUndefined() // bad escape: no throw
  })
  it('ignores bad colours and bad sliders but keeps the formulas', () => {
    const s = decodeLab('#lab?f=x&f=x%5E2&c=99,-1&s=A:1:0:2&s=b:5:0:2&s=c:1:0:2')!
    expect(s.rows.map((r) => r.color)).toEqual([0, 1])
    expect(Object.keys(s.sliders)).toEqual(['c'])
  })
  it('never executes anything: formula text is only stored as text', () => {
    const s = decodeLab('#lab?f=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E')!
    expect(s.rows[0].text).toBe('<img src=x onerror=alert(1)>')
  })
})
