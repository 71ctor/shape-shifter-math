// sliders.ts: the a, b, c, d range sliders, each with a number box next to it.

export interface Params {
  a: number
  b: number
  c: number
  d: number
}

// Starting values: y = 1·f(1(x − 0)) + 0, which is just f(x).
export const DEFAULTS: Params = { a: 1, b: 1, c: 0, d: 0 }

// One entry per slider: which parameter, its range, and its label.
// api/hint.ts checks the same ranges (tests/hint.test.ts makes sure they match).
// b starts at 0.25, so it never reaches 0 or flips the graph sideways.
const SPECS: { key: keyof Params; min: number; max: number; label: string }[] = [
  { key: 'a', min: -10, max: 10, label: 'a: vertical stretch / flip' },
  { key: 'b', min: 0.25, max: 10, label: 'b: horizontal stretch' },
  { key: 'c', min: -10, max: 10, label: 'c: shift left / right' },
  { key: 'd', min: -10, max: 10, label: 'd: shift up / down' },
]

// The ranges, for tests and anything else that needs them.
export const RANGES: Record<keyof Params, { min: number; max: number }> = Object.fromEntries(
  SPECS.map((s) => [s.key, { min: s.min, max: s.max }]),
) as Record<keyof Params, { min: number; max: number }>

const STEP = 0.05 // the slider's step for dragging; typed values are not snapped to it

// Turns what the student typed into the value that is used: exactly what they
// typed, only kept inside min..max and rounded to at most 4 decimals to remove
// float noise (0.67 stays 0.67, 1.2345 stays 1.2345, 0.1 + 0.2 becomes 0.3).
// Returns null for text that is not a number, so the old value stays.
// Tested in tests/clamp.test.ts.
export function clampExact(value: number, min: number, max: number): number | null {
  if (!Number.isFinite(value)) return null
  const inside = Math.min(max, Math.max(min, value))
  return Math.round(inside * 1e4) / 1e4 || 0 // "|| 0" turns −0 into 0
}

// The up and down arrows (keys and spinner buttons) change the value by exactly
// 0.1, then round to 4 decimals and clamp: 0.67 → 0.77, 2.95 → 3 for a.
export const NUDGE = 0.1
export function nudge(value: number, direction: 1 | -1, min: number, max: number): number {
  return clampExact(value + direction * NUDGE, min, max) ?? value
}

// Links a number box to a slider. `apply` sets the exact value everywhere
// (graph, equation, hint request). The slider only moves to its nearest step.
// - While typing: every number is applied at once, clamped to the range.
//   The box itself is left alone, so typing "0." on the way to "0.95" works.
// - On Enter or leaving the box: the box shows the value that is really used,
//   e.g. 9 becomes 3 for a. The 'change' event also updates the description.
// min and max may be functions, for ranges the student can change (Graph Lab sliders).
export function attachNumberBox(
  box: HTMLInputElement,
  min: number | (() => number),
  max: number | (() => number),
  current: () => number,
  apply: (v: number) => void,
): void {
  const lo = () => (typeof min === 'function' ? min() : min)
  const hi = () => (typeof max === 'function' ? max() : max)
  const read = () => clampExact(box.value === '' ? NaN : Number(box.value), lo(), hi())

  // Arrow up or down: 0.1 from the current exact value. The box uses step="any",
  // so typed values never count as invalid, and we do the stepping ourselves.
  const step = (direction: 1 | -1) => {
    const v = nudge(current(), direction, lo(), hi())
    apply(v)
    box.value = String(v)
  }

  box.addEventListener('input', (event) => {
    // Typing comes with an inputType (e.g. "insertText"). The spinner buttons do
    // not: the browser has already moved the value by 1, so we only read the
    // direction from it and step by 0.1 instead.
    const typed = event instanceof InputEvent && event.inputType !== ''
    if (!typed) {
      const moved = Number(box.value) - current()
      if (moved !== 0 && Number.isFinite(moved)) step(moved > 0 ? 1 : -1)
      return
    }
    const v = read()
    if (v !== null) apply(v)
  })

  const commit = () => {
    const v = read() ?? current() // not a number: keep the old value
    apply(v)
    box.value = String(v)
  }
  box.addEventListener('change', commit) // leaving the box, or the spin buttons
  box.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault() // stop the browser's own step of 1
      step(event.key === 'ArrowUp' ? 1 : -1)
    } else if (event.key !== 'Enter') {
      return
    } else {
      commit()
    }
    box.dispatchEvent(new Event('change', { bubbles: true })) // so the description updates too
  })
}

// Builds the sliders inside `container`.
// `onChange` gets a copy of all four values every time a slider moves.
// Returns a reset() function that puts every slider back to DEFAULTS.
export function createSliders(
  container: HTMLElement,
  onChange: (params: Params) => void,
): { reset: () => void; setValues: (p: Params) => void } {
  const values: Params = { ...DEFAULTS }
  const setters: ((v: number) => void)[] = []

  for (const spec of SPECS) {
    // Row: label text, slider, and a number box for typing an exact value.
    const row = document.createElement('div')
    row.className = 'slider'
    const id = `slider-${spec.key}`
    row.innerHTML = `
      <label for="${id}">${spec.label}</label>
      <input id="${id}" type="range" min="${spec.min}" max="${spec.max}" step="${STEP}">
      <input type="number" class="value-box" step="any"
        aria-valuemin="${spec.min}" aria-valuemax="${spec.max}"
        aria-label="${spec.key} value, from ${spec.min} to ${spec.max}">`
    // No min or max on the box on purpose: with them, Chrome ignores a spinner
    // click whose step of 1 would leave the range (b = 1 down to 0 is below 0.25),
    // so nothing happens. attachNumberBox clamps every value itself, and
    // aria-valuemin / aria-valuemax still tell screen readers the range.
    const input = row.querySelector<HTMLInputElement>('input[type="range"]')!
    const box = row.querySelector<HTMLInputElement>('.value-box')!

    // Updates the slider, the number box and our stored value.
    // aria-valuetext is what screen readers say for the slider, e.g. "a equals minus 1.5".
    // `fromBox` leaves the box alone while the student is still typing in it.
    const set = (v: number, fromBox = false) => {
      input.value = String(v)
      if (!fromBox) box.value = String(v)
      input.setAttribute('aria-valuetext', `${spec.key} equals ${v < 0 ? 'minus ' : ''}${Math.abs(v)}`)
      values[spec.key] = v
    }
    set(values[spec.key])
    setters.push(set)

    // 'input' fires continuously while dragging, so the graph redraws live.
    input.addEventListener('input', () => {
      set(Number(input.value))
      onChange({ ...values })
    })
    attachNumberBox(box, spec.min, spec.max, () => values[spec.key], (v) => {
      set(v, true)
      onChange({ ...values })
    })

    container.append(row)
  }

  function reset(): void {
    setValues(DEFAULTS)
  }

  // Moves all four sliders at once, e.g. for "Show me" in the knowledge check.
  function setValues(p: Params): void {
    SPECS.forEach((spec, i) => setters[i](p[spec.key]))
    onChange({ ...values })
  }

  return { reset, setValues }
}
