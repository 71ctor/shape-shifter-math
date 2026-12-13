// The power rule with the constant multiple and sum rules. Plain data: no DOM code, no logic.
import type { Concept } from '../schema.ts'

export const powerRule: Concept = {
  "id": "power-rule",
  "title": "The power, constant multiple and sum rules",
  "topic": "Power rule",
  "category": "Calculus",
  "difficulty": "beginner",
  "prerequisites": [
    "derivative"
  ],
  "objectives": [
    "Differentiate x^n by bringing the power down and lowering it by 1.",
    "Pull a constant out front and split a sum into parts.",
    "Find the slope of a polynomial at a point and check it on the graph."
  ],
  "explanation": {
    "intuition": {
      "title": "Three small rules do most of the work",
      "text": [
        "Most formulas you meet are sums of powers of x, such as 3x^4 - 2x + 5. You do not need the limit definition each time.",
        "Three short rules handle all of them. Learn these first and the rest of calculus gets easier."
      ]
    },
    "visualisation": {
      "title": "Watch x^n change shape",
      "text": [
        "Plot x^2, x^3 and x^4 in the Explorer. Each curve gets steeper faster than the last.",
        "Their derivatives are 2x, 3x^2 and 4x^3. The power comes down in front and the new power is one lower."
      ]
    },
    "definition": {
      "title": "The rules",
      "text": [
        "Power rule: the derivative of x^n is n * x^(n - 1).",
        "Constant multiple rule: the derivative of c * f(x) is c * f'(x).",
        "Sum rule: the derivative of f(x) + g(x) is f'(x) + g'(x). The same holds for a difference. A plain constant has derivative 0."
      ]
    },
    "interaction": {
      "title": "Check it on the graph",
      "text": [
        "Type 3x^4 - 2x + 5 in the Explorer and open How we got f'. It names each rule it uses.",
        "Move the point to x = 1. The slope you read should match your own work."
      ]
    },
    "workedExample": {
      "title": "A worked example",
      "text": [
        "Take f(x) = 3x^4 - 2x + 5. Differentiate each term: 3 * 4x^3 = 12x^3, then -2, then 0.",
        "So f'(x) = 12x^3 - 2. At x = 1 the slope is 12 - 2 = 10."
      ]
    },
    "application": {
      "title": "Where it is used",
      "text": [
        "Polynomials model projectile paths, costs and simple growth. Their slopes tell you how fast the quantity changes.",
        "A computer can differentiate a polynomial term by term in a loop, because of these rules."
      ]
    },
    "practice": {
      "title": "Try it yourself",
      "text": [
        "Find each slope with the three rules. The graph shows the tangent line.",
        "You get two tries for each exercise."
      ]
    }
  },
  "definitions": [
    {
      "term": "Power rule",
      "text": "The derivative of x^n is n times x^(n - 1)."
    },
    {
      "term": "Constant multiple rule",
      "text": "A number multiplying a function stays in front when you differentiate."
    },
    {
      "term": "Sum rule",
      "text": "Differentiate each term of a sum on its own, then add the results."
    }
  ],
  "expressions": [
    "x^2",
    "x^3",
    "3x^4 - 2x + 5"
  ],
  "notation": [
    {
      "symbol": "d/dx x^n = n x^(n-1)",
      "meaning": "The power rule."
    },
    {
      "symbol": "(c f)' = c f'",
      "meaning": "The constant multiple rule."
    },
    {
      "symbol": "(f + g)' = f' + g'",
      "meaning": "The sum rule."
    }
  ],
  "visualisation": {
    "kind": "function-and-derivative",
    "expression": "3x^4 - 2x + 5",
    "xRange": [
      -2,
      2
    ],
    "selectedX": 1,
    "showTangent": true,
    "showDerivative": true
  },
  "parameters": [],
  "workedExamples": [
    {
      "title": "Slope of 3x^4 - 2x + 5 at x = 1",
      "expression": "3x^4 - 2x + 5",
      "x0": 1,
      "steps": [
        "Differentiate term by term: 3x^4 gives 12x^3, -2x gives -2, and 5 gives 0.",
        "So f'(x) = 12x^3 - 2. At x = 1 the slope is 12 - 2 = 10.",
        "The point is (1, 6), so the tangent line is y = 6 + 10(x - 1) = 10x - 4."
      ],
      "slope": 10,
      "line": "y = 10x - 4"
    },
    {
      "title": "Slope of x^3 at x = 2",
      "expression": "x^3",
      "x0": 2,
      "steps": [
        "The power rule gives 3x^2. At x = 2 the slope is 3 * 4 = 12.",
        "The point is (2, 8), so the tangent line is y = 8 + 12(x - 2) = 12x - 16."
      ],
      "slope": 12,
      "line": "y = 12x - 16"
    }
  ],
  "exercises": [
    {
      "prompt": "Find the slope of f(x) = x^5 at x = 1.",
      "expression": "x^5",
      "x0": 1,
      "answer": 5,
      "hint": "The power rule gives 5x^4. Put x = 1 in."
    },
    {
      "prompt": "Find the slope of f(x) = 4x^3 - x at x = 1.",
      "expression": "4x^3 - x",
      "x0": 1,
      "answer": 11,
      "hint": "Differentiate each term: 12x^2 - 1. Put x = 1 in."
    },
    {
      "prompt": "Find the slope of f(x) = 2x^2 + 3x + 1 at x = 2.",
      "expression": "2x^2 + 3x + 1",
      "x0": 2,
      "answer": 11,
      "hint": "The derivative is 4x + 3. Put x = 2 in."
    }
  ],
  "applications": [
    {
      "title": "Fast formulas",
      "text": "Engineers use these rules to get a slope from a formula in one line instead of measuring it."
    }
  ],
  "related": [
    "derivative",
    "optimisation"
  ]
}
