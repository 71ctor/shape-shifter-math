# Graph Lab: feature gap list

This list compares our graphs with the general feature ideas of mainstream online graphing calculators. The ideas come from using one of them as a normal user in a browser (its menus, settings and item types) and from its public help. No code, name, logo, colours or art is copied. We build our own code and keep our own look.

## What we already have

| Idea | Where |
| --- | --- |
| Several formulas, each with a colour and a show or hide dot | Graph Lab |
| Sliders for parameters that appear when a formula uses them | Graph Lab |
| On-screen maths keypad | Graph Lab |
| Zeros, highest and lowest points, y intercept, crossings between curves (listed in text) | Graph Lab |
| Zoom buttons, wheel zoom, drag to pan, keys, reset view, expand to full window | every graph |
| Hover a curve to read its coordinates | Explorer, Slope, Graph Lab |
| Click a curve to keep a labelled point (click again or Escape to remove) | Explorer, Slope |
| Tangent line, derivative graph, second derivative, Taylor, secant | Explorer |
| Share link that keeps the function and the point | Explorer |
| Light and dark theme, keyboard use, screen reader text | whole site |

## Gaps, most useful first

Each item fits the brief (visual maths for learners) and is built as its own small pull request.

1. **Keep points on the Graph Lab graph.** Reuse the same hover and keep behaviour, with key points (zeros, extremes, crossings) snapping first.
2. **Zoom to fit.** One button that frames all visible curves and their key points.
3. **Share link for the Graph Lab.** Put the formulas and slider values in the link so a teacher can send a prepared graph. No accounts needed.
4. **Derivative rows.** Let a row say "derivative of f" so learners see f and f′ in one list, with the engine's exact derivative.
5. **Table of values.** A small table beside a formula, with a step size, and a click on a row marks the point on the graph.
6. **Points and labels.** A row such as (2, 3) draws a point with a label.
7. **Slider play and range.** Edit the slider minimum, maximum and step, and animate a slider (respecting reduced motion).
8. **Undo and redo** for formula edits.
9. **Restricted domain.** A formula followed by a range, such as x^2 for 0 < x < 3.
10. **Graph settings.** Grid on or off, axis labels, radians or degrees, equal axes.
11. **Export.** Save the graph as an image.
12. **Later, larger items.** Inequalities with shading, parametric and polar curves, lists, regression lines, notes and folders, images, and a statistics tool. Each needs its own design and is outside the first release.

## Not planned

Accounts and cloud saving, classroom activity builders, 3D graphing, geometry tools and a notebook. They do not fit the current brief.

## Notes on difficulty

- Items 1 to 3 and 5 reuse code we already have (the hover helper, the view controls and the share link code).
- Item 4 uses the existing derivative engine.
- Items 9 and 12 change the formula parser, so they need new tests for the maths first.
