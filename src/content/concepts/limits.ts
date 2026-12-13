// The limits concept: what f gets close to as x gets close to a. Plain data: no DOM code, no logic.
import type { Concept } from '../schema.ts'

export const limits: Concept = {
  id: 'limits',
  title: 'Limits: getting close',
  topic: 'Limits',
  category: 'Calculus',
  difficulty: 'beginner',
  prerequisites: ['functions', 'graphs'],
  objectives: [
    'Say what it means for f(x) to get close to a number as x gets close to a.',
    'Compare the approach from the left with the approach from the right.',
    'Tell a hole, a jump and a blow up apart.',
    'Say when a function is continuous at a point.',
  ],
  explanation: {
    intuition: {
      title: 'Getting close',
      text: [
        'Sometimes we care about where f is heading, not about the value at one exact point.',
        'Pick a point a. Let x come closer and closer to a, without landing on it. Watch the value of f.',
      ],
    },
    visualisation: {
      title: 'Left and right',
      text: [
        'You can come from the left, with x below a, or from the right, with x above a.',
        'The square markers are one step away from a on each side. If both sides head to the same number, that number is the limit.',
      ],
    },
    definition: {
      title: 'A hole, a jump, a blow up',
      text: [
        'sin(x)/x has no value at 0, but both sides head to about 1. The graph has a hole there, and the limit is about 1.',
        'abs(x)/x is -1 on the left of 0 and 1 on the right. The sides disagree, so there is no limit. The graph jumps.',
        '1/x grows without bound near 0: down on the left, up on the right. There is no finite limit.',
      ],
    },
    interaction: {
      title: 'Try your own',
      text: [
        'Open the Explorer and tick Explore a limit. Type a function and a point a, then walk the markers closer.',
        'The page estimates limits with numbers, so it always says about.',
      ],
    },
    workedExample: {
      title: 'A worked example',
      text: [
        'Take f(x) = sin(x)/x at a = 0. Putting x = 0 in gives 0 divided by 0, which has no value.',
        'At x = 0.1 f is about 0.998, and at x = 0.01 it is about 0.99998. The left side gives the same numbers.',
      ],
    },
    application: {
      title: 'Continuity',
      text: [
        'f is continuous at a when the limit exists and is equal to f(a). You can draw the graph there without lifting the pen.',
        'The derivative is itself a limit: the slope of a line through two points as the points come together.',
      ],
    },
    practice: {
      title: 'Try it yourself',
      text: [
        'Find each limit, or choose No limit here. The graph shows the function near the point.',
        'You get two tries for each exercise.',
      ],
    },
  },
  definitions: [
    { term: 'Limit', text: 'The number f(x) gets close to as x gets close to a from both sides.' },
    { term: 'One sided limit', text: 'The number f(x) gets close to when x comes from one side only.' },
    { term: 'Continuous', text: 'The limit at a exists and equals f(a).' },
  ],
  expressions: ['sin(x)/x', 'abs(x)/x', '1/x', 'x^2'],
  notation: [
    { symbol: 'lim x→a f(x)', meaning: 'The limit of f(x) as x gets close to a.' },
    { symbol: 'x→a−, x→a+', meaning: 'Coming from the left, coming from the right.' },
  ],
  visualisation: { kind: 'limit', expression: 'sin(x)/x', xRange: [-10, 10], a: 0 },
  parameters: [{ name: 'a', label: 'a (the point x approaches)', min: -5, max: 5, step: 0.5, default: 0 }],
  workedExamples: [
    {
      kind: 'limit',
      title: 'sin(x)/x as x approaches 0',
      expression: 'sin(x)/x',
      a: 0,
      steps: [
        'f(0) is undefined, because it would be 0 divided by 0.',
        'From the right: f(0.1) is about 0.998334 and f(0.01) is about 0.999983.',
        'From the left the values are the same, because f(-x) = f(x).',
        'Both sides head to about 1, so the limit is about 1.',
      ],
      limit: 1,
    },
  ],
  exercises: [
    { kind: 'limit', prompt: 'What does (x^2 - 1)/(x - 1) get close to as x approaches 1?', expression: '(x^2 - 1)/(x - 1)', a: 1, answer: 2, hint: 'Away from x = 1 you can cancel x - 1. What is left?' },
    { kind: 'limit', prompt: 'What does x^2 + 1 get close to as x approaches 2?', expression: 'x^2 + 1', a: 2, answer: 5, hint: 'This function has no hole or jump. Look at its value at 2.' },
    { kind: 'limit', prompt: 'What is the limit of abs(x)/x as x approaches 0?', expression: 'abs(x)/x', a: 0, answer: 0, noLimit: true, hint: 'Try x = -0.1 and then x = 0.1. Do the two sides agree?' },
    { kind: 'limit', prompt: 'What is the limit of 1/x^2 as x approaches 0?', expression: '1/x^2', a: 0, answer: 0, noLimit: true, hint: 'Try x = 0.1, 0.01 and 0.001. Do the values settle on a number?' },
  ],
  applications: [{ title: 'Instant speed', text: 'Average speed over a shorter and shorter time gets close to the speed at one moment. That is a limit.' }],
  related: ['derivative'],
}
