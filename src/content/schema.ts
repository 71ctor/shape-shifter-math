// schema.ts: the shape of one learning concept, matching section 7.4 of the vision document.
// Content is data, so a new topic is a new file in src/content/concepts/, not new app code.
// No DOM code and no external library here.

export type Difficulty = 'beginner' | 'intermediate' | 'advanced'

// The seven steps of an explanation, in teaching order (vision document 3.4).
export const STEP_KEYS = ['intuition', 'visualisation', 'definition', 'interaction', 'workedExample', 'application', 'practice'] as const
export type StepKey = (typeof STEP_KEYS)[number]

export interface ExplanationStep {
  title: string
  text: string[] // short paragraphs
}

export interface Definition {
  term: string
  text: string
}

export interface NotationItem {
  symbol: string
  meaning: string
}

export type Rule = 'left' | 'right' | 'midpoint'
export const RULES: readonly Rule[] = ['left', 'right', 'midpoint']

// A lesson about slopes: the explorer with a point and a tangent line.
export interface SlopeVisualisation {
  kind: 'function-and-derivative'
  expression: string // the function the explorer starts with
  xRange: [number, number]
  selectedX: number
  showTangent: boolean
  showDerivative: boolean
}

// A lesson about area: rectangles under a curve, drawn like the Integration view.
export interface AreaVisualisation {
  kind: 'riemann-sum'
  expression: string
  xRange: [number, number]
  a: number // lower bound
  b: number // upper bound
  n: number // number of rectangles
  rule: Rule
}

export type VisualisationConfig = SlopeVisualisation | AreaVisualisation

export interface InteractiveParameter {
  name: string
  label: string
  min: number
  max: number
  step: number
  default: number
}

export interface SlopeExample {
  kind?: 'slope'
  title: string
  expression: string
  x0: number
  steps: string[]
  slope: number // the slope the example states at x0
  line: string // the tangent line the example states, for example "y = 6x - 9"
}

export interface AreaExample {
  kind: 'area'
  title: string
  expression: string
  a: number
  b: number
  n: number
  rule: Rule
  steps: string[]
  sum: number // the approximate sum the example states
}

export type WorkedExample = SlopeExample | AreaExample

export interface SlopeExercise {
  kind?: 'slope'
  prompt: string
  expression: string
  x0: number
  answer: number // the slope at x0 (0 when noSlope is true)
  hint: string
  noSlope?: boolean // true when the point has no slope (a corner, a gap): the answer is the "No slope here" button
}

// Asks for the Riemann sum ('sum') or the exact area ('exact'). The engine works the answer out.
export interface AreaExercise {
  kind: 'area'
  prompt: string
  expression: string
  a: number
  b: number
  n: number
  rule: Rule
  ask: 'sum' | 'exact'
  answer: number // what the engine finds, kept so a test can compare
  hint: string
}

export type Exercise = SlopeExercise | AreaExercise

export interface Application {
  title: string
  text: string
}

export interface Concept {
  id: string
  title: string
  topic?: string // short name used in sentences such as "This lesson builds on Derivatives"
  category: string
  difficulty: Difficulty
  prerequisites: string[] // ids of other concepts
  objectives: string[]
  explanation: Record<StepKey, ExplanationStep>
  definitions: Definition[]
  expressions: string[] // key formulas, in parser notation
  notation: NotationItem[]
  visualisation: VisualisationConfig
  parameters: InteractiveParameter[]
  workedExamples: WorkedExample[]
  exercises: Exercise[]
  applications: Application[]
  related: string[] // ids of other concepts
}

// Topics that exist in the long term plan. A concept may name them as prerequisites or
// related topics before their own file exists.
export const CATALOG_IDS: readonly string[] = [
  'numbers', 'functions', 'graphs', 'transformations', 'slope', 'limits', 'derivative',
  'integration', 'vectors', 'matrices', 'probability', 'statistics', 'optimisation', 'differential-equations',
]

export type Validation = { ok: true } | { ok: false; errors: string[] }

const isString = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const isStringList = (v: unknown, min = 1): v is string[] => Array.isArray(v) && v.length >= min && v.every(isString)
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

// a below b, n a whole number from 1 to 1000, and a known rule.
function validArea(v: Record<string, unknown>): boolean {
  return isNumber(v.a) && isNumber(v.b) && (v.a as number) < (v.b as number) && Number.isInteger(v.n) && (v.n as number) >= 1 && (v.n as number) <= 1000 && RULES.includes(v.rule as Rule)
}

// Checks a concept against the schema. `knownIds` are the ids a prerequisite or related
// entry may point to (the catalogue plus the concepts that exist).
export function validateConcept(input: unknown, knownIds: readonly string[] = CATALOG_IDS): Validation {
  const errors: string[] = []
  const need = (ok: boolean, message: string) => { if (!ok) errors.push(message) }
  if (!isObject(input)) return { ok: false, errors: ['The concept must be an object.'] }
  const c = input

  need(isString(c.id) && /^[a-z0-9-]+$/.test(c.id as string), 'id must be lower case letters, digits and dashes.')
  need(isString(c.title), 'title is missing.')
  need(isString(c.category), 'category is missing.')
  need(['beginner', 'intermediate', 'advanced'].includes(c.difficulty as string), 'difficulty must be beginner, intermediate or advanced.')
  need(isStringList(c.objectives), 'objectives must list at least one objective.')
  need(isStringList(c.expressions), 'expressions must list at least one expression.')

  for (const key of ['prerequisites', 'related'] as const) {
    const list = c[key]
    if (!Array.isArray(list) || !list.every(isString)) errors.push(`${key} must be a list of concept ids.`)
    else for (const id of list as string[]) need(id !== c.id && knownIds.includes(id), `${key} has an unknown or self id: ${id}.`)
  }

  if (!isObject(c.explanation)) errors.push('explanation is missing.')
  else {
    for (const key of STEP_KEYS) {
      const step = (c.explanation as Record<string, unknown>)[key]
      need(isObject(step) && isString(step.title) && isStringList(step.text), `explanation.${key} needs a title and at least one paragraph.`)
    }
  }

  need(Array.isArray(c.definitions) && c.definitions.length >= 1 && c.definitions.every((d) => isObject(d) && isString(d.term) && isString(d.text)), 'definitions need at least one term with text.')
  need(Array.isArray(c.notation) && c.notation.length >= 1 && c.notation.every((n) => isObject(n) && isString(n.symbol) && isString(n.meaning)), 'notation needs at least one symbol with a meaning.')

  const v = c.visualisation
  const validRange = (r: unknown) => Array.isArray(r) && r.length === 2 && isNumber(r[0]) && isNumber(r[1]) && (r[0] as number) < (r[1] as number)
  if (isObject(v) && v.kind === 'riemann-sum') {
    need(isString(v.expression) && validRange(v.xRange) && validArea(v), 'visualisation (riemann-sum) needs expression, a valid xRange, a below b, a whole n from 1 to 1000 and a rule.')
  } else {
    need(
      isObject(v) && v.kind === 'function-and-derivative' && isString(v.expression) && validRange(v.xRange) &&
        isNumber(v.selectedX) && typeof v.showTangent === 'boolean' && typeof v.showDerivative === 'boolean',
      'visualisation needs kind, expression, a valid xRange, selectedX, showTangent and showDerivative.',
    )
  }

  need(
    Array.isArray(c.parameters) &&
      c.parameters.every((p) => isObject(p) && isString(p.name) && isString(p.label) && isNumber(p.min) && isNumber(p.max) && isNumber(p.step) && isNumber(p.default) && (p.min as number) < (p.max as number) && (p.default as number) >= (p.min as number) && (p.default as number) <= (p.max as number) && (p.step as number) > 0),
    'parameters must each have a name, label, min below max, a positive step and a default inside the range.',
  )

  need(
    Array.isArray(c.workedExamples) && c.workedExamples.length >= 1 &&
      c.workedExamples.every((e) => isObject(e) && isString(e.title) && isString(e.expression) && isStringList(e.steps) &&
        (e.kind === 'area' ? validArea(e) && isNumber(e.sum) : isNumber(e.x0) && isNumber(e.slope) && isString(e.line))),
    'workedExamples need at least one example: slope examples with x0, slope and line, area examples with a, b, n, rule and sum.',
  )
  need(
    Array.isArray(c.exercises) && c.exercises.length >= 1 &&
      c.exercises.every((e) => isObject(e) && isString(e.prompt) && isString(e.expression) && isNumber(e.answer) && isString(e.hint) &&
        (e.kind === 'area'
          ? validArea(e) && (e.ask === 'sum' || e.ask === 'exact')
          : isNumber(e.x0) && (e.noSlope === undefined || typeof e.noSlope === 'boolean'))),
    'exercises need at least one exercise: slope exercises with x0, area exercises with a, b, n, rule and ask.',
  )
  need(Array.isArray(c.applications) && c.applications.length >= 1 && c.applications.every((a) => isObject(a) && isString(a.title) && isString(a.text)), 'applications need at least one entry with title and text.')

  return errors.length === 0 ? { ok: true } : { ok: false, errors }
}
