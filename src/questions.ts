// questions.ts: the question banks. Plain arrays, easy to read and extend.
// - MATCH_BANK: 20 "match the graph" targets for the activity in Simulation 1.
//   Each new activity picks 5 of them, sorted from easy to hard.
// - CHECK_BANK: 12 knowledge-check questions per simulation. 4 are picked each time.
// Every target value is on the sliders' 0.05 step and inside their ranges
// (tests/questions.test.ts checks this).
import type { Params } from './sliders.ts'

export interface MatchQuestion {
  title: string
  f: string // 'square', 'sine' or 'abs'
  target: Params
  difficulty: 1 | 2 | 3 // 1 easy (one slider), 2 medium (two or three), 3 hard
}

const t = (a: number, b: number, c: number, d: number): Params => ({ a, b, c, d })

export const MATCH_BANK: MatchQuestion[] = [
  // Easy: one slider changes.
  { title: 'Shift it sideways', f: 'square', target: t(1, 1, 2, 0), difficulty: 1 },
  { title: 'Drop it down', f: 'square', target: t(1, 1, 0, -3), difficulty: 1 },
  { title: 'Slide the corner left', f: 'abs', target: t(1, 1, -3, 0), difficulty: 1 },
  { title: 'Lift the wave', f: 'sine', target: t(1, 1, 0, 2), difficulty: 1 },
  { title: 'Raise the corner', f: 'abs', target: t(1, 1, 0, 1.5), difficulty: 1 },
  { title: 'Flip it', f: 'square', target: t(-1, 1, 0, 0), difficulty: 1 },
  { title: 'Slide the wave right', f: 'sine', target: t(1, 1, 1.5, 0), difficulty: 1 },
  // Medium: two or three sliders.
  { title: 'Shift it two ways', f: 'square', target: t(1, 1, -1, -3), difficulty: 2 },
  { title: 'Flip it and lift it', f: 'abs', target: t(-1, 1, 0, 2), difficulty: 2 },
  { title: 'Make it wider', f: 'square', target: t(0.5, 1, 1, -2), difficulty: 2 },
  { title: 'Tall wave, raised', f: 'sine', target: t(2, 1, 0, 1), difficulty: 2 },
  { title: 'Steeper corner, moved right', f: 'abs', target: t(2, 1, 1, 0), difficulty: 2 },
  { title: 'Squeeze the wave', f: 'sine', target: t(1, 2, 0, 0), difficulty: 2 },
  { title: 'Flip, widen and lift', f: 'square', target: t(-0.5, 1, 0, 3), difficulty: 2 },
  // Hard: three or four sliders, or in-between values.
  { title: 'Stretch a wave', f: 'sine', target: t(2, 2, 0, 1), difficulty: 3 },
  { title: 'Steep and far left', f: 'square', target: t(1.5, 1, -2.5, -1), difficulty: 3 },
  { title: 'Gentle upside-down corner', f: 'abs', target: t(-0.75, 1, 2.5, 3), difficulty: 3 },
  { title: 'Slow, flipped wave', f: 'sine', target: t(-1.5, 0.5, 1, -1), difficulty: 3 },
  { title: 'Wide and low', f: 'square', target: t(0.25, 1, -1.5, -4), difficulty: 3 },
  { title: 'Fine tuning', f: 'square', target: t(0.95, 1, 1.35, -0.5), difficulty: 3 },
]

// ---------------------------------------------------------------------------
// Knowledge check

export type SimId = 'transform' | 'slope'

// What "Show me" puts on the screen: Simulation 1 uses params, Simulation 2 uses x.
export interface Demo {
  f: string
  params?: Params
  x?: number
}

export interface CheckQuestion {
  prompt: string
  options: string[]
  answer: number // index of the right option
  why: string
  demo: Demo
}

export const CHECK_BANK: Record<SimId, CheckQuestion[]> = {
  transform: [
    {
      prompt: 'Predict: on y = (x − c)², you change c from 0 to 3. Where does the graph go?',
      options: ['3 to the left', '3 to the right', '3 up', 'It gets narrower'],
      answer: 1,
      why: 'x − c is 0 when x = c, so the lowest point moves to x = 3. Minus c inside the brackets moves the graph right.',
      demo: { f: 'square', params: t(1, 1, 3, 0) },
    },
    {
      prompt: 'Predict: on y = a·x², you change a from 1 to −1. What happens?',
      options: ['It moves down by 1', 'It gets wider', 'It flips upside down', 'Nothing changes'],
      answer: 2,
      why: 'Every y value is multiplied by −1, so points above the x axis go below it. The graph flips.',
      demo: { f: 'square', params: t(-1, 1, 0, 0) },
    },
    {
      prompt: 'Predict: on y = sin(bx), you change b from 1 to 2. What happens to the wave?',
      options: ['It repeats twice as often', 'It gets twice as tall', 'It moves 2 to the right', 'It moves 2 up'],
      answer: 0,
      why: 'sin(2x) finishes a full wave when 2x reaches 2π, which is at x = π. The wave length halves from about 6.28 to 3.14.',
      demo: { f: 'sine', params: t(1, 2, 0, 0) },
    },
    {
      prompt: 'Predict: on y = |x| + d, you change d from 0 to −2. Where is the corner now?',
      options: ['(−2, 0)', '(2, 0)', '(0, 2)', '(0, −2)'],
      answer: 3,
      why: 'd is added to every y value, so the whole graph moves down 2. The corner goes from (0, 0) to (0, −2).',
      demo: { f: 'abs', params: t(1, 1, 0, -2) },
    },
    {
      prompt: 'Predict: on y = x² + d, you change d from 0 to 4. What happens?',
      options: ['It moves up 4', 'It moves right 4', 'It gets 4 times taller', 'It moves down 4'],
      answer: 0,
      why: 'd is added to every y value, so every point of the graph moves up by 4.',
      demo: { f: 'square', params: t(1, 1, 0, 4) },
    },
    {
      prompt: 'Predict: on y = a·sin x, you change a from 1 to 3. What happens to the wave?',
      options: ['It repeats 3 times as often', 'It moves up 3', 'It gets 3 times as tall', 'It moves right 3'],
      answer: 2,
      why: 'Every y value is multiplied by 3, so the peaks go from 1 to 3 and the troughs from −1 to −3.',
      demo: { f: 'sine', params: t(3, 1, 0, 0) },
    },
    {
      prompt: 'Predict: on y = |x + 2|, where is the corner?',
      options: ['(2, 0)', '(−2, 0)', '(0, 2)', '(0, −2)'],
      answer: 1,
      why: '|x + 2| is 0 when x = −2, so the corner is at x = −2. Plus inside the bars moves the graph left.',
      demo: { f: 'abs', params: t(1, 1, -2, 0) },
    },
    {
      prompt: 'Predict: compared with y = x², the graph of y = (0.5x)² is…',
      options: ['Narrower', 'Wider', 'Higher', 'Flipped'],
      answer: 1,
      why: 'With b = 0.5 you need x to be twice as big to get the same y, so the graph stretches sideways and looks wider.',
      demo: { f: 'square', params: t(1, 0.5, 0, 0) },
    },
    {
      prompt: 'Predict: on y = a·|x|, you change a from 1 to 0. What do you see?',
      options: ['A flat line on the x axis', 'A V shape twice as tall', 'An upside-down V', 'Nothing changes'],
      answer: 0,
      why: 'Every y value is multiplied by 0, so every point lands on y = 0.',
      demo: { f: 'abs', params: t(0, 1, 0, 0) },
    },
    {
      prompt: 'Predict: on y = sin(x − c), you change c from 0 to 1. Where does the wave go?',
      options: ['1 to the left', '1 up', '1 to the right', 'It gets taller'],
      answer: 2,
      why: 'x − c moves the whole wave right by c, just like it moves x² right.',
      demo: { f: 'sine', params: t(1, 1, 1, 0) },
    },
    {
      prompt: 'Predict: where is the highest point of y = −(x − 1)² + 2?',
      options: ['(−1, 2)', '(1, −2)', '(2, 1)', '(1, 2)'],
      answer: 3,
      why: 'c = 1 moves it right 1, d = 2 moves it up 2, and a = −1 flips it, so the bottom becomes the top.',
      demo: { f: 'square', params: t(-1, 1, 1, 2) },
    },
    {
      prompt: 'Predict: which change makes y = x² narrower?',
      options: ['b from 1 to 2', 'c from 0 to 2', 'd from 0 to 2', 'a from 1 to −1'],
      answer: 0,
      why: '(2x)² = 4x², so y grows 4 times faster and the graph looks narrower. c and d only move it, and a = −1 flips it.',
      demo: { f: 'square', params: t(1, 2, 0, 0) },
    },
  ],
  slope: [
    {
      prompt: 'Predict: on y = x², what is the slope at x = 0?',
      options: ['0', '1', '2', '−1'],
      answer: 0,
      why: 'The slope of x² is 2x, and 2 × 0 = 0. The bottom of the curve is flat for a moment.',
      demo: { f: 'square', x: 0 },
    },
    {
      prompt: 'Predict: on y = x², what happens to the slope as x goes from 1 to 3?',
      options: ['It stays the same', 'It gets bigger, from 2 to 6', 'It gets smaller', 'It becomes negative'],
      answer: 1,
      why: 'The slope is 2x, so it grows as x grows. The curve gets steeper the further you go from 0.',
      demo: { f: 'square', x: 3 },
    },
    {
      prompt: 'Predict: on y = sin x, where is the slope 0?',
      options: ['Where the wave crosses its middle line', 'Everywhere', 'At the top and bottom of the wave', 'Nowhere'],
      answer: 2,
      why: 'At a peak the wave stops going up and starts going down, so for a moment it is flat. The slope cos x is 0 there.',
      demo: { f: 'sine', x: 1.5708 }, // π/2 to 4 decimals: the top of the wave
    },
    {
      prompt: 'Predict: on y = |x|, what is the slope at x = 2?',
      options: ['2', '4', '0', '1'],
      answer: 3,
      why: 'Right of 0, |x| is the straight line y = x. It goes up 1 for every 1 across, and a straight line has the same slope everywhere.',
      demo: { f: 'abs', x: 2 },
    },
    {
      prompt: 'Predict: on y = x², what is the slope at x = −2?',
      options: ['4', '−4', '−2', '0'],
      answer: 1,
      why: 'The slope is 2x = 2 × (−2) = −4. Left of 0 the curve goes down, so the slope is negative.',
      demo: { f: 'square', x: -2 },
    },
    {
      prompt: 'Predict: on y = sin x, what is the slope at x = 0?',
      options: ['0', '−1', '1', 'π'],
      answer: 2,
      why: 'The slope of sin x is cos x, and cos 0 = 1. The wave rises most steeply where it crosses its middle line.',
      demo: { f: 'sine', x: 0 },
    },
    {
      prompt: 'Predict: on y = |x|, what is the slope at x = −3?',
      options: ['−1', '−3', '3', '0'],
      answer: 0,
      why: 'Left of 0, |x| is the line y = −x, which goes down 1 for every 1 across.',
      demo: { f: 'abs', x: -3 },
    },
    {
      prompt: 'Predict: on y = |x|, what is the slope at x = 0?',
      options: ['0', '1', '−1', 'There is no single slope'],
      answer: 3,
      why: 'The graph has a sharp corner at 0. From the left the slope is −1 and from the right it is 1, so there is no single slope.',
      demo: { f: 'abs', x: 0 },
    },
    {
      prompt: 'Predict: on y = x², at which x is the slope 2?',
      options: ['x = 2', 'x = 1', 'x = 4', 'x = 0'],
      answer: 1,
      why: 'The slope is 2x, and 2x = 2 when x = 1.',
      demo: { f: 'square', x: 1 },
    },
    {
      prompt: 'Predict: on y = sin x, what is the slope at x = 3.14 (about π)?',
      options: ['1', '0', '−1', '3.14'],
      answer: 2,
      why: 'cos π = −1. The wave crosses its middle line going down there, as steeply as it can.',
      demo: { f: 'sine', x: 3.1416 }, // π to 4 decimals
    },
    {
      prompt: 'Predict: what is the slope of the tangent line to y = x² at x = 1.5?',
      options: ['1.5', '2.25', '3', '0'],
      answer: 2,
      why: 'The tangent line has the same slope as the curve at that point: 2 × 1.5 = 3.',
      demo: { f: 'square', x: 1.5 },
    },
    {
      prompt: 'Predict: on y = x², the slopes at x = 3 and x = −3 are…',
      options: ['Both 6', '6 and −6', 'Both 0', '9 and −9'],
      answer: 1,
      why: '2 × 3 = 6 and 2 × (−3) = −6. The curve is a mirror image, so the slopes have the same size but opposite signs.',
      demo: { f: 'square', x: -3 },
    },
  ],
}

// ---------------------------------------------------------------------------
// Random picks

// Picks `count` different indices from 0..size−1 (a partial Fisher–Yates shuffle).
// `random` is Math.random on the page; tests pass a fixed sequence.
export function pickSet(size: number, count: number, random: () => number = Math.random): number[] {
  const pool = Array.from({ length: size }, (_, i) => i)
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(random() * (size - i))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, count)
}

// 5 match targets for a new activity, sorted from easy to hard.
export function pickMatchSet(random: () => number = Math.random): number[] {
  return pickSet(MATCH_BANK.length, 5, random).sort(
    (i, j) => MATCH_BANK[i].difficulty - MATCH_BANK[j].difficulty || i - j,
  )
}

// True if `ids` is a valid saved pick: the right length, whole numbers inside
// the bank, and no repeats.
export function validPick(ids: unknown, bankSize: number, count: number): ids is number[] {
  return (
    Array.isArray(ids) &&
    ids.length === count &&
    new Set(ids).size === count &&
    ids.every((i) => Number.isInteger(i) && i >= 0 && i < bankSize)
  )
}
