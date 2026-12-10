// sliders.ts: the a, b, c, d range sliders.

export interface Params {
  a: number
  b: number
  c: number
  d: number
}

// Starting values: y = 1·f(1(x − 0)) + 0, which is just f(x).
export const DEFAULTS: Params = { a: 1, b: 1, c: 0, d: 0 }

// One entry per slider: which parameter, its range, and its label.
const SPECS: { key: keyof Params; min: number; max: number; label: string }[] = [
  { key: 'a', min: -3, max: 3, label: 'a: vertical stretch / flip' },
  { key: 'b', min: 0.25, max: 3, label: 'b: horizontal stretch' },
  { key: 'c', min: -5, max: 5, label: 'c: shift left / right' },
  { key: 'd', min: -5, max: 5, label: 'd: shift up / down' },
]

// Builds the sliders inside `container`.
// `onChange` gets a copy of all four values every time a slider moves.
// Returns a reset() function that puts every slider back to DEFAULTS.
export function createSliders(
  container: HTMLElement,
  onChange: (params: Params) => void,
): { reset: () => void } {
  const values: Params = { ...DEFAULTS }
  const setters: ((v: number) => void)[] = []

  for (const spec of SPECS) {
    // <label> row: text, slider, and the current value next to it.
    const row = document.createElement('label')
    row.className = 'slider'
    row.innerHTML = `
      <span>${spec.label}</span>
      <input type="range" min="${spec.min}" max="${spec.max}" step="0.25">
      <output aria-hidden="true"></output>`
    const input = row.querySelector('input')!
    const output = row.querySelector('output')!

    // Updates the slider, the number shown, and our stored value.
    // aria-valuetext is what screen readers say, e.g. "a equals minus 1.5".
    // The visible <output> is hidden from them so the value is not read twice.
    const set = (v: number) => {
      input.value = String(v)
      output.textContent = String(v)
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

    container.append(row)
  }

  function reset(): void {
    SPECS.forEach((spec, i) => setters[i](DEFAULTS[spec.key]))
    onChange({ ...values })
  }

  return { reset }
}
