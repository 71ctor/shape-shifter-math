// Source checks for right-button pan: one shared helper, used by every graph.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { panView, type View } from '../src/graph.ts'

const read = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8')

describe('right-button pan', () => {
  it('moves the view by the drag, in world units', () => {
    const v: View = { cx: 0, cy: 0, half: 10 }
    expect(panView(v, -2, 3)).toMatchObject({ cx: -2, cy: 3, half: 10 })
  })
  it('is added by the shared view controls and turns the browser menu off', () => {
    const g = read('graph.ts')
    expect(g).toMatch(/export function attachRightPan/)
    expect(g).toMatch(/'contextmenu', \(event\) => event\.preventDefault\(\)/)
    expect(g).toMatch(/event\.button !== 2/)
    expect(g).toMatch(/attachRightPan\(canvas, \(\) => view/)
  })
  it('lets the derivative, second derivative, area and lesson graphs pan too', () => {
    expect(read('explorer/view.ts')).toMatch(/linked: \[bottom, secondCanvas\]/)
    expect(read('explorer/integration.ts')).toMatch(/attachRightPan\(accCanvas/)
    expect(read('explorer/learn.ts')).toMatch(/attachRightPan\(canvas/)
  })
  it('keeps left-button point dragging to the left button only', () => {
    expect(read('explorer/view.ts')).toMatch(/event\.button !== 0\) return/)
    expect(read('slope.ts')).toMatch(/event\.button !== 0\) return/)
  })
  it('has no left-button pan any more', () => {
    const g = read('graph.ts')
    expect(g).not.toMatch(/can-pan/)
    expect(g).not.toMatch(/event\.button !== 0\) return\n\s+last =/)
  })
  it('adds an Expand button to every graph panel', () => {
    expect(read('graph.ts')).toMatch(/export function attachExpand/)
    expect(read('graph.ts')).toMatch(/attachExpand\(canvas, onChange\)/)
    expect(read('graph.ts')).toMatch(/for \(const other of options\.linked/)
    expect(read('explorer/integration.ts')).toMatch(/attachExpand\(accCanvas/)
    expect(read('explorer/learn.ts')).toMatch(/attachExpand\(canvas/)
  })
})
