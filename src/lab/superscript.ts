// superscript.ts: pure helpers for powers written as x², x³, x⁻¹ and so on.
// The parser reads them as ^ powers, and typing x^2 in a box turns it into x² as you type.
// No DOM code here, so it is unit tested.

const DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const SUPER_RUN = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻]+/g

const toSuperChar = (c: string): string => (c === '-' || c === '−' ? '⁻' : DIGITS[Number(c)])
const toAsciiChar = (c: string): string => (c === '⁻' ? '-' : c === '⁺' ? '' : String(DIGITS.indexOf(c)))

// "x²" becomes "x^2" and "x⁻¹" becomes "x^-1". A run such as "¹²" is one exponent (12).
export function fromSuperscripts(text: string): string {
  return text.replace(SUPER_RUN, (run) => '^' + [...run].map(toAsciiChar).join(''))
}

// "x^2" becomes "x²" and "x^-1" becomes "x⁻¹". A power such as x^2.5 or x^(1/2) is left as typed,
// because there are no superscript letters or dots to write it with.
export function toSuperscripts(text: string): string {
  return text.replace(/\^([-−]?)(\d+)(?![\d.])/g, (_, sign: string, digits: string) => [...sign + digits].map(toSuperChar).join(''))
}

export interface TypedEdit {
  value: string
  caret: number
}

// Called after the learner types into a box. `data` is the text just typed (null for a paste or a delete).
// - ^2 at the caret becomes ².
// - A digit typed right after a superscript joins it, so x² then 0 gives x²⁰.
// - A dot typed right after a superscript turns it back into ^ form, so x^0 then . gives x^0.5.
export function rewriteTyped(value: string, caret: number, data: string | null): TypedEdit {
  const before = value.slice(0, caret)
  const after = value.slice(caret)
  if (data === '.') {
    const m = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+\.$/.exec(before)
    if (m) {
      const start = before.length - m[0].length
      const ascii = fromSuperscripts(before.slice(start, -1)) + '.'
      return { value: before.slice(0, start) + ascii + after, caret: start + ascii.length }
    }
  }
  if (data !== null && /^\d$/.test(data) && /[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]\d$/.test(before)) {
    const joined = before.slice(0, -1) + toSuperChar(data)
    return { value: joined + after, caret: joined.length }
  }
  if (data === null) {
    const next = toSuperscripts(value)
    return next === value ? { value, caret } : { value: next, caret: Math.max(0, caret - (value.length - next.length)) }
  }
  const head = toSuperscripts(before)
  return { value: head + after, caret: head.length }
}

// Makes an <input> show powers as superscripts while the learner types. Returns nothing: it listens on the box.
export function attachSuperscriptTyping(input: HTMLInputElement): void {
  input.addEventListener('input', (event) => {
    const data = (event as InputEvent).data ?? null
    const caret = input.selectionStart ?? input.value.length
    const next = rewriteTyped(input.value, caret, data)
    if (next.value === input.value) return
    input.value = next.value
    input.setSelectionRange(next.caret, next.caret)
  }, true) // capture, so the box is rewritten before the page's own input handler reads it
}
