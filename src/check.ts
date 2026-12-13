// check.ts: knowledge check with "predict first" (the brief's challenge mode).
// Each time, 4 questions are picked at random from the bank of 12 in questions.ts.
// The student picks a prediction and checks it:
// - Right: the answer and a short "why" are shown.
// - Wrong: "Not quite. Try again." and a nudge that hints at the idea. The wrong
//   option is marked and the student picks again. The answer is NOT shown yet.
// - The answer is shown after 2 wrong tries, or when they press "Show answer".
// Only a right answer on the first try scores a point.
// "Show me" then sets the simulation to that case.
// The top half is pure logic, tested in tests/check.test.ts.
import { CHECK_BANK, pickSet, validPick, type CheckQuestion, type Demo, type SimId } from './questions.ts'
import { storage } from './storage.ts'

export type { CheckQuestion, Demo, SimId }

export const CHECK_SET_SIZE = 4 // questions shown per simulation
export const SIMS: SimId[] = ['transform', 'slope']
export const MAX_WRONG = 2 // after this many wrong tries the answer is shown

// One question's state: every option tried, in order, and whether the student
// pressed "Show answer".
export interface Tries {
  attempts: number[]
  shown: boolean
}

export const noTries = (): Tries => ({ attempts: [], shown: false })

const wrongCount = (q: CheckQuestion, t: Tries) => t.attempts.filter((a) => a !== q.answer).length

// The answer (and the "why") is visible once the student got it right, had 2
// wrong tries, or pressed "Show answer".
export function isRevealed(q: CheckQuestion, t: Tries): boolean {
  return t.attempts.includes(q.answer) || wrongCount(q, t) >= MAX_WRONG || t.shown
}

// 1 point only for a right answer on the first try.
export function earnsPoint(q: CheckQuestion, t: Tries): boolean {
  return t.attempts[0] === q.answer
}

// Adds one prediction. Ignored if nothing valid was picked, if the answer is
// already showing, or if that option was already tried. Never changes the old state.
export function tryPrediction(q: CheckQuestion, t: Tries, choice: number | null): Tries {
  const valid = choice !== null && Number.isInteger(choice) && choice >= 0 && choice < q.options.length
  if (!valid || isRevealed(q, t) || t.attempts.includes(choice)) return t
  return { ...t, attempts: [...t.attempts, choice] }
}

// "Show answer": reveals without a point.
export function showAnswer(t: Tries): Tries {
  return { ...t, shown: true }
}

// The feedback line for the current state ('' before the first try).
// While the answer is hidden it never names the right option.
export function feedbackText(q: CheckQuestion, t: Tries): string {
  if (t.attempts.length === 0 && !t.shown) return ''
  if (!isRevealed(q, t)) return `Not quite. Try again. ${q.nudge}`
  const right = q.options[q.answer]
  if (earnsPoint(q, t)) return `Your prediction was right! Why: ${q.why}`
  if (t.attempts.includes(q.answer)) return `Right, on try ${t.attempts.indexOf(q.answer) + 1}. Why: ${q.why}`
  return `The answer is "${right}". Why: ${q.why}`
}

// One simulation's check: which 4 questions of the bank, and the tries for each.
export interface CheckSet {
  ids: number[]
  tries: Tries[]
}

export function newCheckSet(sim: SimId, random: () => number = Math.random): CheckSet {
  const ids = pickSet(CHECK_BANK[sim].length, CHECK_SET_SIZE, random)
  return { ids, tries: ids.map(noTries) }
}

export function questionsFor(sim: SimId, set: CheckSet): CheckQuestion[] {
  return set.ids.map((i) => CHECK_BANK[sim][i])
}

export function checkScore(sim: SimId, set: CheckSet): number {
  return questionsFor(sim, set).filter((q, i) => earnsPoint(q, set.tries[i])).length
}

export function answeredCount(sim: SimId, set: CheckSet): number {
  return questionsFor(sim, set).filter((q, i) => isRevealed(q, set.tries[i])).length
}

// v3: each question now saves all its tries, not just one pick.
const STORAGE_KEY = 'shape-shifter-check-v3'
type Store = Pick<Storage, 'getItem' | 'setItem'>

// Everything saved, as a plain object. Broken data counts as nothing saved.
function readAll(store: Store): Record<string, unknown> {
  try {
    const all = JSON.parse(store.getItem(STORAGE_KEY) ?? '{}')
    return typeof all === 'object' && all !== null ? all : {}
  } catch {
    return {}
  }
}

// The saved set for one simulation, or null if it is missing or broken.
function savedSet(store: Store, sim: SimId): CheckSet | null {
  const set = readAll(store)[sim] as Partial<CheckSet> | undefined
  const bank = CHECK_BANK[sim]
  if (!set || !validPick(set.ids, bank.length, CHECK_SET_SIZE)) return null
  const ids = set.ids
  const tries = set.tries
  const ok =
    Array.isArray(tries) &&
    tries.length === CHECK_SET_SIZE &&
    tries.every((t, i) => {
      const n = bank[ids[i]].options.length
      return (
        typeof t === 'object' && t !== null &&
        typeof t.shown === 'boolean' &&
        Array.isArray(t.attempts) &&
        t.attempts.length <= n &&
        new Set(t.attempts).size === t.attempts.length &&
        t.attempts.every((a) => Number.isInteger(a) && a >= 0 && a < n)
      )
    })
  return ok ? { ids, tries } : null
}

// The saved set, so a reload keeps the same questions and tries. Otherwise a new random set.
export function loadCheckSet(store: Store, sim: SimId, random: () => number = Math.random): CheckSet {
  return savedSet(store, sim) ?? newCheckSet(sim, random)
}

// Saves one simulation's set without touching the other simulation's.
export function saveCheckSet(store: Store, sim: SimId, set: CheckSet): void {
  try {
    store.setItem(STORAGE_KEY, JSON.stringify({ ...readAll(store), [sim]: set }))
  } catch {
    // storage blocked: the check still works, it just is not saved
  }
}

// The saved score for one simulation, for the library cards.
export function savedScore(store: Store, sim: SimId): { score: number; answered: number } {
  const set = savedSet(store, sim)
  if (!set) return { score: 0, answered: 0 }
  return { score: checkScore(sim, set), answered: answeredCount(sim, set) }
}

// ---------------------------------------------------------------------------
// The panel on the page.

// `onDemo` sets the simulation to the question's case. It returns false when it
// cannot (for example while the match activity is running).
export function createKnowledgeCheck(container: HTMLElement, sim: SimId, onDemo: (demo: Demo) => boolean): void {
  const id = (i: number) => `kc-${sim}-${i}`
  let set = loadCheckSet(storage, sim)
  saveCheckSet(storage, sim, set) // keep the picked set, so a reload shows the same questions

  // Builds the panel for the current set. Runs again when a new set is picked.
  function draw(): void {
    const questions = questionsFor(sim, set)
    container.innerHTML = `
      <div class="kc-head">
        <h2 id="kc-${sim}-title">Knowledge check</h2>
        <p class="kc-score" id="kc-${sim}-score"></p>
      </div>
      <p class="kc-intro">Predict first: pick what you think will happen, then check it. A point counts only on the first try. Then press Show me to see it in the simulation.</p>
      <ol class="kc-list">
        ${questions
          .map(
            (q, i) => `
          <li>
            <fieldset class="kc-q" id="${id(i)}">
              <legend>${q.prompt}</legend>
              <div class="kc-options">
                ${q.options
                  .map(
                    (o, j) => `<label class="kc-option"><input type="radio" name="${id(i)}" value="${j}"> <span><span class="kc-label">${o}</span><span class="kc-tag"></span></span></label>`,
                  )
                  .join('')}
              </div>
              <div class="kc-actions">
                <button type="button" class="primary kc-reveal">Check my prediction</button>
                <button type="button" class="kc-show" hidden>Show answer</button>
                <button type="button" class="kc-demo" hidden>Show me in the simulation</button>
              </div>
              <p class="kc-feedback" role="status"></p>
            </fieldset>
          </li>`,
          )
          .join('')}
      </ol>
      <button type="button" class="kc-again">Try new questions</button>
    `
    const score = container.querySelector<HTMLElement>(`#kc-${sim}-score`)!

    function updateScore(): void {
      score.textContent = `Score ${checkScore(sim, set)} of ${CHECK_SET_SIZE} (${answeredCount(sim, set)} answered)`
    }

    function setTries(i: number, t: Tries): void {
      set = { ...set, tries: set.tries.map((old, j) => (j === i ? t : old)) }
      saveCheckSet(storage, sim, set)
    }

    // Shows one question in its current state.
    function showQuestion(i: number): void {
      const q = questions[i]
      const t = set.tries[i]
      const box = container.querySelector<HTMLFieldSetElement>(`#${id(i)}`)!
      const revealed = isRevealed(q, t)
      const radios = [...box.querySelectorAll<HTMLInputElement>('input[type="radio"]')]

      radios.forEach((radio, j) => {
        const tried = t.attempts.includes(j)
        const wrongTry = tried && j !== q.answer
        // Before the reveal: tried options are locked and marked, the rest stay open.
        // After the reveal: everything is locked, and the right answer is marked.
        radio.disabled = revealed || wrongTry
        radio.checked = revealed ? t.attempts.at(-1) === j : false
        const tag = radio.parentElement!.querySelector<HTMLElement>('.kc-tag')!
        // Words, not only colour.
        tag.textContent = revealed && j === q.answer ? ' (right answer)' : wrongTry ? ' (not this one)' : ''
        radio.parentElement!.classList.toggle('kc-right', revealed && j === q.answer)
        radio.parentElement!.classList.toggle('kc-tried', wrongTry)
      })
      box.querySelector<HTMLElement>('.kc-feedback')!.textContent = feedbackText(q, t)
      // Green once they found it (on any try); red while wrong or when the answer was given.
      const found = t.attempts.includes(q.answer)
      box.classList.toggle('kc-correct', found)
      box.classList.toggle('kc-wrong', !found && (t.attempts.length > 0 || t.shown))
      box.querySelector<HTMLButtonElement>('.kc-reveal')!.hidden = revealed
      box.querySelector<HTMLButtonElement>('.kc-show')!.hidden = revealed || t.attempts.length === 0
      box.querySelector<HTMLButtonElement>('.kc-demo')!.hidden = !revealed
    }

    questions.forEach((q, i) => {
      const box = container.querySelector<HTMLFieldSetElement>(`#${id(i)}`)!
      const feedback = box.querySelector<HTMLElement>('.kc-feedback')!

      box.querySelector('.kc-reveal')!.addEventListener('click', () => {
        const picked = box.querySelector<HTMLInputElement>('input[type="radio"]:checked')
        const before = set.tries[i]
        const after = tryPrediction(q, before, picked ? Number(picked.value) : null)
        if (after === before) {
          feedback.textContent = 'Pick a prediction first.'
          return
        }
        setTries(i, after)
        showQuestion(i)
        updateScore()
        if (isRevealed(q, after)) {
          box.querySelector<HTMLButtonElement>('.kc-demo')!.focus() // the Check button is now hidden
        }
        // Wrong: focus stays on Check, so the student can pick another option and check again.
      })

      box.querySelector('.kc-show')!.addEventListener('click', () => {
        setTries(i, showAnswer(set.tries[i]))
        showQuestion(i)
        updateScore()
        box.querySelector<HTMLButtonElement>('.kc-demo')!.focus() // Show answer is now hidden
      })

      box.querySelector('.kc-demo')!.addEventListener('click', () => {
        if (!onDemo(q.demo)) feedback.textContent = 'Exit the match activity first, then press Show me again.'
      })

      showQuestion(i)
    })

    // Restart: a new random set of 4, then focus the first option.
    container.querySelector('.kc-again')!.addEventListener('click', () => {
      set = newCheckSet(sim)
      saveCheckSet(storage, sim, set)
      draw()
      container.querySelector<HTMLInputElement>('input[type="radio"]')!.focus()
    })

    updateScore()
  }

  draw()
}
