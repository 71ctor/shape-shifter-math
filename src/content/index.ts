// index.ts: the list of all concepts. Add a new topic by adding its file and listing it here.
import type { Concept } from './schema.ts'
import { derivative } from './concepts/derivative.ts'
import { riemannSum } from './concepts/riemann-sum.ts'
import { limits } from './concepts/limits.ts'
import { optimisation } from './concepts/optimisation.ts'
import { fundamentalTheorem } from './concepts/fundamental-theorem.ts'
import { antiderivativeRules } from './concepts/antiderivative-rules.ts'
import { standardDerivatives } from './concepts/standard-derivatives.ts'
import { productQuotientRules } from './concepts/product-quotient-rules.ts'
import { powerRule } from './concepts/power-rule.ts'
import { chainRule } from './concepts/chain-rule.ts'

export const CONCEPTS: readonly Concept[] = [limits, derivative, riemannSum, fundamentalTheorem, optimisation, chainRule, powerRule, productQuotientRules, standardDerivatives, antiderivativeRules]

export function getConcept(id: string): Concept | undefined {
  return CONCEPTS.find((c) => c.id === id)
}
