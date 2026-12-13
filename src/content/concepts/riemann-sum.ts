// The Riemann sum concept: area under a curve by adding up thin rectangles. Plain data: no DOM code, no logic.
import type { Concept } from '../schema.ts'

export const riemannSum: Concept = {
  id: 'riemann-sum',
  title: 'Area under a curve: Riemann sums',
  category: 'Calculus',
  difficulty: 'intermediate',
  prerequisites: ['derivative'],
  objectives: [
    'Say what the area under a curve means.',
    'Estimate an area by adding up the areas of thin rectangles.',
    'See that more, thinner rectangles give a better estimate.',
    'Know that an exact area comes from an antiderivative.',
  ],
  explanation: {
    intuition: {
      title: 'How much space is under the curve?',
      text: [
        'A rectangle has an easy area: width times height. A curved shape does not.',
        'The idea is to cover the curved shape with rectangles and add up their areas.',
      ],
    },
    visualisation: {
      title: 'Rectangles under the curve',
      text: [
        'Each rectangle stands on the x axis. Its height is the value of f at one chosen x inside its strip.',
        'The sum of all the rectangle areas is the Riemann sum. It is an estimate, not the exact area.',
      ],
    },
    definition: {
      title: 'The formal idea',
      text: [
        'Split the interval from a to b into n strips of equal width, (b - a) / n.',
        'The left rule uses the left end of each strip, the right rule the right end, and the midpoint rule the middle.',
        'As n grows, the sum approaches the integral of f from a to b.',
      ],
    },
    interaction: {
      title: 'Add more rectangles',
      text: [
        'Open the Integration view and raise n. Watch the rectangles get thinner and the sum settle.',
        'Rectangles below the x axis count as negative area.',
      ],
    },
    workedExample: {
      title: 'A worked example',
      text: [
        'Take f(x) = x^2 from 0 to 1 with 4 rectangles and the midpoint rule.',
        'The sum is 0.328125. The exact area is 1/3, about 0.333333, so the estimate is close.',
      ],
    },
    application: {
      title: 'Where it is used',
      text: [
        'If speed is known over time, the area under the speed graph is the distance travelled.',
        'The same idea totals any rate: water flow, power used, money earned per day.',
      ],
    },
    practice: {
      title: 'Try it yourself',
      text: [
        'Work out each sum or area. The graph shows the rectangles.',
        'You get two tries for each exercise.',
      ],
    },
  },
  definitions: [
    { term: 'Riemann sum', text: 'The total area of rectangles built under a curve. It estimates the area under the curve.' },
    { term: 'Definite integral', text: 'The number the Riemann sums approach as the rectangles get thinner and more numerous.' },
    { term: 'Antiderivative', text: 'A function F whose derivative is f. The exact integral from a to b is F(b) - F(a).' },
  ],
  expressions: ['x^2', 'x', 'sin(x)'],
  notation: [
    { symbol: '∫ f(x) dx', meaning: 'The integral of f: the area under the curve, counted as negative below the axis.' },
    { symbol: 'n', meaning: 'The number of rectangles.' },
    { symbol: 'a, b', meaning: 'The left and right ends of the interval.' },
  ],
  visualisation: {
    kind: 'riemann-sum',
    expression: 'x^2',
    xRange: [-1, 2],
    a: 0,
    b: 1,
    n: 4,
    rule: 'midpoint',
  },
  parameters: [
    { name: 'n', label: 'n (rectangles)', min: 1, max: 100, step: 1, default: 4 },
  ],
  workedExamples: [
    {
      kind: 'area',
      title: 'Area under x^2 from 0 to 1, midpoint rule, 4 rectangles',
      expression: 'x^2',
      a: 0,
      b: 1,
      n: 4,
      rule: 'midpoint',
      steps: [
        'Each strip is 0.25 wide. The midpoints are 0.125, 0.375, 0.625 and 0.875.',
        'The heights are 0.015625, 0.140625, 0.390625 and 0.765625. Their total is 1.3125.',
        'The sum is 1.3125 * 0.25 = 0.328125. The exact area is 1/3.',
      ],
      sum: 0.328125,
    },
  ],
  exercises: [
    { kind: 'area', prompt: 'Find the midpoint sum for f(x) = x^2 from 0 to 1 with 4 rectangles.', expression: 'x^2', a: 0, b: 1, n: 4, rule: 'midpoint', ask: 'sum', answer: 0.328125, hint: 'Each strip is 0.25 wide. Square the middle of each strip, add them up, then multiply by 0.25.' },
    { kind: 'area', prompt: 'Find the left sum for f(x) = x from 0 to 2 with 4 rectangles.', expression: 'x', a: 0, b: 2, n: 4, rule: 'left', ask: 'sum', answer: 1.5, hint: 'Each strip is 0.5 wide. The left ends are 0, 0.5, 1 and 1.5. Add their heights and multiply by 0.5.' },
    { kind: 'area', prompt: 'Find the exact area under f(x) = sin(x) from 0 to pi. You may type pi or an expression.', expression: 'sin(x)', a: 0, b: Math.PI, n: 8, rule: 'midpoint', ask: 'exact', answer: 2, hint: 'An antiderivative of sin(x) is -cos(x). Work out -cos(pi) minus -cos(0).' },
  ],
  applications: [
    { title: 'Distance from speed', text: 'If v(t) is the speed of a car, the area under the speed graph from t = a to t = b is the distance travelled.' },
  ],
  related: ['derivative', 'integration', 'limits'],
}
