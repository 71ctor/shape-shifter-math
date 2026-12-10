// api/hint.ts: Vercel function. Asks Gemini for one short hint about the graph.
// The API key stays on the server. If Gemini fails, we answer with a fixed
// hint built from the values, so the browser always gets something useful.
import type { VercelRequest, VercelResponse } from '@vercel/node'
import { GoogleGenAI } from '@google/genai'

// Paste the exact Flash model id from the AI Studio model picker here.
const MODEL = 'gemini-3.5-flash-lite';

const TIMEOUT_MS = 10000 // give up on Gemini after 10 seconds
const MAX_BODY_CHARS = 300 // the request is only a few numbers, so it is small
const MAX_HINT_CHARS = 300 // cut very long answers

const SYSTEM_INSTRUCTION = `You are a friendly maths tutor for high school students.
Use simple English. Maximum 2 short sentences.
Only talk about the values you are given. Do not invent numbers.
Never give the final answer to an activity, only a hint.
Plain text only. No LaTeX, no Markdown, no dollar signs.`

// The base functions the browser can send, and how to write them.
const FUNCTION_LABELS: Record<string, string> = {
  square: 'x²',
  sine: 'sin x',
  abs: '|x|',
}

export interface HintInput {
  f: string
  a: number
  b: number
  c: number
  d: number
  wrongAnswers: number
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Use POST' })
  }

  const input = validate(req.body)
  if (!input) {
    return res.status(400).json({ error: 'Invalid input' })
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

  const { f, a, b, c, d, wrongAnswers } = body as Record<string, unknown>

  // Only the known function names are allowed. hasOwn, not `in`:
  // `in` would also accept built-in names such as "toString".
  if (typeof f !== 'string' || !Object.hasOwn(FUNCTION_LABELS, f)) return null

  // Each number must be finite and inside its slider range.
  const inRange = (v: unknown, min: number, max: number): v is number =>
    typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
  if (!inRange(a, -3, 3) || !inRange(b, 0.25, 3)) return null
  if (!inRange(c, -5, 5) || !inRange(d, -5, 5)) return null
  if (!inRange(wrongAnswers, 0, 20) || !Number.isInteger(wrongAnswers)) return null

  return { f, a, b, c, d, wrongAnswers }
}

// Calls Gemini and returns its hint text. Throws on any problem.
async function askGemini(input: HintInput): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set')

  const { f, a, b, c, d, wrongAnswers } = input
  const prompt =
    `f(x) = ${FUNCTION_LABELS[f]}. The graph is y = a·f(b(x − c)) + d ` +
    `with a = ${a}, b = ${b}, c = ${c}, d = ${d}. ` +
    `The student has made ${wrongAnswers} wrong answers so far. ` +
    `Give one short hint that explains what these values do to the graph compared with f(x).` +
    (wrongAnswers >= 2 ? ' The student is stuck, so be more direct.' : '')

  const ai = new GoogleGenAI({ apiKey })
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      abortSignal: AbortSignal.timeout(TIMEOUT_MS),
    },
  })

  // Backup for the "no LaTeX" rule: remove any $ signs, e.g. "$a = 2$".
  const text = response.text?.replace(/\$/g, '').trim()
  if (!text) throw new Error('Empty answer from Gemini')
  return text.slice(0, MAX_HINT_CHARS)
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
export function fallbackHint({ a, b, c, d }: HintInput): string {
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
