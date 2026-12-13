// params.ts: the template picker and its sliders. Every change builds new expression text with
// buildExpression and hands it on, so the text, the curve and the derivative share one source.
import { TEMPLATES, CUSTOM, getTemplate, defaultParams, buildExpression } from './templates.ts'
import { attachNumberBox } from '../sliders.ts'

export interface ParamControls {
  markCustom(): void // the learner typed their own function: hide the sliders
}

export function createParamControls(
  root: HTMLElement,
  onExpression: (text: string) => void,
  onGhost: (base: string | null) => void = () => {},
): ParamControls {
  root.innerHTML = `
    <label class="explorer-label" for="explorer-template">Template with sliders</label>
    <select id="explorer-template" class="explorer-select">
      <option value="${CUSTOM}">None: I type my own</option>
      ${TEMPLATES.map((t) => `<option value="${t.id}">${t.label}</option>`).join('')}
    </select>
    <div id="explorer-sliders" class="explorer-sliders" role="group" aria-label="Parameters" hidden></div>
    <p id="explorer-param-note" class="explorer-hint" role="status" aria-live="polite"></p>
  `
  const select = root.querySelector<HTMLSelectElement>('#explorer-template')!
  const box = root.querySelector<HTMLElement>('#explorer-sliders')!
  const note = root.querySelector<HTMLElement>('#explorer-param-note')!
  let values: Record<string, number> = {}
  let current: ReturnType<typeof getTemplate>

  // Sends the new text on, unless the values make no graph: then the last graph stays and a message shows.
  function emit(): void {
    const problem = current?.problem?.(values) ?? null
    note.textContent = problem ?? ''
    if (!problem && current) onExpression(buildExpression(current, values))
  }

  function show(id: string): void {
    const template = getTemplate(id)
    box.innerHTML = ''
    current = template
    note.textContent = ''
    onGhost(template?.base ?? null)
    if (!template) {
      box.hidden = true
      return
    }
    values = defaultParams(template)
    box.hidden = false
    for (const spec of template.params) {
      const row = document.createElement('div')
      row.className = 'slider'
      const inputId = `explorer-param-${spec.name}`
      row.innerHTML = `
        <label for="${inputId}">${spec.label}</label>
        <input id="${inputId}" type="range" min="${spec.min}" max="${spec.max}" step="${spec.step}" value="${spec.default}">
        <input type="number" class="value-box" step="any" value="${spec.default}"
          aria-valuemin="${spec.min}" aria-valuemax="${spec.max}"
          aria-label="${spec.name} value, from ${spec.min} to ${spec.max}">
        ${spec.help ? `<p class="slider-help" id="${inputId}-help"></p>` : ''}`
      const range = row.querySelector<HTMLInputElement>('input[type="range"]')!
      const num = row.querySelector<HTMLInputElement>('.value-box')!
      const set = (v: number, fromBox = false) => {
        range.value = String(v)
        if (!fromBox) num.value = String(v)
        range.setAttribute('aria-valuetext', `${spec.name} equals ${v < 0 ? 'minus ' : ''}${Math.abs(v)}`)
        values[spec.name] = v
        const help = row.querySelector<HTMLElement>('.slider-help')
        if (help && spec.help) {
          help.textContent = spec.help(v)
          range.setAttribute('aria-describedby', help.id)
        }
      }
      set(spec.default)
      range.addEventListener('input', () => {
        set(Number(range.value))
        emit()
      })
      attachNumberBox(num, spec.min, spec.max, () => values[spec.name], (v) => {
        set(v, true)
        emit()
      })
      box.append(row)
    }
    emit()
  }

  select.addEventListener('change', () => show(select.value))
  return {
    markCustom() {
      if (select.value === CUSTOM) return
      select.value = CUSTOM
      show(CUSTOM)
    },
  }
}
