// The basic antiderivative rules. Plain data: no DOM code, no logic.
import type { Concept } from '../schema.ts'

export const antiderivativeRules: Concept = {
  "id": "antiderivative-rules",
  "title": "Basic antiderivative rules",
  "topic": "Antiderivative rules",
  "category": "Calculus",
  "difficulty": "intermediate",
  "prerequisites": [
    "derivative",
    "integration"
  ],
  "objectives": [
    "Reverse the power rule to find an antiderivative.",
    "Use the constant multiple and sum rules for antiderivatives.",
    "Know the antiderivatives of cos, sin, exp and 1/x (the lesson practises sin and cos)."
  ],
  "explanation": {
    "intuition": {
      "title": "Undo the derivative",
      "text": [
        "Differentiation takes a function and gives its slope. An antiderivative goes the other way. You are given the slope function and you find the original.",
        "You can always check your answer by differentiating it. If you get back the starting function, it is right."
      ]
    },
    "visualisation": {
      "title": "Area from an antiderivative",
      "text": [
        "Take f(x) = x^3 from 0 to 2. An antiderivative is F(x) = x^4 / 4.",
        "The exact area is F(2) - F(0) = 4. The midpoint sum with 4 rectangles is 3.875, close to 4."
      ]
    },
    "definition": {
      "title": "The rules",
      "text": [
        "Power: an antiderivative of x^n is x^(n + 1) / (n + 1), for n not equal to -1.",
        "Constant multiple and sum: pull constants out and add the parts.",
        "sin(x) gives -cos(x). cos(x) gives sin(x). exp(x) gives exp(x). 1/x gives ln(x), for x > 0.",
        "Any constant can be added, so we write + C when we do not use bounds. The C cancels in F(b) - F(a)."
      ]
    },
    "interaction": {
      "title": "Check it in the Integration view",
      "text": [
        "Open Area and type x^3 with bounds 0 and 2. Add rectangles and watch the sum approach 4.",
        "Differentiate your F by hand. It must give back f."
      ]
    },
    "workedExample": {
      "title": "A worked example",
      "text": [
        "Take f(x) = x^3 from 0 to 2. Add 1 to the power and divide by it to get F(x) = x^4 / 4.",
        "F(2) - F(0) = 16/4 - 0 = 4."
      ]
    },
    "application": {
      "title": "Where it is used",
      "text": [
        "Total distance from a speed, total energy from a power and total cost from a rate are all areas.",
        "These rules give the exact total when a formula is available."
      ]
    },
    "practice": {
      "title": "Try it yourself",
      "text": [
        "Find an antiderivative and use it to get each exact area.",
        "You get two tries for each exercise."
      ]
    }
  },
  "definitions": [
    {
      "term": "Antiderivative",
      "text": "A function F whose derivative is f. Many work, and they differ by a constant."
    },
    {
      "term": "+ C",
      "text": "The unknown constant added to an antiderivative. It cancels when you use bounds."
    },
    {
      "term": "Reverse power rule",
      "text": "Raise the power by 1, then divide by the new power."
    }
  ],
  "expressions": [
    "x^3",
    "3x^2",
    "cos(x)",
    "1/x"
  ],
  "notation": [
    {
      "symbol": "∫ x^n dx = x^(n+1)/(n+1) + C",
      "meaning": "The reverse power rule, for n not equal to -1."
    },
    {
      "symbol": "∫ 1/x dx = ln(x) + C",
      "meaning": "The special case that the power rule cannot do."
    }
  ],
  "visualisation": {
    "kind": "riemann-sum",
    "expression": "x^3",
    "xRange": [
      -1,
      3
    ],
    "a": 0,
    "b": 2,
    "n": 4,
    "rule": "midpoint"
  },
  "parameters": [],
  "workedExamples": [
    {
      "kind": "area",
      "title": "Area under x^3 from 0 to 2, midpoint rule, 4 rectangles",
      "expression": "x^3",
      "a": 0,
      "b": 2,
      "n": 4,
      "rule": "midpoint",
      "steps": [
        "Each strip is 0.5 wide. The midpoints are 0.25, 0.75, 1.25 and 1.75.",
        "The cubes add up to 7.75, so the sum is 7.75 * 0.5 = 3.875.",
        "The exact area uses F(x) = x^4 / 4. F(2) - F(0) = 4. The sum is close to 4."
      ],
      "sum": 3.875
    }
  ],
  "exercises": [
    {
      "kind": "area",
      "prompt": "Find the exact area under f(x) = 3x^2 from 0 to 2. Use the reverse power rule.",
      "expression": "3x^2",
      "a": 0,
      "b": 2,
      "n": 8,
      "rule": "midpoint",
      "ask": "exact",
      "answer": 8,
      "hint": "F(x) = x^3. Work out F(2) minus F(0)."
    },
    {
      "kind": "area",
      "prompt": "Find the exact area under f(x) = x^3 from 0 to 2.",
      "expression": "x^3",
      "a": 0,
      "b": 2,
      "n": 8,
      "rule": "midpoint",
      "ask": "exact",
      "answer": 4,
      "hint": "F(x) = x^4 / 4. Work out F(2) minus F(0)."
    },
    {
      "kind": "area",
      "prompt": "Find the exact area under f(x) = sin(x) from 0 to pi. You may type pi.",
      "expression": "sin(x)",
      "a": 0,
      "b": 3.141592653589793,
      "n": 8,
      "rule": "midpoint",
      "ask": "exact",
      "answer": 2,
      "hint": "An antiderivative of sin(x) is -cos(x). Work out -cos(pi) minus -cos(0)."
    }
  ],
  "applications": [
    {
      "title": "Totals from rates",
      "text": "Distance from speed and energy from power are areas. These rules find them exactly."
    }
  ],
  "related": [
    "derivative",
    "integration"
  ]
}
