// check.ts: knowledge check with "predict first" (the brief's challenge mode).
// Each time, 4 questions are picked at random from the bank of 12 in questions.ts.
// For each question the student picks a prediction, then reveals the answer and
// a short "why". "Show me" then sets the simulation to that case.
// The top half is pure logic, tested in tests/check.test.ts.
import { CHECK_BANK, pickSet, validPick, type CheckQuestion, type Demo, type SimId } from './questions.ts'

export type { CheckQuestion, Demo, SimId }

export const CHECK_SET_SIZE = 4 // questions shown per simulation
export const SIMS: SimId[] = ['transform', 'slope']

// Checks one prediction. Returns null when nothing was picked yet.
export function revealAnswer(q: CheckQuestion, choice: number | null): { correct: boolean; text: string } | null {
  if (choice === null || !Number.isInteger(choice) || choice < 0 || choice >= q.options.length) return null
  const correct = choice === q.answer
  const text = correct
    ? `Your prediction was right! Why: ${q.why}`
    : `Not quite. The answer is "${q.options[q.answer]}". Why: ${q.why}`
  return { correct, text }
}

// One simulation's check: which 4 questions of the bank, and the picked
// option for each (null = not answered yet).
export interface CheckSet {
  ids: number[]
  choices: (number | null)[]
}

export function newCheckSet(sim: SimId, random: () => number = Math.random): CheckSet {
  const ids = pickSet(CHECK_BANK[sim].length, CHECK_SET_SIZE, random)
  return { ids, choices: ids.map(() => null) }
}

export function questionsFor(sim: SimId, set: CheckSet): CheckQuestion[] {
  return set.ids.map((i) => CHECK_BANK[sim][i])
}

export function checkScore(sim: SimId, set: CheckSet): number {
  return questionsFor(sim, set).filter((q, i) => set.choices[i] === q.answer).length
}

// v2: each simulation now saves its picked questions too.
const STORAGE_KEY = 'shape-shifter-check-v2'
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
  const choices = set.choices
  const ok =
    Array.isArray(choices) &&
    choices.length === CHECK_SET_SIZE &&
    choices.every((c, i) => c === null || (Number.isInteger(c) && c >= 0 && c < bank[ids[i]].options.length))
  return ok ? { ids, choices } : null
}

// The saved set, so a reload keeps the same questions. Otherwise a new random set.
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
  return { score: checkScore(sim, set), answered: set.choices.filter((c) => c !== null).length }
}

// ---------------------------------------------------------------------------
// The panel on the page.

// `onDemo` sets the simulation to the question's case. It returns false when it
// cannot (for example while the match activity is running).
export function createKnowledgeCheck(container: HTMLElement, sim: SimId, onDemo: (demo: Demo) => boolean): void {
  const id = (i: number) => `kc-${sim}-${i}`
  let set = loadCheckSet(localStorage, sim)
  saveCheckSet(localStorage, sim, set) // keep the picked set, so a reload shows the same questions

  // Builds the panel for the current set. Runs again when a new set is picked.
  function draw(): void {
    const questions = questionsFor(sim, set)
    container.innerHTML = `
      <div class="kc-head">
        <h2 id="kc-${sim}-title">Knowledge check</h2>
        <p class="kc-score" id="kc-${sim}-score"></p>
      </div>
      <p class="kc-intro">Predict first: pick what you think will happen, then check it. Then press Show me to see it in the simulation.</p>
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
                    (o, j) => `<label class="kc-option"><input type="radio" name="${id(i)}" value="${j}"> <span>${o}</span><span class="kc-tag"></span></label>`,
                  )
                  .join('')}
              </div>
              <div class="kc-actions">
                <button type="button" class="primary kc-reveal">Check my prediction</button>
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
      const done = set.choices.filter((c) => c !== null).length
      score.textContent = `Score ${checkScore(sim, set)} of ${CHECK_SET_SIZE} (${done} answered)`
    }

    // Shows one question as answered (or as fresh when choice is null).
    function showQuestion(i: number): void {
      const box = container.querySelector<HTMLFieldSetElement>(`#${id(i)}`)!
      const choice = set.choices[i]
      const result = revealAnswer(questions[i], choice)
      const radios = [...box.querySelectorAll<HTMLInputElement>('input[type="radio"]')]

      radios.forEach((radio, j) => {
        radio.checked = choice === j
        radio.disabled = result !== null // locked once revealed
        const tag = radio.parentElement!.querySelector<HTMLElement>('.kc-tag')!
        // Words, not only colour: "right answer" and "your prediction".
        tag.textContent = !result ? '' : j === questions[i].answer ? ' (right answer)' : j === choice ? ' (your prediction)' : ''
        radio.parentElement!.classList.toggle('kc-right', !!result && j === questions[i].answer)
      })
      box.querySelector<HTMLElement>('.kc-feedback')!.textContent = result?.text ?? ''
      box.classList.toggle('kc-correct', !!result?.correct)
      box.classList.toggle('kc-wrong', !!result && !result.correct)
      box.querySelector<HTMLButtonElement>('.kc-reveal')!.hidden = result !== null
      box.querySelector<HTMLButtonElement>('.kc-demo')!.hidden = result === null
    }

    questions.forEach((q, i) => {
      const box = container.querySelector<HTMLFieldSetElement>(`#${id(i)}`)!
      const feedback = box.querySelector<HTMLElement>('.kc-feedback')!

      box.querySelector('.kc-reveal')!.addEventListener('click', () => {
        const picked = box.querySelector<HTMLInputElement>('input[type="radio"]:checked')
        const choice = picked ? Number(picked.value) : null
        if (revealAnswer(q, choice) === null) {
          feedback.textContent = 'Pick a prediction first.'
          return
        }
        set = { ...set, choices: set.choices.map((c, j) => (j === i ? choice : c)) }
        saveCheckSet(localStorage, sim, set)
        showQuestion(i)
        updateScore()
        box.querySelector<HTMLButtonElement>('.kc-demo')!.focus() // the Check button is now hidden
      })

      box.querySelector('.kc-demo')!.addEventListener('click', () => {
        if (!onDemo(q.demo)) feedback.textContent = 'Exit the match activity first, then press Show me again.'
      })

      showQuestion(i)
    })

    // Restart: a new random set of 4, then focus the first option.
    container.querySelector('.kc-again')!.addEventListener('click', () => {
      set = newCheckSet(sim)
      saveCheckSet(localStorage, sim, set)
      draw()
      container.querySelector<HTMLInputElement>('input[type="radio"]')!.focus()
    })

    updateScore()
  }

  draw()
}
