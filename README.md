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
Browser                                     Vercel
┌───────────────────────────────┐          ┌────────────────────────────┐
│ sliders.ts   a, b, c, d       │          │ api/hint.ts                │
│      │ values                 │  POST    │  1. check method + input   │
│      ▼                        │ ───────▶ │     (and target, if sent)  │
│ maths.ts     y = a·f(...) + d │ numbers  │  2. ask Gemini (10 s max)  │
│      │                        │  only    │  3. if it fails, build a   │
│      ▼                        │ ◀─────── │     hint from simple rules │
│ graph.ts     draws on canvas  │  {text,  │                            │
│ quiz.ts      5 target curves, │  source} │  GEMINI_API_KEY lives      │
│              score, progress  │          │  only here                 │
│ main.ts      wires it up      │          │                            │
└───────────────────────────────┘          └────────────────────────────┘
```

- **Sliders (`src/sliders.ts`).** These build the four range inputs. The ranges are a from −3 to 3, b from 0.25 to 3, and c and d from −5 to 5, all in steps of 0.25.
- **Graph (`src/graph.ts`).** This maps maths coordinates (−10 to 10 on both axes) to canvas pixels. It works out one point for every pixel column and stays sharp on phone screens.
- **Activity (`src/quiz.ts`).** This is a guided "match the graph" activity with 5 questions. Each question draws a target curve as an orange dashed line, and the student moves the sliders until their curve sits on it. When they press Check, the app compares the two curves at many points instead of comparing the slider values. This matters because different values can draw the same curve (for example 2·(0.5x)² is the same as 0.5x²). A correct answer gives 3 points on the first try, 2 after one wrong answer and 1 after that. The app counts wrong answers for each question and saves progress and score in localStorage, so a student can close the page and continue later. The target is also described in words, so screen reader users can solve it too.
  - **Question navigation.** The student does not have to go in order. Previous and Next buttons move one question at a time and stop at question 1 and question 5. A row of 5 numbered buttons jumps straight to any question. A finished question turns green and shows a tick, so colour is not the only sign. The current question has a purple ring. Each numbered button has a screen reader label such as "Question 3, Flip it and lift it, done". At the ends, Previous and Next use `aria-disabled` instead of `disabled` because a disabled button would drop keyboard focus. Moving between questions keeps the score and the wrong answer counts, and the current question is saved too.
  - **Progress bar.** A bar at the top of the card fills up as questions are solved. It uses `role="progressbar"`, so a screen reader reads it as "2 of 5 questions done". A score badge sits next to the title.
  - **Feedback.** When the student presses Check, the card glows green for a right answer or red for a wrong one. The words "Correct!" or "Not yet." say the same thing, and the glow is turned off for people who ask for less motion.
- **Hint API (`api/hint.ts`).** This is a Vercel serverless function. It is the only part that talks to Gemini.
  - In free play, the page sends the function, the four values and `wrongAnswers`. Gemini explains what those values do to the graph.
  - During the activity, the page also sends an optional `target` object with the target's function and values. The server checks it with the same rules as the current values, and its function must be the same one the student is using. Gemini then compares the two graphs and points the student to ONE slider and a direction to move it, without giving the exact number. After 2 wrong answers on a question, it is more direct.
  - Gemini knows the target values, so it could give the answer away by mistake. For this reason the server checks each reply. If the reply writes out a target value, such as "set c to 2", the server throws the reply away and sends the fallback hint.
  - The fallback hint follows the same idea with simple rules. It first checks whether the curves already match. If they do not, it picks one slider in a fixed order (left or right, then up or down, then the flip, then the height, then the width) and says which way to move it. A stuck student is also told whether the change is small or big.

`src/main.ts` connects these parts and redraws the page when something changes.

## Security

- **The key stays on the server.** `GEMINI_API_KEY` is only read inside `api/hint.ts`. The browser never sees it. Also, `.env` is in `.gitignore`. Error logs show the error text but never the key.
- **Input validation.** The server only accepts POST. It checks that `f` is one of the three known names and that every number is finite and inside its slider range. `wrongAnswers` must be a whole number from 0 to 20. A request body longer than 300 characters is rejected. Bad input gets a 400 response and never reaches Gemini.
- **Target validation.** During the activity the page can send an optional `target` object. The server checks it with the same rules as the current values. Its `f` must be one of the three known names and each number must be finite and inside its slider range. Its `f` must also match the current `f` because the activity locks the function. A target that is `null`, text, a number or a list is rejected. A bad target gets a 400 response, just like other bad input.
- **A bug the tests found.** At first I checked the function name with `f in FUNCTION_LABELS`. A test showed that `"toString"` passed because `in` also finds names that every JavaScript object inherits. I changed it to `Object.hasOwn`, which only accepts the three real names.
- **No prompt injection.** The student cannot type anything that goes into the prompt. Only validated numbers and one of three fixed function names reach Gemini, so there is no free text to carry hidden instructions.
- **Leak guard.** During the activity Gemini knows the target values, so it could give the answer away by mistake. The server checks every reply before sending it. If the reply writes out a target value for a slider that is still wrong, such as "c = 2" or "set c to 2", the server throws the reply away and sends the fallback hint instead. The check only matches the exact number, so "c to 25" or "c to 2.5" does not count as the answer "2". A test found a bug in my first version, which missed "c = 2." at the end of a sentence. I fixed the pattern so a full stop after the number still counts.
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

This runs 82 tests with Vitest. They live in `tests/`, not in `api/`. The reason is that Vercel would turn every file in `api/` into a serverless function.

- `tests/maths.test.ts` checks the transform maths. For example, a = 2, c = 1 and d = 3 put the lowest point of x² at (1, 3). It also checks the equation text in 5 cases.
- `tests/hint.test.ts` checks the wrong method (405), bad input (400), each kind of invalid value and the fallback hint text. It also checks the target object, the target-aware fallback hints and the check that stops Gemini from giving away a target value.
- `tests/quiz.test.ts` checks the answer checking in the activity. It also checks the points, the score and saving progress in localStorage. Other tests cover the question navigation. They check jumping to a question, Previous and Next stopping at the first and last question, and the done or not done labels.
- `tests/hints.test.ts` checks when the page calls the AI. It covers the cache, the 3 second cooldown and the automatic hint after the 2nd wrong answer. A fake server counts the calls and a fake clock moves time forward.
- `tests/theme.test.ts` checks the saved light or dark choice. A saved choice wins over the device setting, and a broken or blocked storage falls back to the device.

None of the tests call Gemini, so they are fast and do not need a key.

## Efficiency

- **When the AI is called.** The page calls `/api/hint` in only two cases. The first is when the student presses Hint. The second is once by itself, right after the 2nd wrong Check on a question. That is when a student is most likely stuck. Moving the sliders, changing f or moving to another question never calls the AI.
- **Cache.** The page keeps the last reply together with the exact values and target it was made for. If the student presses Hint again and nothing has changed, the page shows that reply again with no API call. Offline replies are not kept, so the next press can try the server again.
- **Cooldown.** After each call the Hint button rests for 3 seconds. It uses `aria-disabled` instead of `disabled` so keyboard focus stays on it. This stops a student from sending many calls by pressing the button again and again.
- **Old hints stay.** When the values change, the hint is not removed. It fades to a muted colour that still passes the contrast check, and a note says "Values changed. Ask again for a new tip." This costs no API call.
- **Short replies.** The system instruction asks Gemini for at most 2 sentences and 35 words, focused on the one most useful change. Short replies are faster and cheaper, and they are easier for a student to read.
- The server waits at most 10 seconds for Gemini. After that it sends the fallback hint, so the student is never left waiting.
- The model is `gemini-3.5-flash-lite`, which is a small and fast model.
- The simulator works without AI. The graph, the equation and the description are all computed in the browser. If the hint server cannot be reached at all, the page shows a short offline message and everything else keeps working.

## Assumptions

- The audience is high school students who already know what x², sin x and |x| look like.
- The graph shows −10 to 10 on both axes. That is enough to see every shape the sliders can make.
- b only goes from 0.25 to 3. A negative b would flip the graph sideways. I decided to leave that out to keep the first lesson simple.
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
