# Limitations of the Explorer

This page lists what the Explorer cannot do yet. Each item names the file and the rule behind it.

## Supported syntax

File: `src/lab/parse.ts`, used through `src/engine/expression.ts`.

* The only variable is x. A prefix such as `f(x) =` or `y =` is accepted.
* Operators: plus, minus, times, divide and power with `^`. Parentheses work. Writing `3x` means 3 times x.
* Names: pi and e.
* Functions: sin, cos, tan, exp, log, sqrt, abs and cbrt.
* Anything else gives a plain message, for example "Unknown name y. Use x as the variable."

## Derivatives

File: `src/engine/derivative.ts`.

* The derivative is exact, not a numerical guess. It is built from the sum, product, quotient, power and chain rules.
* A function the engine cannot differentiate returns a message that names it. No approximate answer is shown in its place.
* abs(x) has the derivative x/abs(x), which is undefined at 0.

## Tangent lines, corners and vertical tangents

File: `src/engine/tangent.ts`. The tangent is found by comparing slopes on both sides of the point.

* STEP_A is 1e-6 and STEP_B is 1e-8. Both are scaled by the larger of 1 and the size of x.
* AGREE is 0.01. Slopes on the two sides count as equal when they differ by less than 1 percent (of at least 1).
* GROWTH_RATIO is 3 and GROWTH_MIN is 100. A slope that grows by that much when the step shrinks is treated as vertical.
* If the two sides do not agree, the point is a corner and no tangent is drawn.
* A fraction exponent p/q with q odd (3 to 15) has real values for negative x, so x^(1/3) is -2 at -8 (`oddRoot` in `src/lab/evaluate.ts`, MAX_ROOT = 15). The fraction must be written as a divide of two whole numbers, such as x^(1/3). A decimal such as x^0.3333 or an even q such as x^(1/2) stays undefined for negative x. cbrt(x) is also available.

## Explanations

File: `src/engine/explain.ts`.

* ZERO_TOLERANCE is 1e-9. A slope smaller than this is called zero.
* A zero slope is described as a flat point, not always a maximum or minimum.

## Sampling and poles

File: `src/graph.ts`.

* Each curve is sampled once per pixel column. Where two neighbours change sign, or one is undefined, the interval is halved up to MAX_BISECT = 8 times. A pole there makes the value grow, a zero crossing makes it shrink, and no line is drawn across a pole. The curve also runs up to the edge of its domain, so sqrt(x) starts at 0.
* All extra evaluations of one curve share a budget of EXTRA_EVALS_MAX = 1200 per frame. When it is used up, a sign change is joined as before.
* A pole that sits between two columns whose values keep the same sign, such as 1/x^2, is still joined. The line there is almost straight up, so the picture is close to right, but the tip is cut. A very narrow spike can also fall between two columns (`curveSegments`, `polesBetween`).
* A pole is detected when the sign flips and the jump is taller than the canvas (`poleBetween`), or when halving shows the value growing.
* Steep tangent lines are cut to three canvas heights above and below the canvas (`lineSegment`).

## Zoom and the point

Files: `src/graph.ts` and `src/explorer/pointer.ts`.

* Zoom runs from x between −1 and 1 (MIN_HALF = 1) to x between −100 and 100 (MAX_HALF = 100).
* The selected point never goes beyond x = 100 or below x = −100 (X_LIMIT = 100).

## Testing

* There is no real DOM test. jsdom, happy-dom and Playwright are not installed. The journey is tested through pure parts in `tests/explorer-journey.test.ts`, and the page wiring is checked by hand.
* Nothing has been tested on a real phone.

## Integration

Files: `src/engine/integrate.ts` and `src/explorer/integration.ts`.

* A Riemann sum is always shown as approximate. It uses 1 to 1000 equal rectangles (MAX_N = 1000) and needs a smaller than b.
* An exact value is shown only when an antiderivative is known: polynomials (also products that expand to one), and sin, cos or exp of a linear argument such as 2x + 1, plus sums and constant multiples of those. Anything else shows only the approximation.
* If f is not finite at a sample point inside [a, b], a message is shown and no number. Before summing, `findPole` in `src/engine/poles.ts` scans [a, b] at SCAN_COLUMNS = 400 points and halves every sign change up to MAX_BISECT = 8 times. A pole gives the message "f has a pole near x = ..." and no sum. A same sign spike between two scan points, such as 1/x^2 over a pole, is not detected.
* Improper integrals are not supported.

## Learn view

Files: `src/explorer/learn.ts` and `src/content/concepts/derivative.ts`.

* Only the derivative lesson exists. The practice step asks all 5 exercises in order (`src/explorer/practice.ts`): 2 tries each (MAX_TRIES = 2), the hint from the content after the first wrong try, the answer after the second, and a score of right answers on the first try. Progress is not saved between visits. An exercise with no slope, such as abs(x) at 0, is answered with the No slope here button, and every number is wrong.
* The lesson has its own graph and state. It does not change the Explorer.
* An answer can be a number or a constant expression such as 1/2, -3/4, 2/4, sqrt(2)/2 or cos(pi/4). It is read with the site's own parser (`parseAnswer` in `src/explorer/learn.ts`) and is never run as code. An answer with x or any letter gets a message.
* The slope is accepted within 1e-6 (ANSWER_TOLERANCE, relative, at least 1e-6). A plain decimal with at least 3 places (MIN_ROUNDED_DECIMALS) is also accepted when it equals the slope rounded to that many places, so 0.707 is accepted for 0.7071. A decimal with fewer places must match the slope closely.

## Lessons (Learn)

* Learn lists every concept in `src/content/index.ts` in a lesson picker. Two lessons exist: The derivative and Area under a curve (Riemann sums). A lesson is either a slope lesson (`function-and-derivative` visualisation) or an area lesson (`riemann-sum` visualisation); the step rendering code is the same for both.
* Area practice answers are checked by `riemannSum` (for a sum) or the exact antiderivative (for an exact area), never by a stored string. If no antiderivative is known, an exact area exercise cannot be answered, so content must only ask for one where it is known (a test checks this).
* The Riemann lesson graph shows the rectangles fixed by the lesson (a, b, n and the rule). To change them, open the Integration view. Progress is not saved between visits.

## Secant line

* The secant (`secantAt` in `src/engine/secant.ts`) uses only f, so the exact f′(x) is never replaced by it. The secant slope is always labelled approximate and f′(x) exact.
* h runs from 2 down to 0.001 (H_MAX, H_MIN) on a log scale. h is positive in the Explorer; `secantAt` itself also accepts a negative h.
* If f has no value at x or at x + h, there is no secant line, and the reason is shown. The secant is dotted and the point at x + h is a ring, so it differs from the dashed tangent by pattern, not colour.
* Not checked: the secant on a phone, and the secant announced by a screen reader (the slider has a text value, the readout is not in the live region).

## Compare with g(x)

* One optional second function g. It has its own store (`src/explorer/compare.ts`), so typing in g never re-derives f, and moving the point only evaluates values. An empty g box hides every g part. Invalid g text keeps the last valid g and shows the error.
* On the graphs g uses long dashes and a triangle marker (f is solid with a round point, f′ has a square marker), so it differs by pattern and shape, not only colour. g and g′ reuse the existing theme colours, so the contrast tests still cover them.
* The sentence compares f′ and g′ at the selected x. Slopes within 1e-9 (relative) count as the same. With mixed signs it says which one is rising, falling or flat, and with equal signs which is faster by size. Parameter sliders and the secant apply to f only.
* The g box is not part of the screen reader live summary. Not checked: phone layout.

## Second derivative

* f″ (`src/explorer/second.ts`) is the exact derivative of the exact f′, using the same `derivative` function twice. It is never a numerical second difference. It is computed once for each f′ tree and remembered, so moving the point only evaluates it.
* "f″ = 0" is decided by a tolerance of 1e-9 (ZERO). To say whether a zero is an inflection point, f″ is looked at 0.001 (relative, at least 0.001) to each side of x. This only picks the sentence; it is not used for any value shown. If f″ is 0 on both sides, or one side has no value, the text says only that a change of sign is needed.
* Only the second derivative exists; no third or higher. It is not part of the screen reader live summary (the graph label includes the explanation). Not checked: phone layout of the third graph.

## Share link

* The Explorer address looks like `#explorer?f=x%5E2&x=3`. It can also hold `g`, `cx`, `cy`, `half` (the view), `sec` (the secant step, 0 to 1) and `d2=1` (f″ shown). Nothing else is written, and unknown keys are ignored. A bare `#f=x%5E2&x=3` is also read, and becomes `#explorer?...`.
* A value that does not parse or is out of range is left out, so the default stays (no error popup). x is clamped to ±100, the view must be inside the zoom and pan limits, functions are at most 200 characters and must parse with the normal parser, so code is never run.
* The address is written with `history.replaceState` at most 3 times a second (333 ms), so Back is not filled. A link lacking g, sec or d2 switches those off. The Learn view, the simulations and the parameter sliders are not stored: a link made with the sliders open carries the final function text instead.
* Not checked: copy and paste in other browsers, and very long links in chat apps.

## Key points

* The Key points toggle (off by default) marks x-intercepts, maxima, minima, flat points and inflection points that are inside the visible x range (`src/engine/keypoints.ts`). They are found by sampling 800 columns, then bisection (60 halvings) on a sign change, so they are numerical (about 1e-12 for a crossing), not symbolic. Points outside the view are not listed.
* A root of f′ is a maximum or minimum only where f′ changes sign. Where f′ touches 0 without changing sign (x^3 at 0) it is a flat point. A root of f″ is an inflection point only where f″ changes sign (so x^4 at 0 has none).
* A root where the function touches 0 without crossing is found by a ternary search on |g| and counted when |g| < 1e-9 (relative). A near miss such as x^2 + 0.001 has no root. Two roots closer than one sample column apart (0.025 for a 20 wide view) can be missed or merged. A sign change next to a pole is not a root, and an undefined stretch (sqrt for x < 0) has none.
* x-intercepts are listed, the y-intercept is not. Not checked: label overlap when points are very close, phone layout.

## How we got f′ (rule steps)

* `derivationSteps` in `src/engine/steps.ts` names the rule used for each part (power, product, quotient, chain, sum, constant multiple, known derivative, exponential, general power). It does not change `derivative`. Each step carries its own pieces put back together, and tests check they equal the exact derivative at 20 points.
* At most 30 steps are shown (MAX_STEPS). Steps are worked out only when the panel is open and f changes. Steps are not simplified perfectly (for example 3x^(3 − 1) before 3x²). Not checked: screen reader reading of the list, phone layout.

## Maths notation

* `src/engine/notation.ts` turns the expression tree into readable maths: `<sup>` for powers on the page, superscript characters in the plain text for screen readers, `−`, `√`, `π`, and no times sign where the meaning stays clear (3x, 2π). Everything is escaped and the only tag written is `sup`.
* Fractions are written with a slash, not stacked. A power that is not a whole number shows as `x^(1/3)` in plain text. The formatter does not reorder or simplify; it follows the typed tree and adds brackets where the meaning needs them.
* The parser text under the derivative ("Plain text to copy") stays in parser notation. The area lesson and the Integration view still use the older string formatter.

## Limits

* "Explore a limit" (`src/engine/limits.ts`) estimates each one sided limit numerically from h = 0.1 down to 0.000001 (scaled by max(1, |a|)). It is not a symbolic limit or a proof, so every result says "about".
* "Grows without bound" means at least 3 times bigger at each of the last two steps and above 100 (the growth rule of the tangent engine). Slow growth such as ln(x) at 0 is reported as "does not settle", not as infinity. A function that oscillates faster than the samples could in theory be judged settled.
* The two sides, and f(a), count as equal within 0.001 relative (AGREE). Very steep or cancelling expressions can lose precision. a is limited to ±100. The limit setting is not stored in the share link. Not checked: screen reader, phone.

## Taylor polynomial

* `src/engine/taylor.ts` builds degrees 0 to 8 from exact repeated differentiation. If a derivative has no value at a (sqrt(x), abs(x) at 0) it is refused with a message. Very long derivatives (more than 1,000,000 characters, for example tan(x) above degree 6) are refused too, so the page does not freeze.
* The centre a is the point that was selected when the toggle was turned on (or when "Use the selected point as centre a" is pressed), so moving the point afterwards shows the error |f(x) − Tₙ(x)| away from a. Radius of convergence is not computed. The setting is not stored in the share link.
* Coefficients are shown as fractions only when they match one exactly (1e-12), otherwise as rounded decimals. Not checked: phone, screen reader.

## Area function A(x)

* The Integration view draws A(x), the area from the lower bound a to x, computed numerically (adaptive Simpson, 800 cells over the visible range). It is an approximation, not an antiderivative. Tests: within 1e-4 of x², sin(x) and ln(x) on [−5, 5].
* A stops where f has no value or a pole (same pole check as the graphs and the Riemann sum), or where the area grows past 100,000,000 or does not settle. A pole too narrow to be sampled can still be missed.
* The slope of A is a central difference, so it matches f(x) to about 3 decimals, and is less exact at a corner or an edge. The x on A has its own slider (step 0.1). Not checked: phone, screen reader.

## Play, pause and reset

* Play moves the selected x from left to right across the visible range (20, 10 or 5 seconds) and starts again at the left edge. With reduced motion it jumps 20 times per width, every 0.8 s. It skips x where f has no value. At a corner there is no tangent, as with a manual move.
* The screen reader announcement is silent while playing and reads the result on pause. It pauses on drag, keyboard move, typed x, hidden tab or leaving the view. "Reset point" puts x back to where it was before the first Play. The secant has no animation of its own (S-32 uses a slider). Not checked: phone, screen reader, a real reduced motion setting.

## My experiments

* Saved in this browser only (localStorage), at most 50. An entry holds the same text as a share link: f, g, x, view and the toggles (secant, f'', key points, Taylor degree and centre, limit point). Template sliders are not stored, only the function they produced. f, f' and the tangent are computed again on open.
* If the browser blocks storage the list lasts until the page closes, with a message. Entries that cannot be read are skipped with a message and are dropped at the next save. Not checked: a real private window, phone, screen reader.

## Lesson progress

* A lesson counts as finished when its practice round is finished, with any score (a round of revealed answers counts, as 0). The best score is kept. Stored in this browser only.
* Only prerequisites that are lessons here are suggested (derivative before Riemann sums). Topics such as "functions" or "slope" have no lesson. The learner can always continue.

## Limits lesson

* Exercise answers come from the numerical limit estimate, rounded to 6 decimals, so the lesson says "about". "No limit here" is right when the sides disagree or the values grow without bound.
* The lesson graph uses a fixed view around a, with one marker 0.5 away on each side. The step by step walk is in the Explorer limit mode. The derivative lesson now names limits as a prerequisite, so Learn suggests it, and limits is the first lesson in the list.

## Optimisation lesson

* Exercise answers come from `src/engine/optimum.ts`: turning points where f' changes sign (sampled, then bisected), with the domain ends checked. If an end beats every turning point there is no answer. A very narrow peak between samples could be missed.
* The graph window has its own y scale so the box volume fits (`halfY` in the view). Other graphs still use one scale for both axes. The turning points are not marked on the practice step.
* Tangent line text now treats a slope below 1e-12 as 0, so a flat top reads "y = 592.593".

## Domain and asymptotes

* Explorer only. `src/engine/domain.ts` samples 800 points over the visible range: shaded bands where f has no value, a dashed line where one side grows without bound, and dashed horizontal lines when f agrees at |x| = 1e4, 31623, 1e5 and 1e6.
* A hole between two samples cannot be seen. A slowly growing edge such as ln(x) at 0 gets the band but no vertical line (the growth rule of the limit engine does not fire). A very narrow pole can be missed. Oblique asymptotes are not drawn. A horizontal asymptote approached very slowly is left out.
