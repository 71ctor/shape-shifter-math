// parse.ts: reads a Graph Lab formula into a tree (AST). It never runs the text
// as code: the tree is only ever calculated by evaluate.ts.
//
// Precedence, lowest to highest:
//   relation (= < > <= >=)  →  + −  →  × ÷ and implicit ×  →  unary −  →  ^  →  primary
// ^ is right-associative and binds tighter than unary minus, so -x^2 = −(x²).

export type Node =
  | { type: 'num'; value: number }
  | { type: 'var'; name: string } // a single letter a–z, or 'theta'
  | { type: 'const'; name: 'pi' | 'e' }
  | { type: 'neg'; arg: Node }
  | { type: 'bin'; op: '+' | '-' | '*' | '/' | '^'; left: Node; right: Node }
  | { type: 'call'; name: string; args: Node[] } // built-ins, and |…| as 'abs'

export type RelOp = '=' | '<' | '>' | '<=' | '>='
export interface Relation {
  left: Node
  op: RelOp | null
  right: Node | null
}
export type ParseResult = { ok: true; relation: Relation } | { ok: false; error: string; position: number }

export const BUILTINS: readonly string[] = [
  'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sqrt', 'cbrt', 'abs',
  'ln', 'log', 'exp', 'floor', 'ceil', 'round', 'sign', 'min', 'max',
]
const MULTI_ARG = new Set(['min', 'max'])
// Names that a run of letters is split into, longest first (so 'asin' wins over 'a').
const NAMES = [...BUILTINS, 'pi', 'theta'].sort((a, b) => b.length - a.length)

import { fromSuperscripts } from './superscript.ts'

// Turns typed maths symbols into plain ones and makes everything lower case.
export function normalize(text: string): string {
  const swaps: Record<string, string> = {
    '·': '*', '×': '*', '−': '-', '÷': '/',
    'π': 'pi', 'θ': 'theta', '≤': '<=', '≥': '>=',
  }
  return [...fromSuperscripts(text).toLowerCase()].map((ch) => swaps[ch] ?? ch).join('')
}

// ---------------------------------------------------------------------------
// Tokens

type Token =
  | { kind: 'num'; value: number; pos: number; text: string }
  | { kind: 'name'; name: string; pos: number; text: string }
  | { kind: 'op' | 'rel' | '(' | ')' | '|' | ',' | 'end'; pos: number; text: string }

class ParseFail extends Error {
  readonly position: number
  constructor(message: string, position: number) {
    super(message)
    this.position = position
  }
}

function tokenize(src: string): Token[] {
  const tokens: Token[] = []
  let i = 0
  while (i < src.length) {
    const ch = src[i]
    if (ch === ' ' || ch === '\t') { i++; continue }
    const number = /^(\d+\.?\d*|\.\d+)/.exec(src.slice(i))
    if (number) {
      tokens.push({ kind: 'num', value: Number(number[0]), pos: i, text: number[0] })
      i += number[0].length
      continue
    }
    if (/[a-z]/.test(ch)) {
      // A run of letters: built-in names and constants first, longest match, else one letter.
      const rest = src.slice(i)
      const name = NAMES.find((n) => rest.startsWith(n)) ?? ch
      tokens.push({ kind: 'name', name, pos: i, text: name })
      i += name.length
      continue
    }
    const two = src.slice(i, i + 2)
    if (two === '<=' || two === '>=') { tokens.push({ kind: 'rel', pos: i, text: two }); i += 2; continue }
    if ('=<>'.includes(ch)) { tokens.push({ kind: 'rel', pos: i, text: ch }); i++; continue }
    if ('+-*/^'.includes(ch)) { tokens.push({ kind: 'op', pos: i, text: ch }); i++; continue }
    if ('()|,'.includes(ch)) { tokens.push({ kind: ch as '(' | ')' | '|' | ',', pos: i, text: ch }); i++; continue }
    throw new ParseFail(`Unknown symbol ${ch}`, i)
  }
  tokens.push({ kind: 'end', pos: src.length, text: '' })
  return tokens
}

// ---------------------------------------------------------------------------
// Parser

// userFns: letters defined as functions in other rows (g(x) = …), so g(x+1)
// is a call and not g·(x+1).
export function parseRow(text: string, userFns: ReadonlySet<string> = new Set()): ParseResult {
  try {
    const src = normalize(text)
    const p = new Parser(tokenize(src), userFns)
    return { ok: true, relation: p.row() }
  } catch (e) {
    if (e instanceof ParseFail) return { ok: false, error: e.message, position: e.position }
    throw e
  }
}

class Parser {
  private i = 0
  private absDepth = 0 // how many |…| are open, so a | knows whether it opens or closes
  private readonly tokens: Token[]
  private readonly userFns: ReadonlySet<string>
  constructor(tokens: Token[], userFns: ReadonlySet<string>) {
    this.tokens = tokens
    this.userFns = userFns
  }

  // A method, not a getter, so TypeScript does not assume it stays the same after take().
  private peek(): Token {
    return this.tokens[this.i]
  }
  private take(): Token {
    return this.tokens[this.i++]
  }

  row(): Relation {
    if (this.peek().kind === 'end') throw new ParseFail('Type a formula', 0)
    const left = this.expr()
    if (this.peek().kind === 'rel') {
      const op = this.take().text as RelOp
      const right = this.expr()
      if (this.peek().kind === 'rel') throw new ParseFail('Use only one = or < in a formula', this.peek().pos)
      this.finish()
      return { left, op, right }
    }
    this.finish()
    return { left, op: null, right: null }
  }

  private finish(): void {
    const t = this.peek()
    if (t.kind === 'end') return
    if (t.kind === ')') throw new ParseFail('Extra closing bracket )', t.pos)
    throw new ParseFail(`Unexpected ${t.text}`, t.pos)
  }

  private expr(): Node {
    let left = this.term()
    while (this.peek().kind === 'op' && (this.peek().text === '+' || this.peek().text === '-')) {
      const op = this.take().text as '+' | '-'
      left = { type: 'bin', op, left, right: this.term() }
    }
    return left
  }

  // × ÷ and implicit multiplication (2x, 2(x+1), x sin(x), ab).
  private term(): Node {
    let left = this.unary()
    while (true) {
      const t = this.peek()
      if (t.kind === 'op' && (t.text === '*' || t.text === '/')) {
        this.take()
        left = { type: 'bin', op: t.text as '*' | '/', left, right: this.unary() }
      } else if (this.startsPrimary(t)) {
        left = { type: 'bin', op: '*', left, right: this.unary() }
      } else {
        return left
      }
    }
  }

  // A | in operator position closes an open |…|, so it only starts a new
  // primary when no |…| is open.
  private startsPrimary(t: Token): boolean {
    return t.kind === 'num' || t.kind === 'name' || t.kind === '(' || (t.kind === '|' && this.absDepth === 0)
  }

  private unary(): Node {
    const t = this.peek()
    if (t.kind === 'op' && (t.text === '-' || t.text === '+')) {
      this.take()
      const arg = this.unary()
      return t.text === '-' ? { type: 'neg', arg } : arg
    }
    return this.power()
  }

  private power(): Node {
    const base = this.primary()
    if (this.peek().kind === 'op' && this.peek().text === '^') {
      this.take()
      return { type: 'bin', op: '^', left: base, right: this.unary() } // unary → right-associative, allows 2^-1
    }
    return base
  }

  private primary(): Node {
    const t = this.take()
    switch (t.kind) {
      case 'num':
        return { type: 'num', value: t.value }
      case 'name':
        return this.name(t)
      case '(': {
        const inner = this.expr()
        this.close(')', 'Missing closing bracket )', t)
        return inner
      }
      case '|': {
        this.absDepth++
        const inner = this.expr()
        this.close('|', 'Missing closing |', t)
        this.absDepth--
        return { type: 'call', name: 'abs', args: [inner] }
      }
      default: {
        const before = this.tokens[this.i - 2]
        const message = before ? `Something is missing after ${before.text}` : `Unexpected ${t.text}`
        throw new ParseFail(message, t.pos)
      }
    }
  }

  private close(kind: ')' | '|', message: string, opener: Token): void {
    if (this.peek().kind !== kind) throw new ParseFail(message, this.peek().kind === 'end' ? opener.pos : this.peek().pos)
    this.take()
  }

  private name(t: Extract<Token, { kind: 'name' }>): Node {
    if (t.name === 'pi' || t.name === 'e') return { type: 'const', name: t.name }
    if (this.userFns.has(t.name) && this.peek().kind === '(') {
      this.take()
      const arg = this.expr()
      if (this.peek().kind !== ')') throw new ParseFail(`Missing closing bracket ) after ${t.name}(`, t.pos)
      this.take()
      return { type: 'call', name: t.name, args: [arg] }
    }
    if (!BUILTINS.includes(t.name)) return { type: 'var', name: t.name } // a single letter or theta
    // A built-in: sin(x), min(a, b), or without brackets: sinx = sin(x).
    if (this.peek().kind !== '(') return { type: 'call', name: t.name, args: [this.power()] }
    this.take()
    const args = [this.expr()]
    while (this.peek().kind === ',') {
      this.take()
      args.push(this.expr())
    }
    if (this.peek().kind !== ')') throw new ParseFail(`Missing closing bracket ) after ${t.name}(`, t.pos)
    this.take()
    if (!MULTI_ARG.has(t.name) && args.length !== 1) throw new ParseFail(`${t.name} takes one input`, t.pos)
    return { type: 'call', name: t.name, args }
  }
}
