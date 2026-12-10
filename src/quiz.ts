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

// --- Navigation. Each function returns a new Progress and never changes the old one.

// Moves to question i. An index outside 0..4 (or not a whole number) changes nothing.
export function goTo(p: Progress, i: number): Progress {
  if (!Number.isInteger(i) || i < 0 || i >= QUESTIONS.length) return p
  return { ...p, current: i }
}

export const canGoPrev = (p: Progress): boolean => p.current > 0
export const canGoNext = (p: Progress): boolean => p.current < QUESTIONS.length - 1
export const goPrev = (p: Progress): Progress => goTo(p, p.current - 1) // stops at question 1
export const goNext = (p: Progress): Progress => goTo(p, p.current + 1) // stops at question 5

export function solvedCount(p: Progress): number {
  return p.results.filter((r) => r !== null).length
}

// The first question that is not solved yet, or -1 if all are done.
export function firstUnsolved(p: Progress): number {
  return p.results.findIndex((r) => r === null)
}

// What a screen reader says for the numbered button of question i.
export function stepLabel(p: Progress, i: number): string {
  return `Question ${i + 1}, ${QUESTIONS[i].title}, ${p.results[i] !== null ? 'done' : 'not done'}`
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
  onCheck?(correct: boolean, wrongAnswers: number): void // after each Check, e.g. for the automatic hint
}

export function createQuiz(container: HTMLElement, host: QuizHost) {
  const total = QUESTIONS.length
  const maxScore = total * MAX_POINTS

  // A game card: header with score, progress bar, numbered question buttons,
  // the task, the action buttons and a feedback line.
  container.innerHTML = `
    <div class="quiz-card" id="quiz-card">
      <div class="quiz-head">
        <h2 id="quiz-title">Activity: match the graph</h2>
        <span id="quiz-score" class="quiz-score"></span>
      </div>
      <div id="quiz-bar" class="quiz-bar" role="progressbar" aria-label="Questions done"
           aria-valuemin="0" aria-valuemax="${total}">
        <div class="quiz-bar-fill"></div>
      </div>
      <div class="quiz-steps" role="group" aria-label="Jump to a question">
        ${QUESTIONS.map((_, i) => `<button type="button" class="quiz-step" data-index="${i}"></button>`).join('')}
      </div>
      <p id="quiz-status" class="quiz-status"></p>
      <p id="quiz-task" class="quiz-task" tabindex="-1"></p>
      <div class="quiz-buttons">
        <button id="quiz-start" type="button" class="primary"></button>
        <button id="quiz-prev" type="button"><span aria-hidden="true">←</span> Previous</button>
        <button id="quiz-check" type="button" class="primary">Check</button>
        <button id="quiz-next" type="button">Next <span aria-hidden="true">→</span></button>
        <button id="quiz-exit" type="button"></button>
      </div>
      <p id="quiz-feedback" class="quiz-feedback" role="status"></p>
      <p id="quiz-announce" class="sr-only" aria-live="polite"></p>
    </div>
  `
  const $ = <T extends HTMLElement>(id: string) => container.querySelector<T>(`#${id}`)!
  const card = $('quiz-card')
  const score = $('quiz-score')
  const bar = $('quiz-bar')
  const barFill = container.querySelector<HTMLElement>('.quiz-bar-fill')!
  const steps = [...container.querySelectorAll<HTMLButtonElement>('.quiz-step')]
  const status = $('quiz-status')
  const task = $('quiz-task')
  const feedback = $('quiz-feedback')
  const announce = $('quiz-announce') // read out by screen readers, not shown
  const startButton = $<HTMLButtonElement>('quiz-start')
  const prevButton = $<HTMLButtonElement>('quiz-prev')
  const checkButton = $<HTMLButtonElement>('quiz-check')
  const nextButton = $<HTMLButtonElement>('quiz-next')
  const exitButton = $<HTMLButtonElement>('quiz-exit')

  let progress = loadProgress(localStorage)
  let active = false

  const question = () => QUESTIONS[progress.current]
  const solved = () => progress.results[progress.current] !== null

  // Saves the new progress and redraws the card.
  function setProgress(p: Progress): void {
    progress = p
    saveProgress(localStorage, progress)
    update()
  }

  // Shows and hides buttons and text to match the current state.
  function update(): void {
    score.textContent = `Score ${totalScore(progress)} / ${maxScore}`

    // Progress bar: how many questions are done.
    const done = solvedCount(progress)
    barFill.style.width = `${(done / total) * 100}%`
    bar.setAttribute('aria-valuenow', String(done))
    bar.setAttribute('aria-valuetext', `${done} of ${total} questions done`)

    // Numbered buttons: a tick and green when done, a ring on the current one.
    steps.forEach((step, i) => {
      const isDone = progress.results[i] !== null
      step.innerHTML = `${i + 1}${isDone ? '<span aria-hidden="true"> ✓</span>' : ''}`
      step.classList.toggle('done', isDone)
      step.setAttribute('aria-label', stepLabel(progress, i))
      if (active && i === progress.current) step.setAttribute('aria-current', 'step')
      else step.removeAttribute('aria-current')
    })

    if (active) {
      const q = question()
      status.textContent = `Question ${progress.current + 1} of ${total}: ${q.title}`
      task.textContent =
        `f(x) = ${FUNCTIONS[q.f].label}. Move the sliders until your purple curve sits on the orange dashed curve. ` +
        `Target: ${describeShape(q.f, q.target)}`
    } else {
      status.textContent = isFinished(progress) ? 'Activity complete.' : 'Match five target curves. Pick a number or press Start.'
      task.textContent = ''
    }

    startButton.textContent = isFinished(progress)
      ? 'Start over'
      : done > 0 ? 'Continue activity' : 'Start activity'
    exitButton.textContent = isFinished(progress) ? 'Finish activity' : 'Exit activity'

    // aria-disabled, not disabled: a disabled button drops keyboard focus.
    prevButton.setAttribute('aria-disabled', String(!canGoPrev(progress)))
    nextButton.setAttribute('aria-disabled', String(!canGoNext(progress)))

    startButton.hidden = active
    prevButton.hidden = !active
    nextButton.hidden = !active
    checkButton.hidden = !active || solved()
    exitButton.hidden = !active
  }

  // Opens the current question. Screen readers hear it through a hidden live
  // region, so focus can stay on the button the student pressed.
  function openQuestion(): void {
    active = true
    host.show(question())
    update()
    const q = question()
    feedback.textContent = ''
    announce.textContent =
      `Question ${progress.current + 1} of ${total}: ${q.title}. ` +
      (solved() ? `Done, ${progress.results[progress.current]} points. ` : '') +
      `Target: ${describeShape(q.f, q.target)}`
  }

  // A short green or red glow around the card. The words in the feedback line
  // say the same thing, so colour is never the only signal.
  function flash(kind: 'right' | 'wrong'): void {
    card.classList.remove('flash-right', 'flash-wrong')
    void card.offsetWidth // restart the animation if it is already running
    card.classList.add(`flash-${kind}`)
  }
  card.addEventListener('animationend', () => card.classList.remove('flash-right', 'flash-wrong'))

  startButton.addEventListener('click', () => {
    if (isFinished(progress)) progress = newProgress()
    setProgress(progress)
    openQuestion()
    task.focus() // the Start button is now hidden, so move focus to the task
  })

  steps.forEach((step, i) =>
    step.addEventListener('click', () => {
      setProgress(goTo(progress, i))
      openQuestion()
    }),
  )

  prevButton.addEventListener('click', () => {
    if (!canGoPrev(progress)) return
    setProgress(goPrev(progress))
    openQuestion()
  })

  nextButton.addEventListener('click', () => {
    if (!canGoNext(progress)) return
    setProgress(goNext(progress))
    openQuestion()
  })

  checkButton.addEventListener('click', () => {
    const q = question()
    const result = checkAnswer(progress, host.params())
    setProgress(result.progress)
    flash(result.correct ? 'right' : 'wrong')
    host.onCheck?.(result.correct, progress.wrong[progress.current])

    if (!result.correct) {
      const wrong = progress.wrong[progress.current]
      feedback.textContent =
        `Not yet. Yours: ${describeShape(q.f, host.params())}` + (wrong >= 2 ? ' Stuck? Press the Hint button.' : '')
      return
    }

    // Correct. The Check button is now hidden, so move focus somewhere useful.
    const points = progress.results[progress.current]
    let text = `Correct! You earned ${points} ${points === 1 ? 'point' : 'points'}.`
    if (isFinished(progress)) {
      text += ` All ${total} done. Score ${totalScore(progress)} of ${maxScore}.`
      exitButton.focus()
    } else if (canGoNext(progress)) {
      nextButton.focus()
    } else {
      const open = firstUnsolved(progress)
      text += ` Question ${open + 1} is not done yet.`
      steps[open].focus()
    }
    feedback.textContent = text
  })

  exitButton.addEventListener('click', () => {
    const finished = isFinished(progress)
    active = false
    host.show(null)
    update()
    feedback.textContent = finished ? `Well done! You finished with ${totalScore(progress)} of ${maxScore} points.` : ''
    startButton.focus()
  })

  update()

  return {
    // The target curve to draw, or null in free play.
    target: (): Question | null => (active ? question() : null),
    // Wrong answers on the current question, sent to /api/hint.
    wrongAnswers: (): number => (active ? progress.wrong[progress.current] : 0),
  }
}
