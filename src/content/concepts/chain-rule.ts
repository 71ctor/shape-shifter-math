// The chain rule: the derivative of a function inside a function. Plain data: no DOM code, no logic.
import type { Concept } from '../schema.ts'

export const chainRule: Concept = {
  id: 'chain-rule',
  title: 'The chain rule',
  topic: 'The chain rule',
  category: 'Calculus',
  difficulty: 'intermediate',
  prerequisites: ['derivative'],
  objectives: [
    'Spot a function inside another function, such as (3x + 1)^2.',
    'Say the rule: the derivative of the outside, times the derivative of the inside.',
    'Use the rule to find a slope, and check it on the graph.',
  ],
  explanation: {
    intuition: {
      title: 'Two changes, one after the other',
      text: [
        'Think of a bicycle with two gears. Turn the pedals once and the first gear turns twice. The second gear turns three times for each turn of the first.',
        'So one pedal turn gives 2 times 3 = 6 turns of the back wheel. Rates of change multiply.',
      ],
    },
    visualisation: {
      title: 'A function inside a function',
      text: [
        'Take f(x) = (3x + 1)^2. First x becomes 3x + 1, the inside. Then that number is squared, the outside.',
        'Move the point on the graph. The slope you see is the outside rate and the inside rate multiplied together.',
      ],
    },
    definition: {
      title: 'The rule',
      text: [
        'If f(x) = g(h(x)), then f\'(x) = g\'(h(x)) times h\'(x).',
        'In words: differentiate the outside, keep the inside as it is, then multiply by the derivative of the inside.',
      ],
    },
    interaction: {
      title: 'Check it on the graph',
      text: [
        'Open the Explorer and type (3x + 1)^2. Read the slope at x = 1 and compare it with the rule.',
        'Then try sin(2x) and exp(x^2). The slope the Explorer shows should match your work.',
      ],
    },
    workedExample: {
      title: 'A worked example',
      text: [
        'Take f(x) = (3x + 1)^2 at x = 1. The inside is 3x + 1, which is 4 at x = 1.',
        'The outside derivative is 2 times 4 = 8. The inside derivative is 3. The slope is 8 * 3 = 24.',
      ],
    },
    application: {
      title: 'Where it is used',
      text: [
        'Almost every real model has a function inside a function. The speed of a falling ball depends on time through height.',
        'Training a neural network uses the chain rule over and over. It is how the error passes back through each layer.',
      ],
    },
    practice: {
      title: 'Try it yourself',
      text: [
        'Find each slope with the chain rule. The graph shows the tangent line.',
        'You get two tries for each exercise.',
      ],
    },
  },
  definitions: [
    { term: 'Composite function', text: 'A function built from two functions, where the output of the inside one is the input of the outside one.' },
    { term: 'Chain rule', text: 'The derivative of a composite function is the derivative of the outside (at the inside value) times the derivative of the inside.' },
    { term: 'Inside and outside', text: 'In (3x + 1)^2 the inside is 3x + 1 and the outside is "square it".' },
  ],
  expressions: ['(3x + 1)^2', 'sin(2x)', 'exp(2x)', '(x^2 + 1)^2'],
  notation: [
    { symbol: 'g(h(x))', meaning: 'The function g applied to the result of h.' },
    { symbol: 'f\'(x) = g\'(h(x)) · h\'(x)', meaning: 'The chain rule: outside derivative at the inside value, times the inside derivative.' },
    { symbol: 'dy/dx = dy/du · du/dx', meaning: 'The same rule with u as the inside. The du cancels like a fraction, which helps you remember it.' },
  ],
  visualisation: {
    kind: 'function-and-derivative',
    expression: '(3x + 1)^2',
    xRange: [-3, 3],
    selectedX: 1,
    showTangent: true,
    showDerivative: true,
  },
  parameters: [
    { name: 'a', label: 'a (curve)', min: -5, max: 5, step: 0.5, default: 1 },
    { name: 'b', label: 'b (tilt)', min: -5, max: 5, step: 0.5, default: 0 },
    { name: 'c', label: 'c (height)', min: -5, max: 5, step: 0.5, default: 0 },
  ],
  workedExamples: [
    {
      title: 'Slope of (3x + 1)^2 at x = 1',
      expression: '(3x + 1)^2',
      x0: 1,
      steps: [
        'The inside is 3x + 1. The outside is squaring. At x = 1 the inside is 4.',
        'The outside derivative is 2 * 4 = 8. The inside derivative is 3. The slope is 8 * 3 = 24.',
        'The point is (1, 16), so the tangent line is y = 16 + 24(x - 1) = 24x - 8.',
      ],
      slope: 24,
      line: 'y = 24x - 8',
    },
    {
      title: 'Slope of sin(2x) at x = 0',
      expression: 'sin(2x)',
      x0: 0,
      steps: [
        'The inside is 2x. The outside is sin. The outside derivative is cos(2x), which is 1 at x = 0.',
        'The inside derivative is 2. The slope is 1 * 2 = 2.',
        'The point is (0, 0), so the tangent line is y = 2x.',
      ],
      slope: 2,
      line: 'y = 2x',
    },
  ],
  exercises: [
    { prompt: 'Find the slope of f(x) = (2x + 1)^3 at x = 0.', expression: '(2x + 1)^3', x0: 0, answer: 6, hint: 'The outside derivative is 3(2x + 1)^2, which is 3 at x = 0. The inside derivative is 2. Multiply them.' },
    { prompt: 'Find the slope of f(x) = sin(2x) at x = 0.', expression: 'sin(2x)', x0: 0, answer: 2, hint: 'The outside derivative is cos(2x), which is 1 at x = 0. Multiply by the inside derivative, 2.' },
    { prompt: 'Find the slope of f(x) = (x^2 + 1)^2 at x = 1.', expression: '(x^2 + 1)^2', x0: 1, answer: 8, hint: 'The outside derivative is 2(x^2 + 1), which is 4 at x = 1. The inside derivative is 2x, which is 2 at x = 1.' },
  ],
  applications: [
    { title: 'Backpropagation', text: 'A neural network is a chain of functions. The chain rule multiplies the slopes of each layer to find how the final error changes with each weight.' },
  ],
  related: ['derivative', 'optimisation'],
}
