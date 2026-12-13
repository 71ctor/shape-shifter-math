// The derivatives of sin, cos, exp and ln. Plain data: no DOM code, no logic.
import type { Concept } from '../schema.ts'

export const standardDerivatives: Concept = {
  "id": "standard-derivatives",
  "title": "Derivatives of sin, cos, exp and ln",
  "topic": "Standard derivatives",
  "category": "Calculus",
  "difficulty": "beginner",
  "prerequisites": [
    "derivative"
  ],
  "objectives": [
    "Know the derivatives of sin, cos, exp and ln.",
    "See why they make sense from the shape of each graph.",
    "Use them with the constant multiple and sum rules."
  ],
  "explanation": {
    "intuition": {
      "title": "A short list to remember",
      "text": [
        "A few functions appear everywhere, so mathematicians learned their derivatives once. You can use them like a table.",
        "The list is short: sin, cos, exp and ln. The graph of each one tells you why its derivative looks the way it does."
      ]
    },
    "visualisation": {
      "title": "Read the slope off the wave",
      "text": [
        "Plot sin(x). At x = 0 it climbs at slope 1. At the top it is flat. At the next zero it falls at slope -1.",
        "That slope pattern is cos(x). So the derivative of sin is cos. Do the same for exp(x) and you see the slope always equals the height."
      ]
    },
    "definition": {
      "title": "The list",
      "text": [
        "sin(x) has derivative cos(x). cos(x) has derivative -sin(x).",
        "exp(x) has derivative exp(x). It is its own slope.",
        "ln(x) has derivative 1/x, for x > 0. tan(x) has derivative 1 / cos(x)^2.",
        "If the input is more than plain x, add the chain rule."
      ]
    },
    "interaction": {
      "title": "Check it on the graph",
      "text": [
        "Type sin(x) and watch the f' graph. It draws cos(x).",
        "Now type exp(x). The two graphs lie on top of each other."
      ]
    },
    "workedExample": {
      "title": "A worked example",
      "text": [
        "Take f(x) = exp(x) at x = 0. The derivative is exp(x), which is 1 at x = 0.",
        "The point is (0, 1), so the tangent line is y = x + 1."
      ]
    },
    "application": {
      "title": "Where it is used",
      "text": [
        "Waves, sound and circuits use sin and cos. Growth and decay use exp. Scale and learning curves use ln.",
        "A neural network often uses exp in its softmax step, so these derivatives appear in training."
      ]
    },
    "practice": {
      "title": "Try it yourself",
      "text": [
        "Use the list to find each slope. The graph shows the tangent line.",
        "You get two tries for each exercise."
      ]
    }
  },
  "definitions": [
    {
      "term": "exp(x)",
      "text": "The exponential function e^x. Its slope equals its value at every point."
    },
    {
      "term": "ln(x)",
      "text": "The natural logarithm. It undoes exp and is defined for x > 0."
    },
    {
      "term": "Radian",
      "text": "The unit for angles in these rules. The rules for sin and cos only work in radians."
    }
  ],
  "expressions": [
    "sin(x)",
    "cos(x)",
    "exp(x)",
    "ln(x)"
  ],
  "notation": [
    {
      "symbol": "d/dx sin(x) = cos(x)",
      "meaning": "The slope of sine is cosine."
    },
    {
      "symbol": "d/dx cos(x) = -sin(x)",
      "meaning": "The slope of cosine is minus sine."
    },
    {
      "symbol": "d/dx exp(x) = exp(x)",
      "meaning": "exp is its own derivative."
    },
    {
      "symbol": "d/dx ln(x) = 1/x",
      "meaning": "The slope of ln shrinks as x grows."
    }
  ],
  "visualisation": {
    "kind": "function-and-derivative",
    "expression": "exp(x)",
    "xRange": [
      -3,
      3
    ],
    "selectedX": 0,
    "showTangent": true,
    "showDerivative": true
  },
  "parameters": [],
  "workedExamples": [
    {
      "title": "Slope of exp(x) at x = 0",
      "expression": "exp(x)",
      "x0": 0,
      "steps": [
        "The derivative of exp(x) is exp(x). At x = 0 that is 1.",
        "The point is (0, 1), so the tangent line is y = 1 + 1(x - 0) = x + 1."
      ],
      "slope": 1,
      "line": "y = x + 1"
    },
    {
      "title": "Slope of ln(x) at x = 1",
      "expression": "ln(x)",
      "x0": 1,
      "steps": [
        "The derivative of ln(x) is 1/x. At x = 1 that is 1.",
        "The point is (1, 0), so the tangent line is y = x - 1."
      ],
      "slope": 1,
      "line": "y = x - 1"
    }
  ],
  "exercises": [
    {
      "prompt": "Find the slope of f(x) = 3 * exp(x) at x = 0.",
      "expression": "3*exp(x)",
      "x0": 0,
      "answer": 3,
      "hint": "The constant 3 stays in front. exp(x) is its own derivative."
    },
    {
      "prompt": "Find the slope of f(x) = ln(x) at x = 4.",
      "expression": "ln(x)",
      "x0": 4,
      "answer": 0.25,
      "hint": "The derivative of ln(x) is 1/x. Put x = 4 in."
    },
    {
      "prompt": "Find the slope of f(x) = sin(x) + cos(x) at x = 0.",
      "expression": "sin(x) + cos(x)",
      "x0": 0,
      "answer": 1,
      "hint": "The derivative is cos(x) - sin(x). Put x = 0 in."
    }
  ],
  "applications": [
    {
      "title": "Softmax and growth",
      "text": "Population growth, interest and the softmax step in machine learning all use exp, so its derivative matters."
    }
  ],
  "related": [
    "derivative",
    "optimisation"
  ]
}
