// The product and quotient rules. Plain data: no DOM code, no logic.
import type { Concept } from '../schema.ts'

export const productQuotientRules: Concept = {
  "id": "product-quotient-rules",
  "title": "The product and quotient rules",
  "topic": "Product and quotient rules",
  "category": "Calculus",
  "difficulty": "intermediate",
  "prerequisites": [
    "derivative"
  ],
  "objectives": [
    "Know that the derivative of a product is not the product of derivatives.",
    "Use the product rule and the quotient rule to find a slope.",
    "Check each answer on the graph."
  ],
  "explanation": {
    "intuition": {
      "title": "Two parts that both change",
      "text": [
        "A rectangle has width u and height v. If both grow a little, the area grows in two ways. The width change adds a thin strip along the height, and the height change adds a strip along the width.",
        "That is why the product rule has two terms. A quotient behaves in a similar way, with a twist."
      ]
    },
    "visualisation": {
      "title": "A product curve",
      "text": [
        "Take f(x) = x^2 * (x + 1). It is the product of u = x^2 and v = x + 1.",
        "If you wrongly multiply the derivatives you get 2x * 1 = 2x. The graph shows a very different slope, so that shortcut fails."
      ]
    },
    "definition": {
      "title": "The rules",
      "text": [
        "Product rule: (u v)' = u' v + u v'.",
        "Quotient rule: (u / v)' = (u' v - u v') / v^2, as long as v is not 0.",
        "Order matters in the quotient rule because of the minus sign. Say it as \"low d high minus high d low, over low squared\"."
      ]
    },
    "interaction": {
      "title": "Check it on the graph",
      "text": [
        "Type x^2*(x + 1) in the Explorer and open How we got f'. It names the Product rule.",
        "Then type x/(x + 1) and look for the Quotient rule."
      ]
    },
    "workedExample": {
      "title": "A worked example",
      "text": [
        "Take f(x) = x^2 * (x + 1) at x = 1. Here u = x^2 and v = x + 1, so u' = 2x and v' = 1.",
        "f'(1) = 2 * 2 + 1 * 1 = 5."
      ]
    },
    "application": {
      "title": "Where it is used",
      "text": [
        "Many quantities are products, such as revenue = price times quantity. Both can change at once.",
        "Ratios such as speed = distance / time or density = mass / volume use the quotient rule."
      ]
    },
    "practice": {
      "title": "Try it yourself",
      "text": [
        "Find each slope with the product or quotient rule. The graph shows the tangent line.",
        "You get two tries for each exercise."
      ]
    }
  },
  "definitions": [
    {
      "term": "Product rule",
      "text": "The derivative of u times v is u' v plus u v'."
    },
    {
      "term": "Quotient rule",
      "text": "The derivative of u over v is (u' v minus u v') over v squared."
    },
    {
      "term": "Denominator",
      "text": "The bottom of a fraction. It must not be 0."
    }
  ],
  "expressions": [
    "x^2*(x + 1)",
    "x/(x + 1)",
    "(3x + 1)/(x + 1)"
  ],
  "notation": [
    {
      "symbol": "(u v)' = u' v + u v'",
      "meaning": "The product rule."
    },
    {
      "symbol": "(u/v)' = (u' v - u v') / v^2",
      "meaning": "The quotient rule."
    }
  ],
  "visualisation": {
    "kind": "function-and-derivative",
    "expression": "x^2*(x + 1)",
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
      "title": "Slope of x^2 (x + 1) at x = 1",
      "expression": "x^2*(x + 1)",
      "x0": 1,
      "steps": [
        "Let u = x^2 and v = x + 1. Then u' = 2x and v' = 1.",
        "The product rule gives u' v + u v' = 2x(x + 1) + x^2. At x = 1 this is 4 + 1 = 5.",
        "The point is (1, 2), so the tangent line is y = 2 + 5(x - 1) = 5x - 3."
      ],
      "slope": 5,
      "line": "y = 5x - 3"
    },
    {
      "title": "Slope of x / (x + 1) at x = 0",
      "expression": "x/(x + 1)",
      "x0": 0,
      "steps": [
        "Let u = x and v = x + 1. Then u' = 1 and v' = 1.",
        "The quotient rule gives (1(x + 1) - x * 1) / (x + 1)^2 = 1 / (x + 1)^2. At x = 0 this is 1.",
        "The point is (0, 0), so the tangent line is y = x."
      ],
      "slope": 1,
      "line": "y = x"
    }
  ],
  "exercises": [
    {
      "prompt": "Find the slope of f(x) = x^3 * (2x + 1) at x = 1.",
      "expression": "x^3*(2x + 1)",
      "x0": 1,
      "answer": 11,
      "hint": "Product rule: 3x^2(2x + 1) + x^3 * 2. Put x = 1 in."
    },
    {
      "prompt": "Find the slope of f(x) = (3x + 1) / (x + 1) at x = 0.",
      "expression": "(3x + 1)/(x + 1)",
      "x0": 0,
      "answer": 2,
      "hint": "Quotient rule: (3(x + 1) - (3x + 1)) / (x + 1)^2 = 2 / (x + 1)^2."
    },
    {
      "prompt": "Find the slope of f(x) = x * sin(x) at x = 0.",
      "expression": "x*sin(x)",
      "x0": 0,
      "answer": 0,
      "hint": "Product rule: 1 * sin(x) + x * cos(x). Put x = 0 in."
    }
  ],
  "applications": [
    {
      "title": "Rates of rates",
      "text": "Revenue, density and speed are products or ratios. These rules say how fast they change when each part changes."
    }
  ],
  "related": [
    "derivative",
    "optimisation"
  ]
}
