// ui.ts: the Graph Lab tab. A list of formula rows on the left (with sliders,
// key points and an on-screen keypad), the graph on the right. All rows are
// read together by sheet.ts and drawn through graph.ts.
import { drawGraph, attachViewControls, DEFAULT_VIEW, screenToWorld, worldToScreen, type GraphColors, type Curve, type Point } from '../graph.ts'
import { attachNumberBox, clampExact } from '../sliders.ts'
import { analyzeSheet, DEFAULT_SLIDER, type Sheet, type Slider } from './sheet.ts'
import { zeros, extrema, crossings, yIntercept, type KeyPoint } from './keypoints.ts'
import { nearestCurve, roundToPixel } from './trace.ts'
import { TABS, NUMBERS, OPERATORS, applyKey, type Key } from './keypad.ts'
import { attachSuperscriptTyping, toSuperscripts } from './superscript.ts'
import { loadLab, saveLab, newRow, MAX_ROWS, MAX_CHARS, type LabState, type LabRow } from './store.ts'
import { PALETTE } from './palette.ts'
import { storage } from '../storage.ts'
import { fitView } from './fit.ts'
import { encodeLab, decodeLab, isLabLink } from './share.ts'
import { attachInspector } from '../graph-inspect.ts'

const SAVE_DELAY = 300 // ms after the last edit
const KEYPOINT_DELAY = 150 // key points are worked out once things stop moving
const MAX_CROSSING_CURVES = 10 // crossings between at most the first 10 visible curves
const MAX_LISTED = 6 // key points written per row before "and N more"

// Numbers for people: at most 4 decimals, real minus sign.
const show = (n: number) => String(Math.round(n * 1e4) / 1e4 || 0).replace('-', '−')
const pt = (p: { x: number; y: number }) => `(${show(p.x)}, ${show(p.y)})`

export function createGraphLab(
  root: HTMLElement,
  graphColors: () => GraphColors,
  theme: () => 'light' | 'dark',
): { render(): void } {
  root.innerHTML = `
    <section class="lab-list panel" aria-label="Formulas">
      <ol class="lab-rows" id="lab-rows"></ol>
      <div class="lab-actions">
        <button type="button" id="lab-add" class="primary">Add formula</button>
        <button type="button" id="lab-keypad-toggle" aria-expanded="false" aria-controls="lab-keypad">Keypad</button>
        <button type="button" id="lab-fit">Fit view</button>
        <button type="button" id="lab-share">Copy link</button>
        <button type="button" id="lab-clear">Clear all</button>
      </div>
      <p id="lab-summary" class="lab-summary" aria-live="polite"></p>
    </section>
    <div class="lab-graph graph-panel">
      <canvas id="lab-graph" role="img"
        aria-label="Graph Lab graph. A text list of what is plotted, with zeros, highest and lowest points, where each crosses the y axis and where curves cross, is under the formulas. Drag with the mouse or use the arrow keys to move the view, plus and minus to zoom."></canvas>
      <div class="graph-foot">
        <div class="view-controls" id="lab-view" role="group" aria-label="Graph view"></div>
      </div>
    </div>
    <div id="lab-keypad" class="lab-keypad panel" role="group" aria-label="Maths keypad" hidden></div>
  `
  const rowsEl = root.querySelector<HTMLOListElement>('#lab-rows')!
  const addButton = root.querySelector<HTMLButtonElement>('#lab-add')!
  const keypadToggle = root.querySelector<HTMLButtonElement>('#lab-keypad-toggle')!
  const keypadEl = root.querySelector<HTMLDivElement>('#lab-keypad')!
  const summary = root.querySelector<HTMLParagraphElement>('#lab-summary')!
  const canvas = root.querySelector<HTMLCanvasElement>('#lab-graph')!
  // A tap or click keeps a labelled point: a key point of the open formula first, then the curve under the pointer.
  const view = attachViewControls(canvas, root.querySelector('#lab-view')!, () => {
    draw()
    scheduleKeyPoints()
  }, { hooks: { onTap: (e) => { keep.stick(e, preferKeyPoint) } } })
  const keep = attachInspector(canvas, () => view.view(), () => visibleCurves().map((c) => ({ id: c.id, fn: c.fn, color: c.color, name: `formula ${c.n}` })), { hover: false })
  function preferKeyPoint(w: { x: number; y: number }, perPixel: number) {
    const { row } = rowOf(lastInput)
    const near = activePoints().find((p) => Math.hypot(p.x - w.x, p.y - w.y) <= 10 * perPixel)
    const target = row && !row.hidden ? visibleCurves().find((c) => c.id === row.id) : undefined
    return near && target ? { id: target.id, x: near.x, y: near.y, color: target.color } : null
  }

  let state: LabState = loadLab(storage)
  let sheet: Sheet = analyzeSheet(state.rows, state.sliders)
  let rowPoints = new Map<string, KeyPoint[]>() // key points per row
  let crossPoints: { a: number; b: number; p: KeyPoint }[] = [] // a, b = row numbers (from 1)
  // Hover label: a key point, a point on a curve (both with a dot), or just where the pointer is.
  let marker: { x: number; y: number; color: string; text: string; dot: boolean } | null = null
  let lastInput: HTMLInputElement | null = null // the formula box the keypad types into
  let saveTimer: ReturnType<typeof setTimeout> | undefined
  let pointsTimer: ReturnType<typeof setTimeout> | undefined
  let sliderSignature = ''

  const colorOf = (row: LabRow) => PALETTE[theme()][row.color]
  const sliderOf = (letter: string): Slider => state.sliders[letter] ?? DEFAULT_SLIDER
  const visibleCurves = () =>
    state.rows.flatMap((row, i) => {
      const r = sheet.rows.get(row.id)
      return !row.hidden && r?.kind === 'explicit' ? [{ id: row.id, n: i + 1, fn: r.fn, color: colorOf(row) }] : []
    })

  function save(): void {
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => saveLab(storage, state), SAVE_DELAY)
  }

  // ---- Reading the rows and drawing ----

  function analyze(): void {
    sheet = analyzeSheet(state.rows, state.sliders)
  }

  // Key point dots only for the row being worked on (the box last clicked),
  // like Desmos, so the graph does not fill up with dots. The text under
  // every row still lists all of them.
  function activePoints(): KeyPoint[] {
    const { row, index } = rowOf(lastInput)
    if (!row) return []
    const n = index + 1
    return [...(rowPoints.get(row.id) ?? []), ...crossPoints.filter((c) => c.a === n || c.b === n).map((c) => c.p)]
  }

  function draw(): void {
    const curves: Curve[] = visibleCurves().map((c) => ({ fn: c.fn, color: c.color, width: 2.5 }))
    const label = graphColors().label
    const points: Point[] = activePoints().map((p) => ({ x: p.x, y: p.y, color: label }))
    if (marker?.dot) points.push({ x: marker.x, y: marker.y, color: marker.color })
    drawGraph(canvas, curves, graphColors(), points, view.view())
    if (marker) drawLabel(marker)
  }

  // A small "(x, y)" tag next to the marker, on the canvas.
  function drawLabel(m: { x: number; y: number; text: string }): void {
    const ctx = canvas.getContext('2d')!
    const { x, y } = worldToScreen(view.view(), m.x, m.y, canvas.clientWidth, canvas.clientHeight)
    const text = m.text
    ctx.font = '600 13px system-ui, sans-serif'
    const w = ctx.measureText(text).width + 12
    const left = Math.min(x + 10, canvas.clientWidth - w - 4)
    const top = Math.max(y - 30, 4)
    ctx.fillStyle = graphColors().background
    ctx.strokeStyle = graphColors().axis
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.rect(left, top, w, 22)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = graphColors().label
    ctx.fillText(text, left + 6, top + 15)
  }

  // ---- Key points (after things stop moving) ----

  function scheduleKeyPoints(): void {
    clearTimeout(pointsTimer)
    pointsTimer = setTimeout(computeKeyPoints, KEYPOINT_DELAY)
  }

  function computeKeyPoints(): void {
    const v = view.view()
    const [lo, hi] = [v.cx - v.half, v.cx + v.half]
    const curves = visibleCurves()
    rowPoints = new Map(curves.map((c) => [c.id, [...zeros(c.fn, lo, hi), ...extrema(c.fn, lo, hi), ...yIntercept(c.fn, lo, hi)]]))
    crossPoints = []
    const some = curves.slice(0, MAX_CROSSING_CURVES)
    for (let i = 0; i < some.length; i++) {
      for (let j = i + 1; j < some.length; j++) {
        for (const p of crossings(some[i].fn, some[j].fn, lo, hi)) crossPoints.push({ a: some[i].n, b: some[j].n, p })
      }
    }
    draw()
    showRowTexts()
    updateSummary()
  }

  // ---- Text: per row and summary ----

  function rowText(row: LabRow): string {
    const r = sheet.rows.get(row.id)
    if (r?.kind === 'constant') return `${r.name} = ${show(r.value)}`
    if (r?.kind !== 'explicit' || row.hidden) return ''
    const pts = rowPoints.get(row.id) ?? []
    const list = (items: string[]) => (items.length > MAX_LISTED ? `${items.slice(0, MAX_LISTED).join(', ')} and ${items.length - MAX_LISTED} more` : items.join(', '))
    const z = pts.filter((p) => p.kind === 'zero').map((p) => show(p.x))
    const mins = pts.filter((p) => p.kind === 'min').map(pt)
    const maxs = pts.filter((p) => p.kind === 'max').map(pt)
    const parts: string[] = []
    if (z.length) parts.push(`Zeros: x = ${list(z)}.`)
    if (mins.length) parts.push(`Lowest point${mins.length > 1 ? 's' : ''}: ${list(mins)}.`)
    if (maxs.length) parts.push(`Highest point${maxs.length > 1 ? 's' : ''}: ${list(maxs)}.`)
    const yint = pts.find((p) => p.kind === 'yint')
    if (yint) parts.push(`Crosses the y axis at ${pt(yint)}.`)
    return parts.join(' ')
  }

  function showRowTexts(): void {
    state.rows.forEach((row, i) => {
      const el = rowsEl.children[i]?.querySelector<HTMLParagraphElement>('.lab-points')
      if (el) el.textContent = rowText(row)
    })
  }

  function updateSummary(): void {
    const plotted = visibleCurves().map((c) => state.rows[c.n - 1].text.trim())
    const errors = state.rows.filter((row) => sheet.rows.get(row.id)?.kind === 'error').length
    const parts = [plotted.length ? `Plotted: ${toSuperscripts(plotted.join(', '))}.` : 'Nothing plotted yet.']
    for (const c of crossPoints.slice(0, MAX_LISTED)) parts.push(`Curves ${c.a} and ${c.b} cross at ${pt(c.p)}.`)
    if (crossPoints.length > MAX_LISTED) parts.push(`And ${crossPoints.length - MAX_LISTED} more crossings.`)
    if (errors) parts.push(errors === 1 ? '1 formula has an error.' : `${errors} formulas have errors.`)
    summary.textContent = parts.join(' ')
  }

  // ---- The list ----

  // One row, built with createElement so saved text can never become HTML.
  function buildRow(row: LabRow, n: number): HTMLLIElement {
    const li = document.createElement('li')
    li.className = 'lab-row'
    li.dataset.id = row.id

    const dot = document.createElement('button')
    dot.type = 'button'
    dot.className = 'lab-dot'
    dot.setAttribute('aria-label', `Show formula ${n}`) // pressed = shown on the graph

    const label = document.createElement('label')
    label.className = 'sr-only'
    label.htmlFor = `lab-in-${n}`
    label.textContent = `Formula ${n}`

    const input = document.createElement('input')
    input.id = `lab-in-${n}`
    input.className = 'lab-input'
    input.type = 'text'
    input.maxLength = MAX_CHARS
    input.spellcheck = false
    input.autocomplete = 'off'
    input.value = toSuperscripts(row.text) // x^2 shows as x²
    attachSuperscriptTyping(input)
    input.setAttribute('aria-describedby', `lab-err-${n} lab-pts-${n}`)
    if (!keypadEl.hidden) input.setAttribute('inputmode', 'none') // the on-screen keypad replaces the phone keyboard

    const del = document.createElement('button')
    del.type = 'button'
    del.className = 'lab-delete'
    del.setAttribute('aria-label', `Delete formula ${n}`)
    del.innerHTML = '<span aria-hidden="true">×</span>'

    const error = document.createElement('p')
    error.id = `lab-err-${n}`
    error.className = 'lab-error'

    const points = document.createElement('p')
    points.id = `lab-pts-${n}`
    points.className = 'lab-points'

    const sliders = document.createElement('div')
    sliders.className = 'lab-sliders'

    li.append(dot, label, input, del, error, points, sliders)
    showRowState(li, row)
    return li
  }

  // Dot colour, the error line and aria-invalid for one row.
  function showRowState(li: HTMLLIElement, row: LabRow): void {
    const r = sheet.rows.get(row.id)
    const dot = li.querySelector<HTMLButtonElement>('.lab-dot')!
    dot.style.setProperty('--dot', colorOf(row))
    dot.setAttribute('aria-pressed', String(!row.hidden))
    li.querySelector('.lab-error')!.textContent = r?.kind === 'error' ? r.message : ''
    li.querySelector('.lab-input')!.setAttribute('aria-invalid', String(r?.kind === 'error'))
    li.querySelector('.lab-points')!.textContent = rowText(row)
  }

  // Sliders sit under the first row that uses their letter. Rebuilt only when
  // the set of sliders changes, so dragging one never rebuilds it.
  function placeSliders(): void {
    const signature = sheet.sliderLetters.map((l) => `${l}@${sheet.sliderHost.get(l)}`).join(',')
    if (signature === sliderSignature && rowsEl.querySelectorAll('.lab-slider').length === sheet.sliderLetters.length) return
    sliderSignature = signature
    rowsEl.querySelectorAll('.lab-sliders').forEach((el) => el.replaceChildren())
    for (const letter of sheet.sliderLetters) {
      const host = rowsEl.querySelector(`li[data-id="${CSS.escape(sheet.sliderHost.get(letter)!)}"] .lab-sliders`)
      host?.append(buildSlider(letter))
    }
  }

  function buildSlider(letter: string): HTMLDivElement {
    const box = document.createElement('div')
    box.className = 'lab-slider'
    const id = `lab-slider-${letter}`
    box.innerHTML = `
      <label for="${id}">${letter}</label>
      <input id="${id}" type="range" step="0.1">
      <input type="number" class="value-box" step="any" aria-label="${letter} value">
      <span class="lab-range">
        <input type="number" class="lab-min" step="any" aria-label="${letter} smallest value">
        <span aria-hidden="true">to</span>
        <input type="number" class="lab-max" step="any" aria-label="${letter} largest value">
      </span>`
    const range = box.querySelector<HTMLInputElement>('input[type="range"]')!
    const valueBox = box.querySelector<HTMLInputElement>('.value-box')!
    const minBox = box.querySelector<HTMLInputElement>('.lab-min')!
    const maxBox = box.querySelector<HTMLInputElement>('.lab-max')!

    const sync = () => {
      const s = sliderOf(letter)
      range.min = String(s.min)
      range.max = String(s.max)
      range.value = String(s.value)
      range.setAttribute('aria-valuetext', `${letter} equals ${s.value < 0 ? 'minus ' : ''}${Math.abs(s.value)}`)
      if (document.activeElement !== valueBox) valueBox.value = String(s.value)
      valueBox.setAttribute('aria-valuemin', String(s.min))
      valueBox.setAttribute('aria-valuemax', String(s.max))
      if (document.activeElement !== minBox) minBox.value = String(s.min)
      if (document.activeElement !== maxBox) maxBox.value = String(s.max)
    }
    const setValue = (value: number) => {
      state.sliders[letter] = { ...sliderOf(letter), value }
      sync()
      afterValuesChange()
    }
    range.addEventListener('input', () => setValue(Number(range.value)))
    attachNumberBox(valueBox, () => sliderOf(letter).min, () => sliderOf(letter).max, () => sliderOf(letter).value, setValue)

    // Editing the range: min must stay below max, and the value is kept inside.
    const setRange = () => {
      const lo = Number(minBox.value)
      const hi = Number(maxBox.value)
      if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo >= hi) return sync() // not valid: put the old range back
      const value = clampExact(sliderOf(letter).value, lo, hi) ?? lo
      state.sliders[letter] = { value, min: lo, max: hi }
      sync()
      afterValuesChange()
    }
    minBox.addEventListener('change', setRange)
    maxBox.addEventListener('change', setRange)
    sync()
    return box
  }

  // A slider moved: same rows, new values.
  function afterValuesChange(): void {
    analyze()
    state.rows.forEach((row, i) => {
      const li = rowsEl.children[i] as HTMLLIElement | undefined
      if (li) showRowState(li, row)
    })
    marker = null
    draw()
    scheduleKeyPoints()
    save()
  }

  // Rebuilds the list (numbers change after an add or delete), then focuses a row.
  function renderRows(focusId?: string): void {
    analyze()
    rowsEl.replaceChildren(...state.rows.map((row, i) => buildRow(row, i + 1)))
    sliderSignature = ''
    placeSliders()
    addButton.setAttribute('aria-disabled', String(state.rows.length >= MAX_ROWS))
    if (focusId) rowsEl.querySelector<HTMLInputElement>(`li[data-id="${CSS.escape(focusId)}"] .lab-input`)?.focus()
  }

  const rowOf = (el: EventTarget | null) => {
    const li = (el as HTMLElement | null)?.closest<HTMLLIElement>('.lab-row')
    const index = li ? state.rows.findIndex((r) => r.id === li.dataset.id) : -1
    return { li, index, row: state.rows[index] as LabRow | undefined }
  }

  function addRowAfter(index: number): void {
    if (state.rows.length >= MAX_ROWS) return
    const row = newRow(state) // an id no row has
    row.color = ((state.rows[index]?.color ?? -1) + 1) % PALETTE.light.length // the colour after the row above
    state.rows.splice(index + 1, 0, row)
    renderRows(row.id)
    afterChange()
  }

  // Deletes a row, then focuses the row above (or below, or the Add button).
  function deleteRow(index: number): void {
    state.rows.splice(index, 1)
    const neighbour = state.rows[index - 1] ?? state.rows[index]
    renderRows(neighbour?.id)
    if (!neighbour) addButton.focus()
    afterChange()
  }

  function afterChange(): void {
    marker = null
    draw()
    updateSummary()
    scheduleKeyPoints()
    save()
  }

  // Typing in a row: re-read every row (definitions affect others), keep the list.
  function onRowTyped(row: LabRow, value: string): void {
    row.text = value
    analyze()
    state.rows.forEach((r, i) => {
      const el = rowsEl.children[i] as HTMLLIElement | undefined
      if (el) showRowState(el, r)
    })
    placeSliders()
    marker = null
    draw()
    scheduleKeyPoints()
    save()
  }

  // ---- Events: rows ----

  rowsEl.addEventListener('focusin', (event) => {
    const t = event.target as HTMLElement
    if (t.classList.contains('lab-input')) {
      lastInput = t as HTMLInputElement
      draw() // show this row's key points
    }
  })

  rowsEl.addEventListener('input', (event) => {
    const t = event.target as HTMLElement
    if (!t.classList.contains('lab-input')) return
    const { row } = rowOf(t)
    if (row) onRowTyped(row, (t as HTMLInputElement).value)
  })
  rowsEl.addEventListener('change', (event) => {
    if ((event.target as HTMLElement).classList.contains('lab-input')) updateSummary() // on leaving a box, not every key
  })

  rowsEl.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement
    if (!target.classList.contains('lab-input')) return
    const { index } = rowOf(target)
    if (index < 0) return
    if (event.key === 'Enter') {
      event.preventDefault()
      updateSummary()
      addRowAfter(index)
    } else if (event.key === 'Backspace' && (target as HTMLInputElement).value === '' && state.rows.length > 1) {
      event.preventDefault()
      deleteRow(index)
    }
  })

  rowsEl.addEventListener('click', (event) => {
    const target = event.target as HTMLElement
    const { li, index, row } = rowOf(target)
    if (!li || !row) return
    if (target.closest('.lab-dot')) {
      row.hidden = !row.hidden
      showRowState(li, row)
      afterChange()
    } else if (target.closest('.lab-delete')) {
      deleteRow(index)
    }
  })

  addButton.addEventListener('click', () => {
    if (state.rows.length >= MAX_ROWS) return
    addRowAfter(state.rows.length - 1)
  })

  // Copy link: the formulas and sliders as a page link. The text is also shown, so it can be copied by hand.
  root.querySelector('#lab-share')!.addEventListener('click', async () => {
    const url = `${location.origin}${location.pathname}#${encodeLab(state)}`
    try {
      await navigator.clipboard.writeText(url)
      summary.textContent = 'Link copied. Anyone who opens it gets these formulas and sliders.'
    } catch {
      summary.textContent = `Copy this link: ${url}`
    }
  })

  // Opening a link replaces the formulas, once. The address is then tidied to plain #lab.
  function applyLink(): void {
    if (!isLabLink(location.hash)) return
    const next = decodeLab(location.hash)
    history.replaceState(null, '', '#lab')
    if (!next) {
      summary.textContent = 'That link could not be read, so your own formulas are still here.'
      return
    }
    state = next
    marker = null
    renderRows()
    afterChange()
    scheduleKeyPoints()
  }

  root.querySelector('#lab-fit')!.addEventListener('click', () => {
    const fns = visibleCurves().map((c) => c.fn)
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight)
    view.setView(fitView(fns, aspect, DEFAULT_VIEW))
  })

  root.querySelector('#lab-clear')!.addEventListener('click', () => {
    state = { rows: [], sliders: state.sliders }
    const row = newRow(state)
    state.rows.push(row)
    renderRows(row.id)
    afterChange()
  })

  // ---- Trace: hover, or tap on a phone ----

  const pointerWorld = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect()
    const v = view.view()
    return { w: screenToWorld(v, event.clientX - box.left, event.clientY - box.top, box.width, box.height), perPixel: (2 * v.half) / box.width }
  }

  function traceAt(event: PointerEvent): void {
    const { w, perPixel } = pointerWorld(event)
    // A key point near the pointer wins, then the nearest curve, then the bare position.
    const near = activePoints().find((p) => Math.hypot(p.x - w.x, p.y - w.y) <= 10 * perPixel)
    if (near) {
      marker = { x: near.x, y: near.y, color: graphColors().label, text: pt(near), dot: true }
    } else {
      const r = (v: number) => roundToPixel(v, perPixel)
      const curves = visibleCurves()
      const hit = nearestCurve(curves, r(w.x), w.y, 12 * perPixel) // y worked out at the x shown
      marker = hit
        ? { x: hit.x, y: hit.y, color: curves.find((c) => c.id === hit.id)!.color, text: pt(hit), dot: true }
        : { x: w.x, y: w.y, color: graphColors().label, text: pt({ x: r(w.x), y: r(w.y) }), dot: false }
    }
    draw()
  }
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse') traceAt(event)
  })
  canvas.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse') traceAt(event) // a tap on a phone
  })
  canvas.addEventListener('pointerleave', () => {
    if (marker) {
      marker = null
      draw()
    }
  })

  // ---- Keypad ----

  let tabId: (typeof TABS)[number]['id'] = 'main'

  function keyButton(key: Key): HTMLButtonElement {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = `lab-key key-${key.kind}`
    b.textContent = key.label
    b.setAttribute('aria-label', key.aria)
    // Keep the caret in the formula box: the key never takes focus from it with a mouse or finger.
    b.addEventListener('pointerdown', (e) => e.preventDefault())
    b.addEventListener('click', () => pressKey(key))
    return b
  }

  function block(className: string, label: string, keys: Key[]): HTMLDivElement {
    const el = document.createElement('div')
    el.className = `kp-block ${className}`
    el.setAttribute('role', 'group')
    el.setAttribute('aria-label', label)
    el.append(...keys.map(keyButton))
    return el
  }

  function buildKeypad(): void {
    const tabs = document.createElement('div')
    tabs.className = 'kp-tabs'
    tabs.setAttribute('role', 'tablist')
    tabs.setAttribute('aria-label', 'Keypad pages')
    for (const t of TABS) {
      const b = document.createElement('button')
      b.type = 'button'
      b.className = 'kp-tab'
      b.id = `kp-tab-${t.id}`
      b.textContent = t.label
      b.setAttribute('role', 'tab')
      b.setAttribute('aria-label', t.aria)
      b.setAttribute('aria-selected', String(t.id === tabId))
      b.tabIndex = t.id === tabId ? 0 : -1
      b.addEventListener('pointerdown', (e) => e.preventDefault())
      b.addEventListener('click', () => {
        tabId = t.id
        buildKeypad()
        keypadEl.querySelector<HTMLButtonElement>(`#kp-tab-${t.id}`)?.focus({ preventScroll: true })
      })
      b.addEventListener('keydown', (e) => {
        const i = TABS.findIndex((x) => x.id === t.id)
        const next = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1
        if (next < 0) return
        e.preventDefault()
        tabs.querySelectorAll<HTMLButtonElement>('.kp-tab')[(next + TABS.length) % TABS.length].click()
      })
      tabs.append(b)
    }
    const tab = TABS.find((t) => t.id === tabId)!
    const body = document.createElement('div')
    body.className = 'kp-body'
    body.setAttribute('role', 'tabpanel')
    body.setAttribute('aria-labelledby', `kp-tab-${tabId}`)
    body.append(block('kp-left', tab.aria, tab.keys), block('kp-nums', 'Digits', NUMBERS), block('kp-ops', 'Operators and editing', OPERATORS))
    keypadEl.replaceChildren(tabs, body)
  }

  function pressKey(key: Key): void {
    const input = lastInput && lastInput.isConnected ? lastInput : rowsEl.querySelector<HTMLInputElement>('.lab-input')
    if (!input) return
    if (key.action === 'enter') {
      const { index } = rowOf(input)
      if (index >= 0) addRowAfter(index)
      return
    }
    const start = input.selectionStart ?? input.value.length
    const end = input.selectionEnd ?? start
    const next = applyKey(input.value, start, end, key)
    if (next.value.length > MAX_CHARS) return
    input.value = next.value
    input.setSelectionRange(next.caret, next.caret)
    // Typed keys look like typing (so ^2 becomes ² and a digit joins a power); delete and move keys do not.
    input.dispatchEvent(key.insert !== undefined && !key.action ? new InputEvent('input', { bubbles: true, data: key.insert }) : new Event('input', { bubbles: true }))
  }

  keypadToggle.addEventListener('click', () => {
    const open = keypadEl.hidden === true
    keypadEl.hidden = !open
    root.classList.toggle('lab-keys-open', open)
    keypadToggle.setAttribute('aria-expanded', String(open))
    // With the keypad open, phones do not need their own keyboard.
    rowsEl.querySelectorAll('.lab-input').forEach((el) => (open ? el.setAttribute('inputmode', 'none') : el.removeAttribute('inputmode')))
  })

  buildKeypad()
  renderRows()
  updateSummary()
  scheduleKeyPoints()

  return {
    // Redraw (after a resize or a theme change, or when the tab opens).
    render(): void {
      applyLink()
      state.rows.forEach((row, i) => {
        const li = rowsEl.children[i] as HTMLLIElement | undefined
        if (li) showRowState(li, row)
      })
      draw()
      scheduleKeyPoints()
    },
  }
}
