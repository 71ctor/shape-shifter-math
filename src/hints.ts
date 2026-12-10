// hints.ts: decides when the page may call /api/hint, and remembers the last reply.
// No page code here, so it is easy to test (tests/hints.test.ts).
//
// Rules:
// - The AI is called only when the student presses Hint, or once by itself
//   after the 2nd wrong Check on a question. Moving sliders never calls it.
// - After a call, the Hint button rests for 3 seconds.
// - The last reply is kept. Asking again with exactly the same values and
//   target gives that reply back without calling the server.

export interface HintValues {
  f: string
  a: number
  b: number
  c: number
  d: number
}

export interface HintRequest extends HintValues {
  wrongAnswers: number
  target?: HintValues
}

export interface HintReply {
  text: string
  source: 'gemini' | 'fallback' | 'offline'
}

export const COOLDOWN_MS = 3000

// Two requests share a cached reply when values and target are exactly the same.
// "stuck" is part of the key because after 2 wrong answers the server gives a
// more direct hint, so an older, gentler reply should not be reused.
export function hintKey(r: HintRequest): string {
  const { f, a, b, c, d, target } = r
  return JSON.stringify({ f, a, b, c, d, target: target ?? null, stuck: r.wrongAnswers >= 2 })
}

// The automatic hint fires once per question: on the wrong Check that makes
// the count reach exactly 2. Later wrong answers (3, 4, ...) do not fire it again.
export function shouldAutoHint(correct: boolean, wrongAnswers: number): boolean {
  return !correct && wrongAnswers === 2
}

// `fetchHint` does the real network call. `now` is the clock (tests pass a fake one).
export function createHintClient(fetchHint: (r: HintRequest) => Promise<HintReply>, now: () => number = Date.now) {
  let last: { key: string; reply: HintReply } | null = null
  let lastCall = -Infinity

  const coolingDown = () => now() - lastCall < COOLDOWN_MS

  // Returns the reply, or null when the button is resting and nothing is cached.
  // `auto` is the hint after the 2nd wrong Check: it skips the rest time once.
  async function ask(r: HintRequest, auto = false): Promise<{ reply: HintReply; cached: boolean } | null> {
    const key = hintKey(r)
    if (last?.key === key) return { reply: last.reply, cached: true } // no API call
    if (!auto && coolingDown()) return null

    lastCall = now()
    const reply = await fetchHint(r)
    // Keep server replies. Do not keep "offline", so the next press can retry.
    if (reply.source !== 'offline') last = { key, reply }
    return { reply, cached: false }
  }

  return { ask, coolingDown }
}
