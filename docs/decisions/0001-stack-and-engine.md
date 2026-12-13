# 0001. Stack and maths engine

Status: accepted (ticket S-2)

## Context

The Explorer must parse a function of x, differentiate it, find tangent lines and plot both curves. The repo already has a Vite and TypeScript app with Canvas 2D graphs, Vitest tests and a hand written parser in `src/lab/`.

Two briefs exist. The Implementation Brief in the project settings is the MVP brief and limits the first release to functions and derivatives. The local `docs/local/PROJECT_INSTRUCTIONS.md` is the long term vision. The Implementation Brief governs the MVP. The vision document governs direction, accessibility (section 9) and the content schema (section 7.4).

## Decision

* Keep the current stack: Vite, TypeScript, Canvas 2D, Vitest. React or Next.js is not needed for the MVP.
* Do not add math.js. Build the engine on the parser we already have.
* Reuse `src/lab/parse.ts` (text to tree, never runs text as code) and `src/lab/evaluate.ts` (tree to number).
* Write the missing engine pieces ourselves in `src/engine/`: a `parseFunction` wrapper, a symbolic `derivative`, a small `simplify`, and `tangentAt`.

## Alternatives

* math.js: parses, differentiates and simplifies out of the box, but adds a large dependency, a second parser that must be locked down, and breaks the "no new libraries" rule in CLAUDE.md.
* React or Next.js: useful later for lessons, but a rewrite now would delay the core experience and does not help the maths.
* Numerical differentiation only: simple, but the brief forbids silently replacing an exact derivative with an approximation.

## Consequences

* We own the derivative rules and must test them (see the acceptance test ticket). Rules for constant, sum, difference, constant multiple, power, product, quotient, chain rule, sin, cos, tan, exp, ln, sqrt.
* Anything we cannot differentiate returns a clear error. A numerical value may be used only if the UI labels it approximate.
* The engine stays pure TypeScript with no DOM, so it can be tested alone and reused by a future tutor.

## What exists today

Parser supports: numbers, variables a to z and theta, constants pi and e, `+ - * / ^`, unary minus, implicit multiplication, parentheses, `|x|`, and the built-ins sin, cos, tan, asin, acos, atan, sqrt, cbrt, abs, ln, log, exp, floor, ceil, round, sign, min, max. It also parses relations (`=`, `<`, `>`, `<=`, `>=`). The evaluator returns NaN outside a domain, which the graph draws as a gap.

## Gaps for the derivative explorer

* `parseFunction`: one variable x only, relations rejected, friendly error messages.
* `derivative`: symbolic differentiation on the tree, with readable text.
* `simplify`: tidy output such as `2x` instead of `2 * x ^ 1`.
* `tangentAt`: tangent line, plus honest answers at corners, poles and vertical tangents.
