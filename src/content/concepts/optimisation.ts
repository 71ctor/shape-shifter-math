// The optimisation concept: find the best value by looking where f' = 0. Plain data: no DOM code, no logic.
import type { Concept } from '../schema.ts'

const box = 'x*(20 - 2x)^2'
const boxWindow = { cx: 5, cy: 300, half: 6, halfY: 350 }

export const optimisation: Concept = {
  id: 'optimisation',
  title: 'Optimisation: the best box',
  topic: 'Optimisation',
  category: 'Calculus',
  difficulty: 'intermediate',
  prerequisites: ['derivative'],
  objectives: [
    'Turn a practical question into a function with a domain.',
    'Find where the derivative is 0.',
    'Check the sign change to tell a maximum from a minimum.',
    'Answer in the words of the question.',
  ],
  explanation: {
    intuition: {
      title: 'The biggest box',
      text: [
        'Take a square sheet of card, 20 by 20. Cut a small square of side x from each corner and fold up the sides.',
        'Small cuts give a wide, flat box. Large cuts give a tall, narrow one. Somewhere in between the box holds the most.',
      ],
    },
    visualisation: {
      title: 'The volume as a curve',
      text: [
        'The base is 20 - 2x on each side and the height is x. So the volume is V(x) = x(20 - 2x)^2.',
        'Cuts must be larger than 0 and smaller than 10. The graph shows V, with the point where it turns marked max.',
      ],
    },
    definition: {
      title: 'Where the slope is 0',
      text: [
        'At the top of a smooth hill the tangent is flat, so V\'(x) = 0 there. Solve V\'(x) = 0 to find the candidates.',
        'V\'(x) changes from positive to negative at a maximum, and from negative to positive at a minimum.',
        'V\'(x) = 0 alone is not enough: x^3 has slope 0 at x = 0 but no maximum or minimum. Check the sign change, and check the ends of the domain too.',
      ],
    },
    interaction: {
      title: 'Try it in the Explorer',
      text: [
        'Open the Explorer, type x*(20 - 2x)^2 and tick Key points. Zoom out until the whole hill is visible.',
        'Move the point and watch the slope change sign at the top.',
      ],
    },
    workedExample: {
      title: 'A worked example',
      text: [
        'V\'(x) = (20 - 2x)(20 - 6x). It is 0 at x = 10/3 and at x = 10, and 10 is an end of the domain.',
        'Left of 10/3 the slope is positive and right of it negative, so 10/3 gives a maximum: a volume of about 592.59.',
      ],
    },
    application: {
      title: 'Where it is used',
      text: [
        'The same steps find the cheapest can, the fastest route or the price that earns the most.',
        'A second example: x + 1/x for x > 0 has its smallest value, 2, at x = 1.',
      ],
    },
    practice: {
      title: 'Try it yourself',
      text: [
        'Find the best x or the best value. The graph shows the function.',
        'You get two tries for each exercise.',
      ],
    },
  },
  definitions: [
    { term: 'Domain', text: 'The values x may take in the real problem, for example 0 < x < 10 for the box.' },
    { term: 'Critical point', text: 'A point where the derivative is 0 or does not exist.' },
    { term: 'Maximum', text: 'A point where the function is larger than at the points around it.' },
  ],
  expressions: [box, 'x + 1/x'],
  notation: [
    { symbol: "V'(x) = 0", meaning: 'The slope of V is flat.' },
    { symbol: '0 < x < 10', meaning: 'The cuts that make sense.' },
  ],
  visualisation: { kind: 'function-and-derivative', expression: box, xRange: [0, 10], selectedX: 1, showTangent: true, showDerivative: true, window: boxWindow, keys: true },
  parameters: [],
  workedExamples: [
    {
      title: 'The largest box from a 20 by 20 sheet',
      expression: box,
      x0: 10 / 3,
      slope: 0,
      line: 'y = 592.593',
      window: boxWindow,
      keys: true,
      steps: [
        'V(x) = x(20 - 2x)^2, for 0 < x < 10.',
        "V'(x) = (20 - 2x)(20 - 6x), which is 0 at x = 10/3 inside the domain.",
        "V' is positive before 10/3 and negative after it, so this is a maximum.",
        'Cut squares of side about 3.33. The box then holds about 592.59.',
      ],
    },
    {
      title: 'The smallest value of x + 1/x for x > 0',
      expression: 'x + 1/x',
      x0: 1,
      slope: 0,
      line: 'y = 2',
      window: { cx: 4, cy: 5, half: 5, halfY: 5.5 },
      keys: true,
      steps: [
        "f'(x) = 1 - 1/x^2, which is 0 at x = 1 for x > 0.",
        "f' is negative before 1 and positive after it, so this is a minimum.",
        'Near 0 and for large x the function is large, so the smallest value is 2.',
      ],
    },
  ],
  exercises: [
    { kind: 'optimum', prompt: 'A box is made from a 12 by 12 sheet, so V(x) = x(12 - 2x)^2 with 0 < x < 6. Which x gives the largest volume?', expression: 'x*(12 - 2x)^2', from: 0, to: 6, goal: 'max', ask: 'x', answer: 2, window: { cx: 3, cy: 70, half: 4, halfY: 90 }, hint: "Set V'(x) = (12 - 2x)(12 - 6x) to 0 and take the root inside the domain." },
    { kind: 'optimum', prompt: 'What is that largest volume?', expression: 'x*(12 - 2x)^2', from: 0, to: 6, goal: 'max', ask: 'value', answer: 128, window: { cx: 3, cy: 70, half: 4, halfY: 90 }, hint: 'Put the best x into V(x).' },
    { kind: 'optimum', prompt: 'For x > 0, what is the smallest value of x + 4/x?', expression: 'x + 4/x', from: 0.01, to: 50, goal: 'min', ask: 'value', answer: 4, window: { cx: 5, cy: 8, half: 6, halfY: 9 }, hint: "Set f'(x) = 1 - 4/x^2 to 0, then put that x into f." },
  ],
  applications: [{ title: 'Least material', text: 'A can that holds a given amount and uses the least metal is found by setting a derivative to 0.' }],
  related: ['derivative', 'limits'],
}
