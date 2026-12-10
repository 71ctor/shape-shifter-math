// Tests for when the page calls /api/hint (src/hints.ts).
// A fake fetch counts the calls and a fake clock controls the 3 second rest.
import { describe, it, expect } from 'vitest'
import { createHintClient, hintKey, shouldAutoHint, COOLDOWN_MS, type HintRequest, type HintReply } from '../src/hints.ts'

const base: HintRequest = { f: 'square', a: 1, b: 1, c: 0, d: 0, wrongAnswers: 0 }
const target = { f: 'square', a: 1, b: 1, c: 2, d: 0 }

// Builds a client with a fake server and a clock we can move by hand.
function setup(source: HintReply['source'] = 'gemini') {
  let time = 0
  let calls = 0
  const client = createHintClient(
    async () => ({ text: `reply ${++calls}`, source }),
    () => time,
  )
  return { client, calls: () => calls, wait: (ms: number) => void (time += ms) }
}

describe('cache', () => {
  it('gives the same reply back without a call when nothing changed', async () => {
    const t = setup()
    const first = await t.client.ask(base)
    t.wait(COOLDOWN_MS) // even after the rest time, no new call is needed
    const again = await t.client.ask(base)
    expect(t.calls()).toBe(1)
    expect(again).toEqual({ reply: first!.reply, cached: true })
  })

  it('also answers from the cache while the button is resting', async () => {
    const t = setup()
    await t.client.ask(base)
    expect((await t.client.ask(base))?.cached).toBe(true)
    expect(t.calls()).toBe(1)
  })

  it('calls again when a value or the target changes', async () => {
    const t = setup()
    await t.client.ask(base)
    t.wait(COOLDOWN_MS)
    await t.client.ask({ ...base, c: 0.25 })
    t.wait(COOLDOWN_MS)
    await t.client.ask({ ...base, c: 0.25, target })
    expect(t.calls()).toBe(3)
  })

  it('keeps only the last reply', async () => {
    const t = setup()
    await t.client.ask(base)
    t.wait(COOLDOWN_MS)
    await t.client.ask({ ...base, d: 1 })
    t.wait(COOLDOWN_MS)
    await t.client.ask(base) // the first reply was replaced, so this calls again
    expect(t.calls()).toBe(3)
  })

  it('does not keep an offline reply, so the next press can retry', async () => {
    const t = setup('offline')
    await t.client.ask(base)
    t.wait(COOLDOWN_MS)
    expect((await t.client.ask(base))?.cached).toBe(false)
    expect(t.calls()).toBe(2)
  })

  it('uses the same key only for the same values and target', () => {
    expect(hintKey(base)).toBe(hintKey({ ...base }))
    expect(hintKey(base)).not.toBe(hintKey({ ...base, a: 2 }))
    expect(hintKey(base)).not.toBe(hintKey({ ...base, target }))
    // 1 wrong answer keeps the key; 2 or more changes it (the server becomes more direct)
    expect(hintKey({ ...base, wrongAnswers: 1 })).toBe(hintKey(base))
    expect(hintKey({ ...base, wrongAnswers: 2 })).not.toBe(hintKey(base))
  })
})

describe('3 second cooldown', () => {
  it('blocks a new call within 3 seconds', async () => {
    const t = setup()
    await t.client.ask(base)
    t.wait(COOLDOWN_MS - 1)
    expect(t.client.coolingDown()).toBe(true)
    expect(await t.client.ask({ ...base, c: 1 })).toBeNull()
    expect(t.calls()).toBe(1)
  })

  it('allows a new call after 3 seconds', async () => {
    const t = setup()
    await t.client.ask(base)
    t.wait(COOLDOWN_MS)
    expect(t.client.coolingDown()).toBe(false)
    expect((await t.client.ask({ ...base, c: 1 }))?.cached).toBe(false)
    expect(t.calls()).toBe(2)
  })
})

describe('automatic hint after 2 wrong answers', () => {
  it('fires only on the wrong Check that makes the count 2', () => {
    expect(shouldAutoHint(false, 1)).toBe(false)
    expect(shouldAutoHint(false, 2)).toBe(true)
    expect(shouldAutoHint(false, 3)).toBe(false) // only once per question
    expect(shouldAutoHint(true, 2)).toBe(false) // not after a correct answer
  })

  it('is not blocked by the cooldown', async () => {
    const t = setup()
    await t.client.ask({ ...base, target, wrongAnswers: 1 }) // student pressed Hint
    const auto = await t.client.ask({ ...base, target, wrongAnswers: 2 }, true) // 2nd wrong Check right after
    expect(auto?.cached).toBe(false)
    expect(t.calls()).toBe(2)
  })

  it('starts the cooldown, so an extra press right after does not call again', async () => {
    const t = setup()
    await t.client.ask({ ...base, target, wrongAnswers: 2 }, true)
    expect(await t.client.ask({ ...base, c: 1, target, wrongAnswers: 2 })).toBeNull()
    expect(t.calls()).toBe(1)
  })
})

describe('Hide button', () => {
  it('shows a hidden hint again from the cache, with no new call', async () => {
    const t = setup()
    const shown = await t.client.ask(base) // Hint pressed: 1 call
    // The student presses × (the page only hides the box), then presses Hint again,
    // once straight away and once after the rest time. Nothing changed, so no call.
    const soon = await t.client.ask(base)
    t.wait(COOLDOWN_MS * 2)
    const later = await t.client.ask(base)
    expect(soon).toEqual({ reply: shown!.reply, cached: true })
    expect(later).toEqual({ reply: shown!.reply, cached: true })
    expect(t.calls()).toBe(1)
  })
})
