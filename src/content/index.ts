// index.ts: the list of all concepts. Add a new topic by adding its file and listing it here.
import type { Concept } from './schema.ts'
import { derivative } from './concepts/derivative.ts'

export const CONCEPTS: readonly Concept[] = [derivative]

export function getConcept(id: string): Concept | undefined {
  return CONCEPTS.find((c) => c.id === id)
}
