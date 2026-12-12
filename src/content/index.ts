// index.ts: the list of all concepts. Add a new topic by adding its file and listing it here.
import type { Concept } from './schema.ts'
import { derivative } from './concepts/derivative.ts'
import { riemannSum } from './concepts/riemann-sum.ts'

export const CONCEPTS: readonly Concept[] = [derivative, riemannSum]

export function getConcept(id: string): Concept | undefined {
  return CONCEPTS.find((c) => c.id === id)
}
