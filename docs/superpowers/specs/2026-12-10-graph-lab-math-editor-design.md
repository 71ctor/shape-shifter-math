# Graph Lab maths editor: design

Date: 2026-12-10. Status: approved by Vic on 2026-12-11.

## Intent

Formulas in Graph Lab are typed as plain text today, so `3x/2+2` shows as `3x/2+2`. Vic wants them to look and work like real maths notation, the way Desmos does it. That means a fraction is a number over a number, a power is raised, and a root has a √ sign with a bar. It must work this way while typing, not only when the formula is displayed (Vic chose option B, a full editor, over a typeset preview).

## Goals

**Typing builds the structure, like Desmos:**

| Typed | What happens |
|---|---|
| `/` | The operand just before the cursor (a number, a run of letters, a bracket group, or a box) becomes the numerator. The cursor goes to an empty denominator. With nothing before, the numerator is empty and the cursor goes there. |
| `^` | A raised exponent box opens, with the cursor inside. |
| `sqrt`, or the keypad √ | A root box opens. |
| `\|`, or the keypad \|a\| | Absolute value bars open. |
| `(` | A matching `)` is added after the cursor. Typing `)` steps over it. |
| `sin`, `cos`, `tan`, `ln`, `log`, `exp`, `pi` | They show upright. `pi` shows as π. |

**Moving and deleting:**

| Key | What happens |
|---|---|
| ← → | Move one place. Into and out of boxes in reading order. |
| ↑ ↓ | Between numerator and denominator, and into and out of an exponent. |
| Home / End | Start or end of the current box, and pressed again, of the whole formula. |
| Backspace | Deletes the item before the cursor. At the start of a box it takes the box apart: its contents move into the place it was in. |
| Delete | The same, forwards. |
| Shift + ← → | Selects within the current box. Typing replaces the selection, and `/` makes the selection the numerator. |
| Ctrl+Z / Ctrl+Y (Cmd on Mac) | Undo and redo, per formula. |

**Mouse and touch:** clicking or tapping puts the cursor at the nearest position, including inside fractions and exponents.

**Copy and paste:**
- Copying gives the plain text form, for example `(3x)/(2)+2`.
- Pasting plain text turns it into boxes.

**Keypad:** the existing keys drive the editor (÷ makes a fraction, ^ an exponent, √ a root, |a| bars, ← → ⌫ ↵).

**Saved formulas and everything else are unchanged.** The editor reads and writes the same plain text as today. The parser, sliders, key points, store, summary and tests keep working. Formulas saved before the editor open as boxes.

## Non-goals

- Sums, integrals, matrices, subscripts, and other functions as boxes (they are typed as text, as now).
- A selection that crosses a box edge. Selections stay inside one box.
- Using the editor in Simulations 1 and 2. They keep their sliders and number boxes.
- Showing the maths in the summary and key point text. That stays plain text.

## Anti-goals (would make it a failure even if it works)

- **A box you cannot get out of with the keyboard.** Every box must be reachable and leavable with the arrow keys.
- **Losing typing** on a phone keyboard, with the on-screen keypad, or when a formula has an error.
- **Changing what a formula means.** Converting to plain text and back must give a formula that calculates the same.
- **Running typed text as code** (still no `eval` or `new Function`).
- **A screen reader user being unable to read or edit a formula.**
- **Breaking Graph Lab or the 175 existing tests.**

## Constraints

- No new libraries (`CLAUDE.md`). So MathQuill, KaTeX and MathJax are out, and this is built from scratch.
- TypeScript strict, `erasableSyntaxOnly` (no constructor parameter properties, no enums).
- WCAG AA in both themes. Visible focus. Every function works with the keyboard.
- `MAX_CHARS = 200` applies to the plain text form.
- Local only until Vic commits. Run `npm test` and `npx tsc` after every change.

## Approaches considered

1. **Typeset display with a live preview** (option A). Simpler, but typing stays plain text. Vic did not pick it.
2. **A structured editor built from scratch** (option B). *Picked by Vic.* It looks and works like Desmos and keeps the no-libraries rule, but it is the largest piece of work so far.
3. **MathQuill.** It is proven, but it is a library and needs jQuery, so it breaks the no-new-libraries rule.

## How it works

### The model (pure, tested)

A formula is a tree of boxes:

```ts
type Item =
  | { kind: 'char'; ch: string }                   // a digit, letter, operator, bracket, comma
  | { kind: 'frac'; num: Box; den: Box }
  | { kind: 'pow'; exp: Box }                      // raises what comes before it
  | { kind: 'sqrt'; body: Box }
  | { kind: 'abs'; body: Box }
interface Box { items: Item[] }
interface Cursor { path: number[]; index: number } // which box (a path through the tree) and the position in it
interface EditorState { root: Box; cursor: Cursor; anchor: Cursor | null } // anchor = start of a selection
```

**Editing commands** are pure functions `(state) => state`:
- `insertChar`, `insertFrac`, `insertPow`, `insertSqrt`, `insertAbs`
- `moveLeft`, `moveRight`, `moveUp`, `moveDown`, `home`, `end`
- `backspace`, `del`, `selectLeft`, `selectRight`

**Conversion to and from plain text:**
- `toText(box)` writes plain text, with brackets only where they are needed: frac as `(num)/(den)` or `num/den` when both are single items, pow as `^(exp)` or `^exp`, sqrt as `sqrt(body)`, abs as `|body|`.
- `fromText(text)` uses the existing parser where the text parses (so a `/` becomes a fraction, a `^` an exponent, and `sqrt()` a root). Text that does not parse falls back to plain characters, so nothing is ever lost.
- Round trip: `toText(fromText(t))` always calculates the same as `t`. Tests check this on the 20 question bank targets and the Graph Lab examples.

### Drawing (DOM)

The tree is drawn as nested `<span>`s:
- A fraction is an inline column with a line between numerator and denominator.
- An exponent is raised and smaller.
- A root is a √ glyph with a bar over its body.
- Bars are drawn tall enough for their contents.
- Letters are italic and function names upright, in the Graph Lab font.
- An empty box shows a faint placeholder square (decoration).
- The cursor is a blinking 2 px bar. It does not blink when the user has asked for reduced motion.

Each rendered span knows its path, so a click maps to the nearest cursor position by comparing x and y with the span edges.

### Input

A hidden `<textarea>` (visually hidden, not `display: none`) holds the keyboard focus, the same technique Desmos's editor uses:
- **Typed characters** are read from its `input` event, which works with phone keyboards and with IME.
- **Arrows, Backspace, Enter and shortcuts** come from `keydown`.
- **Its value is kept equal to the plain text form**, so screen readers read the formula as text.
- **With the on-screen keypad open**, it gets `inputmode="none"`, as now.

### Accessibility

- The hidden textarea is the focus target. It has the label "Formula N", `aria-describedby` pointing to the error and key point text, and `aria-invalid` on errors.
- The drawn maths is `aria-hidden`, because the plain text value is what screen readers read.
- When the cursor moves into or out of a box, a polite live message says where it is ("In the denominator", "In the exponent", "Out of the fraction").
- The focus ring goes on the whole formula field.

### Integration with Graph Lab

- Each row's `<input class="lab-input">` is replaced by the editor.
- The row's text stays in `LabRow.text`, written by `toText`.
- The keypad calls editor commands instead of `applyKey`. `applyKey` stays for its tests, or is removed with them.
- Enter or ↵ adds a row. Backspace in an empty formula deletes the row, as now.

### Files

| File | Job |
|---|---|
| `src/lab/editor/model.ts` | The types, `toText` and `fromText`. Pure. |
| `src/lab/editor/commands.ts` | The editing commands, cursor movement and selection. Pure. |
| `src/lab/editor/history.ts` | Undo and redo snapshots. Pure. |
| `src/lab/editor/view.ts` | Drawing, the cursor, click-to-place, and the hidden textarea. DOM. |
| `src/lab/ui.ts` | Uses `view.ts` per row. |
| `src/style.css` | The maths layout styles. |

## Testing

**Unit tests (most of the work):**
- each command, including the cases in the Goals tables
- `/` after a number, a letter run, a bracket group, a box, and a selection
- Backspace taking a box apart
- arrow keys entering and leaving every kind of box
- undo and redo
- the text round trip on the question bank and on edge cases (nested fractions, `-x^2`, `2^3^2`, `|x|+|x|`)
- that unparseable text survives

**Browser check** (scratch Playwright, not added to package.json): typing `3x/2+2` draws a stacked fraction and plots the same line as today. Also:
- arrows, Backspace and clicking into the denominator
- the keypad and a phone viewport
- light and dark mode
- no page errors

## Delivery

1. **Part 1:** the model, commands, history and text conversion, all pure and tested. Nothing visible changes yet.
2. **Part 2:** drawing, the cursor, click-to-place and the hidden textarea, as a standalone editor checked in the browser.
3. **Part 3:** the editor fitted into Graph Lab rows and the keypad, plus the README update.

Each part ends with `npm test`, `npx tsc`, the build and a report with the git commands.

## Left to the builder

- The exact spacing, sizes and placeholder look, within the theme.
- How the live position message is worded.
- Whether `applyKey` and its tests are kept or retired in Part 3.
