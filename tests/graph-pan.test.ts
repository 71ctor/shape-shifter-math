// Source checks for drag to pan: one shared helper, used by every graph.
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { panView, type View } from '../src/graph.ts'

const read = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8')

describe('drag to pan', () => {
  it('moves the view by the drag, in world units', () => {
    const v: View = { cx: 0, cy: 0, half: 10 }
    expect(panView(v, -2, 3)).toMatchObject({ cx: -2, cy: 3, half: 10 })
  })
  it('is added by the shared view controls, with the left button and one finger', () => {
    const g = read('graph.ts')
    expect(g).toMatch(/export function attachPan/)
    expect(g).toMatch(/event\.pointerType === 'mouse' && event\.button !== 0\) return/)
    expect(g).toMatch(/touchAction = 'none'/)
    expect(g).toMatch(/attachPan\(canvas, \(\) => view/)
  })
  it('leaves the browser menu alone: no right-button pan any more', () => {
    expect(read('graph.ts')).not.toMatch(/contextmenu/)
    expect(read('graph.ts')).not.toMatch(/attachRightPan/)
  })
  it('lets the derivative, second derivative, area and lesson graphs pan too', () => {
    expect(read('explorer/view.ts')).toMatch(/linked: \[bottom, secondCanvas\]/)
    expect(read('explorer/integration.ts')).toMatch(/attachPan\(accCanvas/)
    expect(read('explorer/learn.ts')).toMatch(/attachPan\(canvas/)
  })
  it('moves the selected point only when the press starts on the point', () => {
    expect(read('explorer/view.ts')).toMatch(/if \(!nearMarker\(canvas, event\)\) return/)
    expect(read('slope.ts')).toMatch(/if \(!nearPoint\(event\)\) return/)
  })
  it('adds an Expand button to every graph panel', () => {
    expect(read('graph.ts')).toMatch(/export function attachExpand/)
    expect(read('graph.ts')).toMatch(/attachExpand\(canvas, onChange\)/)
    expect(read('graph.ts')).toMatch(/for \(const other of options\.linked/)
    expect(read('explorer/integration.ts')).toMatch(/attachExpand\(accCanvas/)
    expect(read('explorer/learn.ts')).toMatch(/attachExpand\(canvas/)
  })
})
