// The derivative concept. Plain data: no DOM code, no logic.
import type { Concept } from '../schema.ts'

export const derivative: Concept = {
  id: 'derivative',
  title: 'The derivative',
  topic: 'Derivatives',
  category: 'Calculus',
  difficulty: 'beginner',
  prerequisites: ['functions', 'graphs', 'slope', 'limits'],
  objectives: [
    'Say what the slope of a curve at one point means.',
    'Read the derivative value as the slope of the tangent line.',
    'Tell from the sign of f\'(x) whether a function goes up, goes down or is flat.',
    'Find derivatives of simple functions and check them on a graph.',
  ],
  explanation: {
    intuition: {
      title: 'How steep is the curve right here?',
      text: [
        'A straight line has one slope everywhere. A curve is steeper in some places and flatter in others.',
        'The derivative tells you how steep the curve is at one chosen point.',
      ],
    },
    visualisation: {
      title: 'Zoom in until the curve looks straight',
      text: [
        'Look very closely at a smooth curve and it begins to look like a straight line.',
        'That line is the tangent line. Its slope is the slope of the curve at that point.',
      ],
    },
    definition: {
      title: 'The formal idea',
      text: [
        'Take two points on the curve that are a small distance h apart and find the slope between them.',
        'Make h smaller and smaller. The value this slope approaches is the derivative f\'(x).',
      ],
    },
    interaction: {
      title: 'Move the point',
      text: [
        'Drag the point along the curve. Watch the tangent line turn.',
        'Look at the graph of f\'. The marker shows the same slope as a height.',
      ],
    },
    workedExample: {
      title: 'A worked example',
      text: [
        'For f(x) = x^2 the derivative is f\'(x) = 2x. At x = 3 the slope is 6.',
        'The tangent line passes through (3, 9) with slope 6, so it is y = 6x - 9.',
      ],
    },
    application: {
      title: 'Where it is used',
      text: [
        'If position changes over time, the derivative of position is speed.',
        'The same idea measures any rate of change: growth, cost, temperature, learning.',
      ],
    },
    practice: {
      title: 'Try it yourself',
      text: [
        'Find the slope of x^2 at x = -2, then check your answer on the graph.',
        'Then try 3x^2 - 2x + 1 at x = 1.',
      ],
    },
  },
  definitions: [
    { term: 'Derivative', text: 'The slope of a curve at one point, written f\'(x). It is the limit of the slope between two nearby points.' },
    { term: 'Tangent line', text: 'The straight line that touches a curve at a point and has the same slope as the curve there.' },
    { term: 'Slope', text: 'How much y changes when x increases by 1. Up is positive, down is negative.' },
  ],
  expressions: ['x^2', '3x^2 - 2x + 1', 'sin(x)', 'exp(-x^2)'],
  notation: [
    { symbol: 'f\'(x)', meaning: 'The derivative of f at x: the slope of the tangent line.' },
    { symbol: 'df/dx', meaning: 'Another way to write the derivative, read as "d f by d x".' },
    { symbol: 'h', meaning: 'A small step along x used to find the slope between two nearby points.' },
  ],
  visualisation: {
    kind: 'function-and-derivative',
    expression: 'x^2',
    xRange: [-10, 10],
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
      title: 'Slope of x^2 at x = 3',
      expression: 'x^2',
      x0: 3,
      steps: ['The derivative of x^2 is 2x.', 'At x = 3 the slope is 2 * 3 = 6.', 'The point is (3, 9), so the tangent line is y = 9 + 6(x - 3) = 6x - 9.'],
      slope: 6,
      line: 'y = 6x - 9',
    },
    {
      title: 'Slope of sin(x) at x = 0',
      expression: 'sin(x)',
      x0: 0,
      steps: ['The derivative of sin(x) is cos(x).', 'At x = 0 the slope is cos(0) = 1.', 'The point is (0, 0), so the tangent line is y = x.'],
      slope: 1,
      line: 'y = x',
    },
  ],
  exercises: [
    { prompt: 'Find the slope of f(x) = x^2 at x = -2.', expression: 'x^2', x0: -2, answer: -4, hint: 'The derivative is 2x. Put x = -2 in it.' },
    { prompt: 'Find the slope of f(x) = 3x^2 - 2x + 1 at x = 1.', expression: '3x^2 - 2x + 1', x0: 1, answer: 4, hint: 'The derivative is 6x - 2. Put x = 1 in it.' },
    { prompt: 'Find the slope of f(x) = x^2 - 4x + 3 at x = 2.', expression: 'x^2 - 4x + 3', x0: 2, answer: 0, hint: 'The derivative is 2x - 4. Put x = 2 in it. A slope of 0 means the tangent is flat.' },
    { prompt: 'Find the slope of f(x) = cos(x) at x = pi/2. You may type -1 or an expression such as -sin(pi/2).', expression: 'cos(x)', x0: Math.PI / 2, answer: -1, hint: 'The derivative of cos(x) is -sin(x). Put x = pi/2 in it.' },
    { prompt: 'Does f(x) = abs(x) have a slope at x = 0? Type a number, or press No slope here.', expression: 'abs(x)', x0: 0, answer: 0, hint: 'Look at the graph at 0. The left side has slope -1 and the right side has slope 1, so there is a sharp corner.', noSlope: true },
  ],
  applications: [
    { title: 'Speed from position', text: 'If s(t) is the position of a car at time t, then s\'(t) is its speed. A steep position graph means a fast car.' },
  ],
  related: ['slope', 'limits', 'integration', 'optimisation'],
}
