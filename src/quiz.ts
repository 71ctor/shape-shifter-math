// quiz.ts: guided activity. Five "match the graph" questions.
// The top half is pure logic (tested in tests/quiz.test.ts).
// The bottom half, createQuiz(), builds the panel on the page.
import { FUNCTIONS, transform, describeShape } from './maths.ts'
import type { Params } from './sliders.ts'

export interface Question {
  title: string
  f: string // which base function: 'square', 'sine' or 'abs'
  target: Params
}

// Every target uses values the sliders can reach (steps of 0.25).
export const QUESTIONS: Question[] = [
  { title: 'Shift it sideways', f: 'square', target: { a: 1, b: 1, c: 2, d: 0 } },
  { title: 'Shift it two ways', f: 'square', target: { a: 1, b: 1, c: -1, d: -3 } },
  { title: 'Flip it and lift it', f: 'abs', target: { a: -1, b: 1, c: 0, d: 2 } },
  { title: 'Make it wider', f: 'square', target: { a: 0.5, b: 1, c: 1, d: -2 } },
  { title: 'Stretch a wave', f: 'sine', target: { a: 2, b: 2, c: 0, d: 1 } },
]

export const MAX_POINTS = 3 // per question, so the best score is 15

// What we save in localStorage.
export interface Progress {
  current: number // index of the question the student is on
  results: (number | null)[] // points per question, null = not solved yet
  wrong: number[] // wrong answers per question
}

export function newProgress(): Progress {
  return { current: 0, results: QUESTIONS.map(() => null), wrong: QUESTIONS.map(() => 0) }
}

// Two graphs match if they are at the same height everywhere on screen.
// We compare curves, not slider values, because different values can draw
// the same curve. For example 0.5·x² is the same as 2·(0.5x)².
export function curvesMatch(fname: string, student: Params, target: Params): boolean {
  const f = FUNCTIONS[fname].fn
  const mine = transform(f, student)
  const goal = transform(f, target)
  for (let x = -10; x <= 10; x += 0.1) {
    if (Math.abs(mine(x) - goal(x)) > 1e-6) return false
  }
  return true
}

// 3 points on the first try, 2 after one wrong answer, then 1.
export function pointsFor(wrongAnswers: number): number {
  return Math.max(1, MAX_POINTS - wrongAnswers)
}

// Checks the current question. Returns a new Progress and never changes the old one.
export function checkAnswer(p: Progress, student: Params): { correct: boolean; progress: Progress } {
  const i = p.current
  const q = QUESTIONS[i]
  if (p.results[i] !== null) return { correct: true, progress: p } // already solved

  const results = [...p.results]
  const wrong = [...p.wrong]
  const correct = curvesMatch(q.f, student, q.target)
  if (correct) results[i] = pointsFor(wrong[i])
  else wrong[i] += 1
  return { correct, progress: { current: i, results, wrong } }
}

export function totalScore(p: Progress): number {
  return p.results.reduce<number>((sum, r) => sum + (r ?? 0), 0)
}

export function isFinished(p: Progress): boolean {
  return p.results.every((r) => r !== null)
}

const STORAGE_KEY = 'shape-shifter-quiz-v1'
type Store = Pick<Storage, 'getItem' | 'setItem'>

// Reads saved progress. Anything broken or old gives a fresh start.
export function loadProgress(store: Store): Progress {
  try {
    const p = JSON.parse(store.getItem(STORAGE_KEY) ?? 'null') as Progress | null
    const n = QUESTIONS.length
    const okIndex = Number.isInteger(p?.current) && p!.current >= 0 && p!.current < n
    const okResults =
      Array.isArray(p?.results) && p!.results.length === n &&
      p!.results.every((r) => r === null || (Number.isInteger(r) && r >= 1 && r <= MAX_POINTS))
    const okWrong =
      Array.isArray(p?.wrong) && p!.wrong.length === n &&
      p!.wrong.every((w) => Number.isInteger(w) && w >= 0)
    if (okIndex && okResults && okWrong) return p!
  } catch {
    // bad JSON: fall through to a fresh start
  }
  return newProgress()
}

export function saveProgress(store: Store, p: Progress): void {
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(p))
  } catch {
    // storage full or blocked (private mode): the quiz still works, it just is not saved
  }
}

// ---------------------------------------------------------------------------
// The panel on the page.

// What the quiz needs from main.ts.
export interface QuizHost {
  params(): Params // the student's current slider values
  show(question: Question | null): void // set up the graph for a question, or go back to free play
}

export function createQuiz(container: HTMLElement, host: QuizHost) {
  container.innerHTML = `
    <h2 id="quiz-title">Activity: match the graph</h2>
    <p id="quiz-status"></p>
    <p id="quiz-task" tabindex="-1"></p>
    <div class="quiz-buttons">
      <button id="quiz-start" type="button"></button>
      <button id="quiz-check" type="button">Check</button>
      <button id="quiz-next" type="button"></button>
      <button id="quiz-exit" type="button">Exit activity</button>
    </div>
    <p id="quiz-feedback" role="status"></p>
  `
  const $ = <T extends HTMLElement>(id: string) => container.querySelector<T>(`#${id}`)!
  const status = $('quiz-status')
  const task = $('quiz-task')
  const feedback = $('quiz-feedback')
  const startButton = $<HTMLButtonElement>('quiz-start')
  const checkButton = $<HTMLButtonElement>('quiz-check')
  const nextButton = $<HTMLButtonElement>('quiz-next')
  const exitButton = $<HTMLButtonElement>('quiz-exit')

  let progress = loadProgress(localStorage)
  let active = false

  const question = () => QUESTIONS[progress.current]
  const solved = () => progress.results[progress.current] !== null

  // Shows and hides buttons and text to match the current state.
  function update(): void {
    const score = `Score ${totalScore(progress)} of ${QUESTIONS.length * MAX_POINTS}.`
    if (active) {
      const q = question()
      status.textContent = `Question ${progress.current + 1} of ${QUESTIONS.length}: ${q.title}. ${score}`
      task.textContent =
        `f(x) = ${FUNCTIONS[q.f].label}. Move the sliders until your purple curve sits on the orange dashed curve. ` +
        `Target: ${describeShape(q.f, q.target)}`
    } else {
      status.textContent = isFinished(progress) ? `Activity complete. ${score}` : score
      task.textContent = ''
    }
    startButton.textContent = isFinished(progress)
      ? 'Start over'
      : progress.results.some((r) => r !== null) ? 'Continue activity' : 'Start activity'
    const last = progress.current === QUESTIONS.length - 1
    nextButton.textContent = last ? 'Finish' : 'Next question'

    startButton.hidden = active
    checkButton.hidden = !active || solved()
    nextButton.hidden = !active || !solved()
    exitButton.hidden = !active
  }

  function openQuestion(): void {
    active = true
    feedback.textContent = ''
    host.show(question())
    update()
    task.focus() // screen readers read the new task straight away
  }

  startButton.addEventListener('click', () => {
    if (isFinished(progress)) progress = newProgress()
    saveProgress(localStorage, progress)
    openQuestion()
  })

  checkButton.addEventListener('click', () => {
    const q = question()
    const result = checkAnswer(progress, host.params())
    progress = result.progress
    saveProgress(localStorage, progress)
    const wrong = progress.wrong[progress.current]
    if (result.correct) {
      const points = progress.results[progress.current]
      feedback.textContent = `Correct! You earned ${points} ${points === 1 ? 'point' : 'points'}.`
    } else {
      feedback.textContent =
        `Not yet. Yours: ${describeShape(q.f, host.params())}` +
        (wrong >= 2 ? ' Stuck? Press the Hint button.' : '')
    }
    update()
    if (result.correct) nextButton.focus() // Check is now hidden, so move focus on
  })

  nextButton.addEventListener('click', () => {
    if (progress.current < QUESTIONS.length - 1) {
      progress = { ...progress, current: progress.current + 1 }
      saveProgress(localStorage, progress)
      openQuestion()
    } else {
      exit()
      feedback.textContent = `Well done! You finished with ${totalScore(progress)} of ${QUESTIONS.length * MAX_POINTS} points.`
    }
  })

  function exit(): void {
    active = false
    feedback.textContent = ''
    host.show(null)
    update()
    startButton.focus()
  }
  exitButton.addEventListener('click', exit)

  update()

  return {
    // The target curve to draw, or null in free play.
    target: (): Question | null => (active ? question() : null),
    // Wrong answers on the current question, sent to /api/hint.
    wrongAnswers: (): number => (active ? progress.wrong[progress.current] : 0),
  }
}
