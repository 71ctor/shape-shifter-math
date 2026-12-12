# Morning review guide (overnight stack)

Nothing is merged. All PRs are open. Merge from the bottom of the stack up.

## Before you merge

I did a trial merge of PR 1 to 47 into main in number order on this PC. No conflicts. The build passed. One test failed (x^(1/3) for negative x, from PR 11 against PR 25). PR 48 fixes it: 854 of 854 tests pass.

Test the whole app once on the top branch:

```powershell
git fetch origin; git checkout s-47-domain; git pull; npm install; npm run dev
```

## First hand test (the cases from the brief)

1. Explorer, type x^2. The derivative shows 2x. At x = 1 the tangent is y = 2x − 1.
2. Type sin(x). The derivative shows cos(x). At x = 0 the slope is 1.
3. Type 3*x^2-2*x+1. The derivative shows 6x − 2. At x = 1 the slope is 4 and the tangent touches the curve.

## Every PR, in merge order

| PR | Ticket | Base | Tests after it | What changed | Check by hand |
| --- | --- | --- | --- | --- | --- |
| [1](https://github.com/71ctor/shape-shifter-math/pull/1) | none | main | not run | Linear ticket workflow guide (docs only). | Open the file. Check it matches how you want to work. |
| [2](https://github.com/71ctor/shape-shifter-math/pull/2) | S-2 | main | 225 | Decision record: stack and maths engine. | Read the decision page. Agree or comment. |
| [3](https://github.com/71ctor/shape-shifter-math/pull/3) | S-3 | main | 232 | Parse and check f(x). | No page change yet. Tested after PR 13. |
| [4](https://github.com/71ctor/shape-shifter-math/pull/4) | S-4 | main | 231 | No lines drawn across poles and gaps. | Explorer (top branch): type 1/x. No vertical stroke at 0. |
| [5](https://github.com/71ctor/shape-shifter-math/pull/5) | S-5 | s-3-parse-function | 297 | Exact symbolic derivative. | Type x^3. The derivative title shows 3x². |
| [6](https://github.com/71ctor/shape-shifter-math/pull/6) | S-6 | s-5-derivative | 311 | Tangent line and non differentiable points. | Type abs(x), x = 0. It says there is a corner and draws no tangent. |
| [7](https://github.com/71ctor/shape-shifter-math/pull/7) | S-7 | s-6-tangent | 237 | Input box with error messages. | Type sin( . A clear message appears and the old graph stays. |
| [8](https://github.com/71ctor/shape-shifter-math/pull/8) | S-8 | s-3-parse-function | 336 | Acceptance tests from the brief. | Covered by the first hand test above. |
| [9](https://github.com/71ctor/shape-shifter-math/pull/9) | S-9 | s-8-acceptance-tests | 345 | Explorer state store. | Change f. Point, slope and tangent all change together. |
| [10](https://github.com/71ctor/shape-shifter-math/pull/10) | S-10 | s-9-state | 358 | Explanations for each slope case. | x^2: move to -1, 0, 1. Text says falling, flat, rising. |
| [11](https://github.com/71ctor/shape-shifter-math/pull/11) | S-11 | s-10-explain | 399 | Edge case tests. | Tests only. Merge PR 48 after it (see below). |
| [12](https://github.com/71ctor/shape-shifter-math/pull/12) | S-12 | s-8-acceptance-tests | 349 | Lesson content as data. | No page change yet. Tested after PR 22. |
| [13](https://github.com/71ctor/shape-shifter-math/pull/13) | S-13 | s-10-explain | 377 | f and f′ graphs with synced point. | x^2: marker on f′ sits at height 2 when x = 1. |
| [14](https://github.com/71ctor/shape-shifter-math/pull/14) | S-14 | s-13-explorer-view | 389 | Drag, touch and keyboard for the point. | Drag the point. Then focus it and use arrow keys and Home. |
| [15](https://github.com/71ctor/shape-shifter-math/pull/15) | S-15 | s-14-move-point | 400 | Parameter sliders. | Pick a x² + b x + c. Move a. f and f′ both change. |
| [16](https://github.com/71ctor/shape-shifter-math/pull/16) | S-16 | s-15-parameters | 419 | Layout for phone, tablet, desktop. | Narrow the window to phone width. No sideways scroll. |
| [17](https://github.com/71ctor/shape-shifter-math/pull/17) | S-17 | s-16-layout | 426 | Faster redraw. | Drag the point quickly on sin(x). It stays smooth. |
| [18](https://github.com/71ctor/shape-shifter-math/pull/18) | S-18 | s-17-performance | 437 | Interaction tests. | Tests only. |
| [19](https://github.com/71ctor/shape-shifter-math/pull/19) | S-19 | s-18-interaction-tests | 437 | Setup docs and known limits. | Skim README and docs/LIMITATIONS.md. |
| [20](https://github.com/71ctor/shape-shifter-math/pull/20) | S-20 | s-19-docs | 445 | Transformation templates with a, b, h, k. | Pick the x² template. Move h. The curve shifts, the dashed base stays. |
| [21](https://github.com/71ctor/shape-shifter-math/pull/21) | S-21 | s-20-transformations | 463 | Integration view with Riemann sums. | Integration: x^2 from 0 to 1, raise n. The sum nears 0.333. |
| [22](https://github.com/71ctor/shape-shifter-math/pull/22) | S-22 | s-21-integration | 474 | Guided derivative lesson. | Learn: open The derivative and press Next through the steps. |
| [23](https://github.com/71ctor/shape-shifter-math/pull/23) | S-23 | s-22-learn | 483 | Poles between samples are caught. | Explorer: 1/(x-0.3001). No line joins the two branches. |
| [24](https://github.com/71ctor/shape-shifter-math/pull/24) | S-24 | s-23-poles | 492 | Riemann sum refuses across a pole. | Integration: 1/x from -1 to 1. It refuses and says why. |
| [25](https://github.com/71ctor/shape-shifter-math/pull/25) | S-25 | s-24-integral-poles | 504 | Real odd roots for negative x. | Type x^(1/3), x = -8. f(x) is -2. |
| [26](https://github.com/71ctor/shape-shifter-math/pull/26) | S-26 | s-25-real-roots | 515 | Keyboard order, focus rings, skip link. | Press Tab from the top. Every control shows a ring. |
| [27](https://github.com/71ctor/shape-shifter-math/pull/27) | S-27 | s-26-keyboard | 525 | Screen reader labels and live text. | Turn on Narrator. Move the point. It reads x and slope. |
| [28](https://github.com/71ctor/shape-shifter-math/pull/28) | S-28 | s-27-screen-reader | 569 | Contrast test for both themes. | Tests only. Toggle dark mode and check text is readable. |
| [29](https://github.com/71ctor/shape-shifter-math/pull/29) | S-29 | s-28-contrast-test | 576 | Fractions accepted as answers. | Learn practice: type 2/1 where the slope is 2. Accepted. |
| [30](https://github.com/71ctor/shape-shifter-math/pull/30) | S-30 | s-29-fraction-answers | 591 | All practice exercises, retry and reveal. | Give two wrong answers. The answer is shown. |
| [31](https://github.com/71ctor/shape-shifter-math/pull/31) | S-31 | s-30-practice | 601 | Riemann sum lesson and lesson picker. | Pick the Riemann lesson. Answer 0.328125 to the first exercise. |
| [32](https://github.com/71ctor/shape-shifter-math/pull/32) | S-32 | s-31-riemann-lesson | 612 | Secant line closing on the tangent. | Explorer x^2: tick Show secant, move h small. Secant nears the tangent. |
| [33](https://github.com/71ctor/shape-shifter-math/pull/33) | S-33 | s-32-secant | 623 | Second function g(x). | Type x^3 in the g box. Triangle marker and a comparison sentence appear. |
| [34](https://github.com/71ctor/shape-shifter-math/pull/34) | S-34 | s-33-compare | 638 | Second derivative graph. | x^3: tick Show f″. A third graph shows 6x. |
| [35](https://github.com/71ctor/shape-shifter-math/pull/35) | S-35 | s-34-second-derivative | 654 | State kept in the page link. | Copy the address, open it in a new tab. Same graph and point. |
| [36](https://github.com/71ctor/shape-shifter-math/pull/36) | S-36 | s-35-share-link | 670 | Intercepts, turning and inflection points. | x^3-3x: tick Key points. Max at -1, min at 1. |
| [37](https://github.com/71ctor/shape-shifter-math/pull/37) | S-37 | s-36-key-points | 700 | Which derivative rule was used. | sin(x^2): open How we got f′. Chain rule is named. |
| [38](https://github.com/71ctor/shape-shifter-math/pull/38) | S-38 | s-37-rule-steps | 732 | Readable maths notation. | Type 3*x^2-2*x+1. The title reads 3x² − 2x + 1. |
| [39](https://github.com/71ctor/shape-shifter-math/pull/39) | S-39 | s-38-notation | 746 | Limit mode. | sin(x)/x: tick Explore a limit. Both sides about 1, with a hole. |
| [40](https://github.com/71ctor/shape-shifter-math/pull/40) | S-40 | s-39-limits | 758 | Taylor polynomial and error. | exp(x), x = 0: tick Taylor. It shows 1 + x + x²/2 + x³/6. |
| [41](https://github.com/71ctor/shape-shifter-math/pull/41) | S-41 | s-40-taylor | 769 | Area function A(x). | Integration: type 2x, a = 0, set x on A to 3. A is 9, slope 6. |
| [42](https://github.com/71ctor/shape-shifter-math/pull/42) | S-42 | s-41-accumulation | 776 | Play, pause, reset the point. | Press Play, then Pause, then Reset point. |
| [43](https://github.com/71ctor/shape-shifter-math/pull/43) | S-43 | s-42-animate | 784 | Save and reopen experiments. | Save, reload the page, press Open. |
| [44](https://github.com/71ctor/shape-shifter-math/pull/44) | S-44 | s-43-save | 789 | Lesson progress and prerequisites. | Finish a practice round, reload. The lesson has a tick. |
| [45](https://github.com/71ctor/shape-shifter-math/pull/45) | S-45 | s-44-progress | 795 | Limits lesson. | Learn: run the limits lesson. abs(x)/x needs No limit here. |
| [46](https://github.com/71ctor/shape-shifter-math/pull/46) | S-46 | s-45-limits-lesson | 802 | Optimisation lesson. | Optimisation, worked example step: max marked at x about 3.33. |
| [47](https://github.com/71ctor/shape-shifter-math/pull/47) | S-47 | s-46-optimisation | 813 | Domain bands and asymptotes. | 1/(x-2): dashed line at 2 and y = 0. sqrt(x): shaded left side. |
| [48](https://github.com/71ctor/shape-shifter-math/pull/48) | S-48 (follow up to S-11) | s-47-domain | 854 | Updates one S-11 test that fails once S-11 and S-25 are both in. | Run npm test after the merge. All pass. |
| this one | S-48 | s-47-domain | no code change | This guide. | Read it. |

Test counts are for that branch alone. Some branches are side by side, so the number can go down from one row to the next.

## How to merge

Use a merge commit. Do not squash and do not rebase, or the next PRs will show conflicts. Do not delete any branch until all are merged.

PR 1 to 4 already point at main:

```powershell
gh pr merge 1 --merge
```

For every PR from 5 up, point it at main, then merge it. Example for PR 5:

```powershell
gh pr edit 5 --base main
```

```powershell
gh pr merge 5 --merge
```

If you are happy with the whole stack, this does all of 1 to 48 and stops at the first failure:

```powershell
foreach ($n in 1..48) { gh pr edit $n --base main; gh pr merge $n --merge; if (-not $?) { Write-Host "Stopped at PR $n"; break }; Start-Sleep 5 }
```

If it stops because GitHub is still checking the PR, wait a moment and run it again starting at that number. Merge this guide's PR last.

## Open questions for Vic

1. Add jsdom as a dev dependency for real page tests (S-18)? Page wiring was only checked by hand or by reading the source.
2. The limits lesson is now first in Learn and is a prerequisite of the derivative lesson. Keep it first?
3. A lesson counts as finished when its practice round ends, even with 0 right. Is that right?

## Known risks

* Not checked on a real phone, with a real screen reader, or in Firefox or Safari.
* Most on screen wiring of the new features has no automated page test. I checked it in the built in browser.
* Numerical results (limits, area function, asymptotes, optimisation) can miss very narrow peaks or slow growth. log(x) gets a shaded area but no vertical line.
* A real private window was not tried for saved experiments and progress.
* I did not check whether merging to main publishes the live site. If it does, each merge publishes.
* Details per feature are in docs/LIMITATIONS.md.
* S-37 has a Blocker line about a usage limit. It is finished and needs nothing from you.
