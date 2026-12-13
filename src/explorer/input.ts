// input.ts: the expression box for the Explorer. It shows a label, example chips and an error
// line, and tells the page about a new function only when the text is valid.
import { parseFunction, type ParseFunctionResult } from '../engine/expression.ts'
import { attachSuperscriptTyping, fromSuperscripts, toSuperscripts } from '../lab/superscript.ts'

export type ParsedFunction = Extract<ParseFunctionResult, { ok: true }> & { text: string }

export interface InputDecision {
  error: string // '' when the text is valid
  emit: ParsedFunction | null // set only when valid
  current: ParsedFunction | null // the last valid function, kept while the text is wrong
}

// Pure: decides what to show and what to emit for the typed text.
// Invalid text shows the engine's message and keeps the last valid function.
export function decideInput(text: string, last: ParsedFunction | null): InputDecision {
  const result = parseFunction(text)
  if (result.ok) {
    const parsed: ParsedFunction = { ...result, text: fromSuperscripts(text.trim()) } // x² is stored as x^2, so everything else reads one form
    return { error: '', emit: parsed, current: parsed }
  }
  return { error: result.message, emit: null, current: last }
}

export const EXAMPLES = ['x^2', '3x^2 - 2x + 1', 'sin(x)', 'exp(-x^2)'] as const
export const DEBOUNCE_MS = 150

export interface ExpressionInput {
  set(text: string): void // fills the box and runs the same path as typing, without waiting
  current(): ParsedFunction | null
}

export function createExpressionInput(
  root: HTMLElement,
  onChange: (fn: ParsedFunction) => void,
  initial: string = EXAMPLES[0],
): ExpressionInput {
  const id = 'explorer-input'
  root.innerHTML = `
    <label class="explorer-label" for="${id}">Function f(x)</label>
    <input id="${id}" class="explorer-input" type="text" inputmode="text" autocomplete="off" autocapitalize="off"
      spellcheck="false" aria-describedby="${id}-error ${id}-help" value="" />
    <p id="${id}-help" class="explorer-help">Try 3x², sin(x), exp(−x²) or f(x) = x². You can also type x^2. Use x as the variable.</p>
    <p id="${id}-error" class="explorer-error" aria-live="polite"></p>
    <div class="explorer-chips" role="group" aria-label="Example functions"></div>
  `
  const input = root.querySelector<HTMLInputElement>('input')!
  const errorLine = root.querySelector<HTMLElement>('.explorer-error')!
  const chips = root.querySelector<HTMLElement>('.explorer-chips')!
  attachSuperscriptTyping(input)
  let last: ParsedFunction | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  function run(): void {
    const decision = decideInput(input.value, last)
    last = decision.current
    errorLine.textContent = decision.error
    input.toggleAttribute('aria-invalid', decision.error !== '')
    if (decision.emit) onChange(decision.emit)
  }

  input.addEventListener('input', () => {
    clearTimeout(timer)
    timer = setTimeout(run, DEBOUNCE_MS)
  })

  for (const example of EXAMPLES) {
    const chip = document.createElement('button')
    chip.type = 'button'
    chip.className = 'explorer-chip'
    chip.textContent = toSuperscripts(example)
    chip.addEventListener('click', () => set(example))
    chips.append(chip)
  }

  function set(text: string): void {
    clearTimeout(timer)
    input.value = toSuperscripts(text)
    run()
  }
  // Escape in the box goes back to the last function that was valid.
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && last) set(last.text)
  })
  set(initial)
  return { set, current: () => last }
}
