// api/hint.ts: Vercel function. Asks Gemini for one short hint about the graph.
// The API key stays on the server. If Gemini fails, we answer with a fixed
// hint built from the values, so the browser always gets something useful.
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { GoogleGenAI } from '@google/genai'

// Gemini model for hints: small and fast.
const MODEL = 'gemini-3.5-flash-lite';

const TIMEOUT_MS = 10000 // give up on Gemini after 10 seconds
const MAX_BODY_CHARS = 300 // the request is only a few numbers, so it is small
const MAX_HINT_CHARS = 300 // cut very long answers

const SYSTEM_INSTRUCTION = `You are a friendly maths tutor for high school students.
Use simple English. Reply in at most 2 sentences and at most 35 words.
Focus on the ONE most useful change the learner can make.
Speak directly to the learner as "you". Never say "the student" or "your student".
Only talk about the values you are given. Do not invent numbers.
Never give the final answer to an activity, only a hint.
Plain text only. No LaTeX, no Markdown, no dollar signs.`

// The base functions the browser can send: how to write them, and the maths.
const FUNCTIONS: Record<string, { label: string; fn: (x: number) => number }> = {
  square: { label: 'x²', fn: (x) => x * x },
  sine: { label: 'sin x', fn: Math.sin },
  abs: { label: '|x|', fn: Math.abs },
}

// One graph: the base function and the four slider values.
export interface Values {
  f: string
  a: number
  b: number
  c: number
  d: number
}

export interface HintInput extends Values {
  wrongAnswers: number
  target?: Values // only sent during the activity
}

// A small per-visitor limit so one visitor cannot use up the free Gemini quota. It lives in the memory of one
// server instance, so it is a soft limit and not a guarantee. Over the limit the visitor still gets the fixed hint.
const WINDOW_MS = 60_000
const MAX_PER_WINDOW = 15
const seen = new Map<string, number[]>()

export function allowRequest(who: string, now: number): boolean {
  const recent = (seen.get(who) ?? []).filter((t) => now - t < WINDOW_MS)
  if (recent.length >= MAX_PER_WINDOW) {
    seen.set(who, recent)
    return false
  }
  recent.push(now)
  seen.set(who, recent)
  if (seen.size > 5000) for (const [k, v] of seen) if (v.every((t) => now - t >= WINDOW_MS)) seen.delete(k)
  return true
}

function visitor(req: VercelRequest): string {
  const raw = req.headers?.['x-forwarded-for']
  const first = (Array.isArray(raw) ? raw[0] : raw)?.split(',')[0]?.trim()
  return first || 'unknown'
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Use POST' })
  }

  const input = validate(req.body)
  if (!input) {
    return res.status(400).json({ error: 'Invalid input' })
  }

  if (!allowRequest(visitor(req), Date.now())) {
    return res.status(200).json({ text: fallbackHint(input), source: 'fallback' })
  }

  try {
    const text = await askGemini(input)
    return res.status(200).json({ text, source: 'gemini' })
  } catch (err) {
    // Log the full error text, but not the error object itself:
    // the object can hold request details. Never log the key or headers.
    console.error('Gemini failed:', describeError(err))
    return res.status(200).json({ text: fallbackHint(input), source: 'fallback' })
  }
}

// Returns clean input, or null if anything is missing, wrong or too long.
export function validate(body: unknown): HintInput | null {
  if (typeof body !== 'object' || body === null) return null
  if (JSON.stringify(body).length > MAX_BODY_CHARS) return null

  const { wrongAnswers, target } = body as Record<string, unknown>
  const current = validValues(body)
  if (!current) return null
  if (typeof wrongAnswers !== 'number' || !Number.isInteger(wrongAnswers)) return null
  if (wrongAnswers < 0 || wrongAnswers > 20) return null

  // The target is optional. If it is there, it follows the same rules,
  // and it must use the same f, because the activity locks f.
  if (target === undefined) return { ...current, wrongAnswers }
  const goal = validValues(target)
  if (!goal || goal.f !== current.f) return null
  return { ...current, wrongAnswers, target: goal }
}

// Checks f and the four numbers of one graph. Returns null if anything is wrong.
function validValues(obj: unknown): Values | null {
  if (typeof obj !== 'object' || obj === null) return null
  const { f, a, b, c, d } = obj as Record<string, unknown>

  // Only the known function names are allowed. hasOwn, not `in`:
  // `in` would also accept built-in names such as "toString".
  if (typeof f !== 'string' || !Object.hasOwn(FUNCTIONS, f)) return null

  // Each number must be finite and inside its slider range.
  const inRange = (v: unknown, min: number, max: number): v is number =>
    typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
  // The same ranges as the sliders in src/sliders.ts (a test keeps them in step).
  if (!inRange(a, -10, 10) || !inRange(b, 0.25, 10)) return null
  if (!inRange(c, -10, 10) || !inRange(d, -10, 10)) return null

  return { f, a, b, c, d }
}

// Calls Gemini and returns its hint text. Throws on any problem.
async function askGemini(input: HintInput): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set')

  const ai = new GoogleGenAI({ apiKey })
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: buildPrompt(input),
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      abortSignal: AbortSignal.timeout(TIMEOUT_MS),
    },
  })

  // Backup for the "no LaTeX" rule: remove any $ signs, e.g. "$a = 2$".
  const text = response.text?.replace(/\$/g, '').trim()
  if (!text) throw new Error('Empty answer from Gemini')
  if (leaksAnswer(text, input)) throw new Error('Gemini gave away a target value')
  return text.slice(0, MAX_HINT_CHARS)
}

// Builds the prompt. Only checked numbers and fixed labels go in, never free text.
export function buildPrompt({ f, a, b, c, d, wrongAnswers, target }: HintInput): string {
  const stuck = wrongAnswers >= 2
  const graph = `f(x) = ${FUNCTIONS[f].label}. The graph is y = a·f(b(x − c)) + d. `
  const mine = `a = ${a}, b = ${b}, c = ${c}, d = ${d}`

  if (!target) {
    return (
      graph +
      `The values are ${mine}. ` +
      `The student has made ${wrongAnswers} wrong answers so far. ` +
      `Give one short hint that explains what these values do to the graph compared with f(x).` +
      (stuck ? ' The student is stuck, so be more direct.' : '')
    )
  }

  return (
    graph +
    `The student's values are ${mine}. ` +
    `The target values are a = ${target.a}, b = ${target.b}, c = ${target.c}, d = ${target.d}. ` +
    `The student is trying to make their graph match the target graph and has made ${wrongAnswers} wrong answers on it. ` +
    `Compare the two graphs. Choose ONE slider (a, b, c or d) that would help most. ` +
    `Say which way to move it (up or down) and what that does to the graph. ` +
    `Do not give the target values or the exact amount to move.` +
    (stuck ? ' The student is stuck, so be more direct, but still do not give the exact number.' : '')
  )
}

// True if the reply writes out a target value for a slider that is still wrong,
// for example "c = 2" or "set c to 2". Then we use the fallback instead.
export function leaksAnswer(text: string, { target, ...current }: HintInput): boolean {
  if (!target) return false
  return (['a', 'b', 'c', 'd'] as const).some((key) => {
    const v = target[key]
    if (v === current[key]) return false
    const sign = v < 0 ? '[-−]' : ''
    const num = String(Math.abs(v)).replace('.', '\\.')
    // (?!\.?\d) stops "2" matching inside "25" or "2.5", but allows "c = 2." at a sentence end.
    return new RegExp(`\\b${key}\\s*(?:=|to|of|at)\\s*${sign}${num}(?!\\.?\\d)`, 'i').test(text)
  })
}

// Turns any thrown value into one line: name, message, HTTP status and cause.
function describeError(err: unknown): string {
  if (!(err instanceof Error)) return String(err)
  let text = `${err.name}: ${err.message}`
  const status = (err as { status?: unknown }).status // set on Gemini API errors
  if (status !== undefined) text += ` (status ${status})`
  const cause = err.cause // network errors put the real reason here
  if (cause instanceof Error) text += ` | cause: ${cause.name}: ${cause.message}`
  else if (cause !== undefined) text += ` | cause: ${String(cause)}`
  return text
}

// Fixed hint from simple rules, used when Gemini is not available.
export function fallbackHint(input: HintInput): string {
  return input.target ? targetHint(input, input.target) : valuesHint(input)
}

// Free play: explains what each value does.
function valuesHint({ a, b, c, d }: Values): string {
  const parts: string[] = []

  if (a === 0) parts.push('a = 0 squashes the graph into a flat line.')
  else if (a < 0) parts.push(`a = ${a} is negative, so the graph is flipped upside down.`)
  if (Math.abs(a) > 1) parts.push(`|a| = ${Math.abs(a)} makes it ${Math.abs(a)} times taller.`)
  else if (a !== 0 && Math.abs(a) < 1) parts.push(`|a| = ${Math.abs(a)} makes it flatter.`)

  if (b > 1) parts.push(`b = ${b} squeezes it sideways, so it looks narrower.`)
  else if (b < 1) parts.push(`b = ${b} stretches it sideways, so it looks wider.`)

  if (c > 0) parts.push(`c = ${c} moves it ${c} to the right.`)
  else if (c < 0) parts.push(`c = ${c} moves it ${-c} to the left.`)

  if (d > 0) parts.push(`d = ${d} moves it ${d} up.`)
  else if (d < 0) parts.push(`d = ${d} moves it ${-d} down.`)

  if (parts.length === 0) {
    return 'With a = 1, b = 1, c = 0 and d = 0 the graph is just f(x). Move one slider and compare with the dashed line.'
  }
  return parts.join(' ')
}

// Activity: points the student to ONE slider and a direction, never the number.
// Order: left/right (c), up/down (d), flip (sign of a), height (size of a), width (b).
function targetHint(cur: HintInput, goal: Values): string {
  if (sameCurve(cur, goal)) return 'Your curve already matches the target. Press Check.'

  const sine = cur.f === 'sine'
  let hint: string
  let gap: number // how far the chosen slider is from the target

  if (cur.c !== goal.c) {
    gap = goal.c - cur.c
    hint = gap > 0
      ? 'Your curve is too far left. Move the c slider up to shift it right.'
      : 'Your curve is too far right. Move the c slider down to shift it left.'
  } else if (cur.d !== goal.d) {
    gap = goal.d - cur.d
    hint = gap > 0
      ? 'Your curve is too low. Move the d slider up to lift it.'
      : 'Your curve is too high. Move the d slider down to lower it.'
  } else if (Math.sign(cur.a) !== Math.sign(goal.a)) {
    gap = goal.a - cur.a
    if (goal.a === 0) hint = 'The target is a flat line. Move the a slider until your curve goes flat.'
    else if (cur.a === 0) hint = `Your curve is flat. Move the a slider ${goal.a > 0 ? 'up' : 'down'} to give it a shape.`
    else hint = 'Your curve is upside down compared with the target. Move the a slider to the other side of 0.'
  } else if (cur.a !== goal.a) {
    gap = Math.abs(goal.a) - Math.abs(cur.a)
    const word = gap > 0 ? (sine ? 'taller' : 'steeper') : sine ? 'shorter' : 'flatter'
    hint = `The target is ${word} than yours. Move the a slider ${gap > 0 ? 'further from' : 'closer to'} 0.`
  } else {
    gap = goal.b - cur.b
    const word = sine ? (gap > 0 ? 'repeats more often' : 'repeats less often') : gap > 0 ? 'is narrower' : 'is wider'
    hint = `The target ${word} than yours. Move the b slider ${gap > 0 ? 'up' : 'down'}.`
  }

  // A stuck student also gets a rough size of the change, still not the number.
  if (cur.wrongAnswers >= 2) hint += Math.abs(gap) <= 1 ? ' It only needs a small change.' : ' It needs a big change.'
  return hint
}

// Different values can draw the same curve (2·(0.5x)² is 0.5x²),
// so we compare heights across the screen, not the values themselves.
function sameCurve(p: Values, q: Values): boolean {
  const f = FUNCTIONS[p.f].fn
  for (let x = -10; x <= 10; x += 0.1) {
    const y1 = p.a * f(p.b * (x - p.c)) + p.d
    const y2 = q.a * f(q.b * (x - q.c)) + q.d
    if (Math.abs(y1 - y2) > 1e-6) return false
  }
  return true
}
