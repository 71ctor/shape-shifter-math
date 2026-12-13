// The Fundamental Theorem of Calculus: area and slope are two sides of one idea. Plain data: no DOM code, no logic.
import type { Concept } from '../schema.ts'

export const fundamentalTheorem: Concept = {
  id: 'fundamental-theorem',
  title: 'Area and slope: the Fundamental Theorem',
  topic: 'The Fundamental Theorem',
  category: 'Calculus',
  difficulty: 'advanced',
  prerequisites: ['derivative', 'integration'],
  objectives: [
    'Describe the area function A(x), the area from a fixed start up to x.',
    'See that the slope of A(x) at x equals the height f(x).',
    'Use an antiderivative to find an exact area: F(b) - F(a).',
  ],
  explanation: {
    intuition: {
      title: 'Filling a tank',
      text: [
        'Imagine water flowing into a tank. The flow rate is f. The amount of water in the tank is the area under f so far.',
        'When the flow is fast, the water level rises fast. So the rate the area grows is the height of f.',
      ],
    },
    visualisation: {
      title: 'The area function',
      text: [
        'Fix a start a. Let A(x) be the area under f from a to x. As x moves right, A(x) grows.',
        'In the Integration view the lower graph shows A(x) and its tangent line. Compare its slope with the height of f at the same x.',
      ],
    },
    definition: {
      title: 'The theorem',
      text: [
        'Part 1. The slope of A(x) at x is f(x). Area is built up by f, and slope takes it back.',
        'Part 2. If F is an antiderivative of f, the exact area from a to b is F(b) - F(a).',
      ],
    },
    interaction: {
      title: 'Move the point',
      text: [
        'Open the Integration view and move the selected x on the area graph.',
        'Where f is high, A rises steeply. Where f is zero, A is flat. Where f is negative, A goes down.',
      ],
    },
    workedExample: {
      title: 'A worked example',
      text: [
        'Take f(x) = x^2 from 0 to 3. An antiderivative is F(x) = x^3 / 3.',
        'The exact area is F(3) - F(0) = 9 - 0 = 9. The midpoint sum with 6 rectangles is 8.9375, close to 9.',
      ],
    },
    application: {
      title: 'Where it is used',
      text: [
        'Distance is the area under a speed graph, and speed is the slope of a distance graph. The theorem says these two facts are the same fact.',
        'It lets us find exact totals without adding up millions of thin rectangles.',
      ],
    },
    practice: {
      title: 'Try it yourself',
      text: [
        'Use an antiderivative to find each exact area.',
        'You get two tries for each exercise.',
      ],
    },
  },
  definitions: [
    { term: 'Area function', text: 'A(x) is the area under f from a fixed start a up to x. It changes as x moves.' },
    { term: 'Antiderivative', text: 'A function F whose derivative is f. Many functions work. They differ by a constant.' },
    { term: 'Fundamental Theorem of Calculus', text: 'Slope of the area function is f(x). Exact area from a to b is F(b) - F(a).' },
  ],
  expressions: ['x^2', '3x^2', 'cos(x)'],
  notation: [
    { symbol: 'A(x)', meaning: 'The area under f from a fixed start up to x.' },
    { symbol: 'F(b) - F(a)', meaning: 'The exact area from a to b, using an antiderivative F.' },
    { symbol: '∫ f(x) dx', meaning: 'The integral: area under the curve, negative below the axis.' },
  ],
  visualisation: {
    kind: 'riemann-sum',
    expression: 'x^2',
    xRange: [-1, 4],
    a: 0,
    b: 3,
    n: 6,
    rule: 'midpoint',
  },
  parameters: [
    { name: 'n', label: 'n (rectangles)', min: 1, max: 100, step: 1, default: 6 },
  ],
  workedExamples: [
    {
      kind: 'area',
      title: 'Area under x^2 from 0 to 3, midpoint rule, 6 rectangles',
      expression: 'x^2',
      a: 0,
      b: 3,
      n: 6,
      rule: 'midpoint',
      steps: [
        'Each strip is 0.5 wide. The midpoints are 0.25, 0.75, 1.25, 1.75, 2.25 and 2.75.',
        'The heights add up to 17.875, so the sum is 17.875 * 0.5 = 8.9375.',
        'The exact area uses F(x) = x^3 / 3. F(3) - F(0) = 9. The sum is close to 9.',
      ],
      sum: 8.9375,
    },
  ],
  exercises: [
    { kind: 'area', prompt: 'Find the exact area under f(x) = 3x^2 from 0 to 2. An antiderivative is x^3.', expression: '3x^2', a: 0, b: 2, n: 8, rule: 'midpoint', ask: 'exact', answer: 8, hint: 'F(x) = x^3. Work out F(2) minus F(0).' },
    { kind: 'area', prompt: 'Find the exact area under f(x) = 2x from 1 to 3.', expression: '2x', a: 1, b: 3, n: 8, rule: 'midpoint', ask: 'exact', answer: 8, hint: 'An antiderivative of 2x is x^2. Work out 3^2 minus 1^2.' },
    { kind: 'area', prompt: 'Find the exact area under f(x) = cos(x) from 0 to pi/2. You may type pi or an expression.', expression: 'cos(x)', a: 0, b: Math.PI / 2, n: 8, rule: 'midpoint', ask: 'exact', answer: 1, hint: 'An antiderivative of cos(x) is sin(x). Work out sin(pi/2) minus sin(0).' },
  ],
  applications: [
    { title: 'Distance and speed', text: 'Speed is the slope of the distance graph. Distance travelled is the area under the speed graph. The theorem links them.' },
  ],
  related: ['derivative', 'integration'],
}
