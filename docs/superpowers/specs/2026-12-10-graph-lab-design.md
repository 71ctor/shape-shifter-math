# Graph Lab: design

Date: 2026-12-10. Status: approved; keypad added to Stage 2 on 2026-12-10.

## Intent

Shape Shifter has two guided simulations. Vic wants the app to feel more complete, so it gets a third tab, **Graph Lab**. It is a free graphing space that works like Desmos: you type formulas in a list on the left and they draw at once on a big graph on the right.

It keeps Shape Shifter's own theme and style (the exercise-book look, fonts, header, light and dark mode). It does not copy Desmos's name, logo, colours or icons.

## Goals

Feature set "C", built in 3 stages. Each stage ships on its own, tested.

**Stage 1. Formulas**
- A list of formula rows. You can add, delete and show or hide each row. Each row gets its own curve colour.
- Explicit curves: `y = 2x^3 - sin(x)/x`, `f(x) = …`, or a bare expression of x (`x^2` means `y = x^2`).
- A clear error under a row when the formula cannot be read, for example "Missing closing bracket after 'sin(x'".
- It reuses the existing graph: zoom, pan, wheel, keys, Reset view, grid, labels and dark mode.

**Stage 2. Sliders and key points**
- Any letter that is not reserved becomes a slider automatically. `y = a·x^2 + k` makes sliders for a and k, with a default range of −10 to 10 and step 0.1. The min and max can be edited, and the value can be typed exactly, like the Simulation 1 number boxes.
- Definition rows: `a = 3` (a constant) and `g(x) = x^2 + 1` (a function you can use in other rows).
- Trace: hover, or tap on a phone, near a curve to see its (x, y).
- Sliders live in the saved state (value, min, max). They are shown under the first row that uses the letter. A row `a = 3` defines a instead, and then a has no slider. Constants can use each other (`b = 2a`), and a definition that uses itself, directly or through others, is an error.
- Key points for explicit curves that are on screen: zeros, highest and lowest points, and where two visible curves cross. They show as small dots, and you tap one to see its coordinates. They are also written as text under the row, for example "Zeros at x = −1, 1".

**On-screen keypad** (added 2026-12-10 at Vic's request, built with Stage 2)
- A "Keypad" button under the list shows a keypad.
- Keys: digits, `. + − × ÷ ^ ( ) = < >`, x, y, a, π, e, √, |a|, sin, cos, tan, ln, log, ←, →, ⌫ and ↵ (new row).
- Keys type into the formula box that last had focus, at the caret. They never steal focus.
- √ inserts `sqrt()` with the caret inside, and |a| inserts `||` with the caret inside.

**Stage 3. More kinds of graph**
- Implicit equations: `x^2 + y^2 = 25`, `x = y^2`, and any `F(x, y) = G(x, y)`.
- Inequalities: `y > x - 2`, `x^2 + y^2 <= 9`. The region is shaded. The boundary is dashed for `<` and `>`, and solid for `<=` and `>=`.
- Points: `(3, 4)`, or several `(1, 2), (3, 4)`.
- Tables: a row type with editable x | y cells, plotted as points.
- Parametric: `(cos(t), sin(t))` with an editable t range, 0 to 2π by default.
- Polar: `r = 1 + cos(θ)` (you can also type `theta`), with θ from 0 to 2π by default.

## Non-goals (not in this project)

- AI hints on this tab (Vic's decision).
- Statistics, regressions, lists of numbers, 3D, complex numbers.
- Symbolic algebra: no solving for x and no symbolic derivatives. Key points are found numerically.
- Domain limits like `{x > 0}`, a degrees mode (radians only), and slider "play" animation.
- Sharing links or accounts. Saving is local to the browser only.
- Undo and redo beyond what a text box does by itself, dragging rows to reorder them, and multi-letter variable names.

## Anti-goals (would make it a failure even if it works)

- **Running typed text as code.** There is no `eval` and no `new Function`. Formulas are read by our own parser and only ever calculated.
- **Looking like Desmos's product** (their name, logo, colours or icons).
- **Breaking what exists.** All 131 current tests must still pass. The two simulations, the activity, the knowledge checks and the hints must work as before.
- **Freezing the page.** Typing or dragging a slider must stay smooth on a phone.
- **A canvas-only experience.** A screen reader user must be able to enter formulas and hear what is plotted.

## Constraints

- No new libraries (`CLAUDE.md`). TypeScript strict, Vite vanilla, Vitest.
- Keep every aria attribute, the focus ring, and WCAG AA contrast (4.5:1 for text, 3:1 for graphics) in both themes.
- Use the existing theme tokens in `src/style.css`, and the index-card panels.
- Save in localStorage under `shape-shifter-graphlab-v1`, with validation: broken data gives a fresh start.
- Limits: at most 50 rows, and 200 characters per formula, so the page stays fast and the save stays small.
- Run `npm test` and `tsc` after every change. Vic commits; Claude does not commit.

## Approaches considered

1. **Our own formula reader on the existing graph code.** *Picked (Claude's call; Vic did not object).* It keeps the no-new-libraries rule, keeps one graph look and behaviour, and lets each stage ship on its own.
2. **A maths library (math.js) for reading formulas.** It is faster to build, but it breaks the no-new-libraries rule and adds about 170 KB.
3. **A separate graph engine for this tab.** It allows more freedom, but it duplicates zoom, pan and theme code, and the two graphs would drift apart.

## How it works

### Layout (own theme)

```
┌ header: Library · Transform a function · Slope of a curve · Graph Lab ─ ☾ ┐
│ Graph Lab  [Open sandbox]                                                  │
├──────────────────────────┬─────────────────────────────────────────────────┤
│ ┌ index card ──────────┐ │ ┌ index card ─────────────────────────────────┐ │
│ │ 1 ● y = a·x^2 + 1  ✕ │ │ │                                             │ │
│ │     a ━━●━━  [ 2  ]  │ │ │      graph (zoom, pan, trace, key points)   │ │
│ │ 2 ● x^2 + y^2 = 25 ✕ │ │ │                                             │ │
│ │ 3 ● y > x − 2      ✕ │ │ │                                             │ │
│ │ 4 ● (3, 4)         ✕ │ │ └─────────────────────────────────────────────┘ │
│ │ 5 ▦ table          ✕ │ │   [+] [−] [Reset view]  x from −10 to 10 …      │
│ │ [+ Formula] [+ Table]│ │                                                 │
│ │ [Clear all]          │ │                                                 │
│ └──────────────────────┘ │                                                 │
└──────────────────────────┴─────────────────────────────────────────────────┘
```

- **Wide screens:** the list is about 420 px wide on the left, and the graph fills the rest at full height.
- **Phones:** the graph is on top and the list underneath.
- **Look:** both panels are the existing index cards. The ● dot is the row's curve colour and works as a show/hide button.
- **Sliders:** one slider per letter, even when several rows use it. It sits under the first row that uses the letter. A row `a = 3` sets that slider's value.
- **What is saved:** the rows (text, hidden or shown, colour), slider values and ranges, table cells, and the t and θ ranges. The view (zoom and pan) is not saved.
- **First visit:** 3 example rows show what is possible (`y = a·sin(x)`, `x^2 + y^2 = 25`, `y < x`), with "Clear all" to start empty.

### Formula language

- **Numbers:** `3`, `0.5`, `.5`, and `2e3` is NOT read as scientific notation, because `e` is the constant.
- **Operators:** `+ - * / ^`, with brackets `( )` and `|…|` for absolute value. Unicode `· × − ÷ ²` are turned into the plain forms.
- **Implicit multiplication:** `2x`, `2(x+1)`, `x sin(x)`, `(x+1)(x-1)`, `3π`.
- **Functions:** sin, cos, tan, asin, acos, atan, sqrt, cbrt, abs, ln, log (base 10), exp, floor, ceil, round, sign, min, max.
- **Constants:** `pi` / `π`, `e`.
- **Reserved letters:**

  | Letter | Meaning |
  |---|---|
  | x, y | the axes |
  | t | parametric parameter |
  | r, θ (theta) | polar |
  | e | the constant |

  Every other single letter (a–z) is a slider variable.
- **Precedence:** `^` is right-associative and binds tighter than unary minus, so `-x^2` means `-(x^2)`.
- **Variables are single letters.** `ab` means `a·b`, like `2x`.
- **Calls and brackets:** `a(x+1)` is a function call only when `a` is defined as a function in some row. Otherwise it means `a·(x+1)`. Built-in names (`sin`, `log` and the rest) are always calls.
- **A reserved letter in the wrong place is an error with a reason.** For example `y = t` gives "t is only used in curves like (cos(t), sin(t))".

### Row kinds

A pure classifier decides the kind of each row from the parsed formula.

| Typed | Kind |
|---|---|
| `y = expr(x)`, `expr(x)`, `f(x) = expr` | explicit curve |
| `a = 3` | constant definition, which feeds a slider |
| `g(x) = …` | function definition: plotted, and usable in other rows as `g(...)` |
| `expr = expr` with x and y on both sides, or `x = expr(y)` | implicit curve |
| `<`, `>`, `<=`, `>=` | inequality |
| `(n, n)`, … | point(s) |
| `(expr(t), expr(t))` | parametric |
| `r = expr(θ)` | polar |
| table row | points from cells |

### Files

| File | Job |
|---|---|
| `src/lab/parse.ts` | Text to tokens to AST, with errors that give the position. Pure. |
| `src/lab/evaluate.ts` | AST to a calculating function `(vars) => number`. Pure, never eval. |
| `src/lab/classify.ts` | Row kind, free variables and definitions. Pure. |
| `src/lab/plot.ts` | Marching squares for implicit curves, inequality shading masks, and parametric and polar sampling. Pure maths; returns line segments and shapes to draw. |
| `src/lab/keypoints.ts` | Zeros, extrema and intersections, by sampling on screen plus bisection or golden-section search. Pure. |
| `src/lab/store.ts` | Load and save with validation. Pure. |
| `src/lab/ui.ts` | The list panel, sliders, tables, trace and the text descriptions. DOM. |

**Changes to existing files:**
- `src/graph.ts` gets one optional drawing hook so Graph Lab can draw segments, shaded regions and points with the same mapping. Existing calls do not change.
- `src/main.ts` gets a 4th view `#lab`, a nav link and a Library card ("Graph Lab", label "Open sandbox", topic "graph anything you can type").
- `src/style.css` gets the lab layout and a 6-colour curve palette that passes 3:1 against the canvas in both themes.

### Performance budgets

- **Explicit curves:** one sample per pixel column, as now.
- **Implicit curves and shading:** a grid of about 4 px cells, so about 40,000 calculations on a 800 px square graph. While a slider or the view is moving, it uses 8 px cells for speed, then redraws sharp at rest.
- **Key points:** worked out on release, not on every frame of a drag.

### Accessibility

- Each formula box has the label "Formula 3", and its error is linked with `aria-describedby`.
- The colour dot is a button ("Show formula 3" or "Hide formula 3") with `aria-pressed`.
- Sliders use the existing pattern: `aria-valuetext` and an exact number box.
- Keyboard: Enter adds a row below. Backspace in an empty row deletes it and moves focus up.
- The canvas has `role="img"` and a live text summary of what is plotted. Key points are written as text under each row, so a screen reader user gets the same information as the dots.
- Trace is mouse or touch only. The text key points cover it for keyboard users.

### Testing

**Unit tests:**
- parse: precedence, implicit multiplication, unicode, errors and positions.
- evaluate: values, and NaN outside a function's domain.
- classify: each row kind.
- plot: the circle points from marching squares lie within a tolerance of radius 5, and shading is on the right side.
- keypoints: zeros of `x^2-1`, the extremum of `x^2`, the crossings of `x` and `x^2`.
- store: round trip and broken data.

**Browser check:** a scratch Playwright script, not added to package.json, at 1920×1080 and on a phone, in light and dark.

## Left to the builder

- Exact curve colours (must pass the contrast check) and exact error wording.
- The marching squares cell size, within the budget above.
- The finer split inside `ui.ts` if it grows past about 400 lines.

## Delivery

1. Stage 1, shipped and tested.
2. Stage 2, the same.
3. Stage 3, the same.

After each stage: the README gets updated (features and test count), and Vic gets the git commands.
