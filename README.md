# Shape Shifter Math

An interactive maths simulator that shows how a graph stretches, flips and shifts when you change its numbers. A Gemini tutor gives short hints based on what is on the screen.

**Live demo:** https://shape-shifter-math.vercel.app

Built for PromptWars x 7Blocks.

## Chosen vertical

Student / practical learning simulator.

## Problem

Many high school students learn rules such as "minus c moves the graph right" by heart. They pass the test, but they do not see why the rule works. A textbook shows one fixed picture, so the student never sees the graph move while the number changes.

## Approach and logic

The student works with one formula, `y = a·f(b(x − c)) + d`. They pick `f` (x², sin x or |x|) and move four sliders. The graph changes while they drag, so cause and effect are easy to see.

The app has three ideas behind it.

1. **Pure maths in `src/maths.ts`.** This file has no page code in it. It builds the transformed function, writes the equation as text (for example `y = 2(x − 1)² + 3`) and describes the graph in words. Because it is pure, it is easy to test.
2. **Canvas drawing in `src/graph.ts`.** I draw the grid, the axes and the curves by hand on an HTML canvas. The original `f` is a dashed grey line and the transformed graph is a bold purple line, so the student can compare the two.
3. **A context-aware Gemini tutor in `api/hint.ts`.** When the student presses Hint, the server sends Gemini the chosen function, the current values of a, b, c and d, and a `wrongAnswers` count. Gemini then explains what those exact values do to the graph. After 2 wrong answers, the prompt asks Gemini to be more direct because the student is stuck.

## How it works

```
Browser                                    Vercel
┌──────────────────────────────┐          ┌───────────────────────────┐
│ sliders.ts   a, b, c, d       │          │ api/hint.ts               │
│      │ values                 │  POST    │  1. check method + input  │
│      ▼                        │ ───────▶ │  2. ask Gemini (10 s max) │
│ maths.ts     y = a·f(...) + d │ numbers  │  3. if it fails, build a  │
│      │                        │  only    │     hint from the values  │
│      ▼                        │ ◀─────── │                           │
│ graph.ts     draws on canvas  │  {text,  │  GEMINI_API_KEY lives     │
│ main.ts      wires it up      │  source} │  only here                │
└──────────────────────────────┘          └───────────────────────────┘
```

- **Sliders (`src/sliders.ts`).** These build the four range inputs. The ranges are a from −3 to 3, b from 0.25 to 3, and c and d from −5 to 5, all in steps of 0.25.
- **Graph (`src/graph.ts`).** This maps maths coordinates (−10 to 10 on both axes) to canvas pixels. It works out one point for every pixel column and stays sharp on phone screens.
- **Hint API (`api/hint.ts`).** This is a Vercel serverless function. It is the only part that talks to Gemini.

`src/main.ts` connects the three parts and redraws the page when something changes.

## Security

- **The key stays on the server.** `GEMINI_API_KEY` is only read inside `api/hint.ts`. The browser never sees it. Also, `.env` is in `.gitignore`. Error logs show the error text but never the key.
- **Input validation.** The server only accepts POST. It checks that `f` is one of the three known names and that every number is finite and inside its slider range. `wrongAnswers` must be a whole number from 0 to 20. A request body longer than 300 characters is rejected. Bad input gets a 400 response and never reaches Gemini.
- **A bug the tests found.** At first I checked the function name with `f in FUNCTION_LABELS`. A test showed that `"toString"` passed because `in` also finds names that every JavaScript object inherits. I changed it to `Object.hasOwn`, which only accepts the three real names.
- **No prompt injection.** The student cannot type anything that goes into the prompt. Only validated numbers and one of three fixed function names reach Gemini, so there is no free text to carry hidden instructions.
- **Fallback hint.** If Gemini fails, times out or returns nothing, the server builds a hint from simple rules instead, for example "c = 1 moves it 1 to the right." The Gemini reply is also cut to 300 characters and any `$` signs are removed.

## Accessibility

- Every slider has `aria-valuetext`, so a screen reader says "a equals minus 1.5" instead of a bare number.
- After each change, an `aria-live` region describes the graph in words, for example "y = −1.5(x − 1)² + 3. Highest point at (1, 3). Opens downward." It updates when the student lets go of a slider, not on every pixel of a drag, so the screen reader does not talk without stopping. The text is visible too because sighted students can also learn from it.
- The canvas has `role="img"` and a label that points to this description.
- The hint area is also an `aria-live` region, so new hints are read out.
- Keyboard users see a clear 3px blue focus ring (`:focus-visible`).
- I checked colour contrast with the WCAG formula. The purple curve is 5.38:1 and the dashed line and axis labels are 4.83:1. The focus ring is 5.17:1 on a light background and 3.62:1 on a dark one. All of these pass the 3:1 rule for graphics. The dashed line first used a lighter grey that only reached 2.54:1, so I made it darker.

## Testing

```
npm test
```

This runs 24 tests with Vitest. They live in `tests/`, not in `api/`, because Vercel would turn every file in `api/` into a serverless function.

- `tests/maths.test.ts` checks the transform maths. For example, a = 2, c = 1 and d = 3 put the lowest point of x² at (1, 3). It also checks the equation text in 5 cases.
- `tests/hint.test.ts` checks the wrong method (405), bad input (400), each kind of invalid value and the fallback hint text.

None of the tests call Gemini, so they are fast and do not need a key.

## Efficiency

- There is one Gemini call per press of the Hint button. Moving the sliders never calls Gemini.
- The server waits at most 10 seconds for Gemini. After that it sends the fallback hint, so the student is never left waiting.
- The model is `gemini-3.5-flash-lite`, which is a small and fast model.
- The simulator works without AI. The graph, the equation and the description are all computed in the browser. If the hint server cannot be reached at all, the page shows a short offline message and everything else keeps working.

## Assumptions

- The audience is high school students who already know what x², sin x and |x| look like.
- The graph shows −10 to 10 on both axes. That is enough to see every shape the sliders can make.
- b only goes from 0.25 to 3. A negative b would flip the graph sideways. I decided to leave that out to keep the first lesson simple.
- `wrongAnswers` comes from a quiz that is not built yet. For now the page always sends 0, so the "more direct after 2 wrong answers" rule is ready on the server but is not triggered from the page yet.
- Gemini can make mistakes. For this reason the system prompt tells it to use only the values it is given, to write at most 2 short sentences and to never give a final answer.

## Run locally

You need Node.js and a Gemini API key from Google AI Studio.

```
npm install
```

Create a file called `.env` in the project folder.

```
GEMINI_API_KEY=your_key_here
```

Install the Vercel CLI and start the app.

```
npm i -g vercel
vercel dev
```

Open http://localhost:3000. Use `vercel dev`, not `npm run dev`, because `npm run dev` only serves the page and does not run `api/hint.ts`.

## Stack

TypeScript, Vite, HTML Canvas, Gemini through `@google/genai`, Vercel serverless functions and Vitest.
