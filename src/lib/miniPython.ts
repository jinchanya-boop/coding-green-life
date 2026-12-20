// A small Python runner for Mission 6: variables, for, while, if/elif/else, print, lists, len, range.
// It follows real Python (indentation, error names), and explains each error in Thai.

export type PyValue = number | string | boolean | PyValue[]

export interface PyError {
  kind: string
  line: number
  message: string
}

/** Variables at the end of one round of an outermost for loop */
export interface PyRound {
  item: string
  vars: Record<string, string>
}

export interface PyResult {
  prints: string[]
  rounds: PyRound[]
  /** every variable when the program ended */
  vars: Record<string, PyValue>
  error?: PyError
}

class Fail extends Error {
  kind: string
  line: number
  constructor(kind: string, line: number, message: string) {
    super(message)
    this.kind = kind
    this.line = line
  }
}

const MAX_STEPS = 5000
const KEYWORDS = ['for', 'in', 'if', 'elif', 'else', 'while', 'and', 'or', 'not', 'pass', 'break', 'continue']
const KNOWN_FUNCTIONS = ['print', 'len', 'range', 'str']

// ---------- reading the text ----------

type TokType = 'num' | 'str' | 'name' | 'kw' | 'op'
interface Tok {
  t: TokType
  v: string
}
interface Line {
  no: number
  indent: number
  toks: Tok[]
}

function tokenize(text: string, no: number): Tok[] {
  const toks: Tok[] = []
  let i = 0
  while (i < text.length) {
    const rest = text.slice(i)
    if (/^\s/.test(rest)) {
      i++
      continue
    }
    if (rest[0] === '#') break
    if (rest[0] === '"' || rest[0] === "'") {
      const end = text.indexOf(rest[0], i + 1)
      if (end === -1) throw new Fail('SyntaxError', no, `ข้อความยังไม่ปิดเครื่องหมายคำพูด ต้องมี ${rest[0]} ทั้งหน้าและหลัง`)
      toks.push({ t: 'str', v: text.slice(i + 1, end) })
      i = end + 1
      continue
    }
    const num = /^\d+(\.\d+)?/.exec(rest)
    if (num) {
      if (num[1]) throw new Fail('ยังไม่รองรับ', no, 'ด่านนี้ใช้เฉพาะเลขจำนวนเต็ม')
      if (/^[A-Za-z_]/.test(rest.slice(num[0].length))) throw new Fail('SyntaxError', no, 'ชื่อตัวแปรขึ้นต้นด้วยตัวเลขไม่ได้')
      toks.push({ t: 'num', v: num[0] })
      i += num[0].length
      continue
    }
    const word = /^[A-Za-z_]\w*/.exec(rest)
    if (word) {
      const v = word[0]
      toks.push({ t: KEYWORDS.includes(v) ? 'kw' : 'name', v })
      i += v.length
      continue
    }
    const op = /^(==|!=|<=|>=|\+=|-=|\*=|\/\/|[-+*%<>=()[\],:.])/.exec(rest)
    if (!op) {
      if (/^[\u0E00-\u0E7F]/.test(rest)) throw new Fail('SyntaxError', no, 'มีตัวอักษรไทยอยู่นอกเครื่องหมายคำพูด ลองเช็กว่าแป้นพิมพ์เป็นภาษาอังกฤษหรือยัง')
      throw new Fail('SyntaxError', no, `มีเครื่องหมาย ${rest[0]} ที่ใช้ตรงนี้ไม่ได้`)
    }
    toks.push({ t: 'op', v: op[0] })
    i += op[0].length
  }
  return toks
}

function readLines(source: string): Line[] {
  const lines: Line[] = []
  // phone keyboards like to type curly quotes and non-breaking spaces
  const clean = source.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\u00A0/g, ' ').replace(/\t/g, '    ')
  clean.split(/\r?\n/).forEach((raw, i) => {
    const toks = tokenize(raw, i + 1)
    if (toks.length) lines.push({ no: i + 1, indent: raw.length - raw.trimStart().length, toks })
  })
  return lines
}

// ---------- expressions and statements ----------

type Expr =
  | { k: 'lit'; v: PyValue }
  | { k: 'name'; v: string }
  | { k: 'list'; items: Expr[] }
  | { k: 'index'; of: Expr; at: Expr }
  | { k: 'call'; fn: string; args: Expr[] }
  | { k: 'bin'; op: string; a: Expr; b: Expr }
  | { k: 'cmp'; first: Expr; rest: { op: string; e: Expr }[] }
  | { k: 'and' | 'or'; a: Expr; b: Expr }
  | { k: 'not' | 'neg'; a: Expr }

type Stmt = { line: number } & (
  | { k: 'assign'; name: string; e: Expr; self: boolean }
  | { k: 'expr'; e: Expr }
  | { k: 'for'; name: string; over: Expr; body: Stmt[] }
  | { k: 'while'; cond: Expr; body: Stmt[] }
  | { k: 'if'; arms: { line: number; cond: Expr | null; body: Stmt[] }[] }
  | { k: 'pass' | 'break' | 'continue' }
)

class LineParser {
  toks: Tok[]
  no: number
  i = 0
  constructor(line: Line) {
    this.toks = line.toks
    this.no = line.no
  }
  peek(v?: string) {
    const t = this.toks[this.i]
    return v === undefined ? !!t : !!t && t.t !== 'str' && t.v === v
  }
  take(v: string) {
    if (!this.peek(v)) return false
    this.i++
    return true
  }
  fail(message: string): never {
    throw new Fail('SyntaxError', this.no, message)
  }
  need(v: string, message: string) {
    if (!this.take(v)) this.fail(message)
  }
  name(message: string) {
    const t = this.toks[this.i]
    if (!t || t.t !== 'name') return this.fail(message)
    this.i++
    return t.v
  }

  expr(): Expr {
    let a = this.andExpr()
    while (this.take('or')) a = { k: 'or', a, b: this.andExpr() }
    return a
  }
  andExpr(): Expr {
    let a = this.notExpr()
    while (this.take('and')) a = { k: 'and', a, b: this.notExpr() }
    return a
  }
  notExpr(): Expr {
    return this.take('not') ? { k: 'not', a: this.notExpr() } : this.compare()
  }
  compare(): Expr {
    const first = this.sum()
    const rest: { op: string; e: Expr }[] = []
    for (;;) {
      const op = ['==', '!=', '<=', '>=', '<', '>', 'in'].find((o) => this.peek(o))
      if (op) {
        this.i++
        rest.push({ op, e: this.sum() })
      } else if (this.peek('not') && this.toks[this.i + 1]?.v === 'in') {
        this.i += 2
        rest.push({ op: 'not in', e: this.sum() })
      } else break
    }
    return rest.length ? { k: 'cmp', first, rest } : first
  }
  sum(): Expr {
    let a = this.product()
    for (;;) {
      const op = this.take('+') ? '+' : this.take('-') ? '-' : null
      if (!op) return a
      a = { k: 'bin', op, a, b: this.product() }
    }
  }
  product(): Expr {
    let a = this.unary()
    for (;;) {
      const op = this.take('*') ? '*' : this.take('//') ? '//' : this.take('%') ? '%' : null
      if (!op) return a
      a = { k: 'bin', op, a, b: this.unary() }
    }
  }
  unary(): Expr {
    if (this.take('-')) return { k: 'neg', a: this.unary() }
    if (this.take('+')) return this.unary()
    let e = this.atom()
    for (;;) {
      if (this.take('[')) {
        const at = this.expr()
        this.need(']', 'วงเล็บ [ ยังไม่ปิดด้วย ]')
        e = { k: 'index', of: e, at }
      } else if (this.peek('.')) throw new Fail('ยังไม่รองรับ', this.no, 'ตัวรันของด่านนี้ยังไม่รู้จักคำสั่งที่ขึ้นต้นด้วยจุด ลองใช้ for กับ if แทนนะ')
      else return e
    }
  }
  list(close: string): Expr[] {
    const items: Expr[] = []
    while (!this.peek(close)) {
      items.push(this.expr())
      if (!this.take(',')) break
    }
    if (this.peek('=')) throw new Fail('ยังไม่รองรับ', this.no, 'ตัวรันของด่านนี้ยังไม่รู้จักการใส่ = ในวงเล็บ')
    this.need(close, `วงเล็บยังไม่ปิดด้วย ${close} หรือลืมเครื่องหมาย , คั่น`)
    return items
  }
  atom(): Expr {
    const t = this.toks[this.i]
    if (!t) return this.fail('บรรทัดนี้ยังเขียนไม่จบ')
    this.i++
    if (t.t === 'num') return { k: 'lit', v: Number(t.v) }
    if (t.t === 'str') return { k: 'lit', v: t.v }
    if (t.t === 'name') {
      if (t.v === 'True' || t.v === 'False') return { k: 'lit', v: t.v === 'True' }
      if (this.take('(')) return { k: 'call', fn: t.v, args: this.list(')') }
      return { k: 'name', v: t.v }
    }
    if (t.v === '(') {
      const e = this.expr()
      this.need(')', 'วงเล็บ ( ยังไม่ปิดด้วย )')
      return e
    }
    if (t.v === '[') return { k: 'list', items: this.list(']') }
    return this.fail(`${t.v} อยู่ผิดตำแหน่ง`)
  }
  end() {
    if (!this.peek()) return
    const t = this.toks[this.i]
    if (t.v === '=' && t.t === 'op') this.fail('ใช้ = ตรงนี้ไม่ได้ ถ้าต้องการเปรียบเทียบว่าเท่ากันไหม ใช้ ==')
    this.fail(`ไม่เข้าใจตั้งแต่ ${t.t === 'str' ? `"${t.v}"` : t.v} เป็นต้นไป ลองเช็กตัวสะกดและเครื่องหมาย`)
  }
  colon(word: string) {
    if (this.peek('=')) this.fail('การเปรียบเทียบว่าเท่ากันไหม ต้องใช้ == (สองตัว) ส่วน = ตัวเดียวใช้เก็บค่า')
    if (!this.peek()) this.fail(`ท้ายบรรทัด ${word} ต้องมีเครื่องหมาย :`)
    if (!this.take(':')) this.end()
  }
}

// Words from the pseudocode of earlier missions, and Python words in capitals
function hintForWord(word: string): string | null {
  const low = word.toLowerCase()
  if (word === low && !['set', 'output', 'end', 'endif', 'endfor', 'then'].includes(low)) return null
  if (low === 'set') return 'Python ไม่ใช้ SET เขียนชื่อตัวแปร = ค่า ได้เลย เช่น count = 0'
  if (low === 'output') return 'Python ใช้ print( ) แทน OUTPUT'
  if (low.startsWith('end')) return 'Python ไม่ใช้ END ใช้การย่อหน้าบอกว่าบล็อกจบตรงไหน'
  if (KEYWORDS.includes(low) || KNOWN_FUNCTIONS.includes(low)) return `Python ตัวพิมพ์เล็กกับใหญ่ต่างกัน ต้องเขียน ${low} ตัวเล็กทั้งหมด`
  return null
}

function simple(p: LineParser): Stmt {
  const line = p.no
  for (const k of ['pass', 'break', 'continue'] as const) {
    if (p.take(k)) {
      p.end()
      return { k, line }
    }
  }
  const t = p.toks[p.i]
  const next = p.toks[p.i + 1]
  if (t?.t === 'name' && next) {
    const isOp = next.t === 'op'
    if (isOp && ['=', '+=', '-=', '*='].includes(next.v)) {
      p.i += 2
      const start = p.i
      let e = p.expr()
      const self = next.v !== '=' || p.toks.slice(start, p.i).some((x) => x.t === 'name' && x.v === t.v)
      if (next.v !== '=') e = { k: 'bin', op: next.v[0], a: { k: 'name', v: t.v }, b: e }
      p.end()
      return { k: 'assign', name: t.v, e, self, line }
    }
    if (!isOp) p.fail(hintForWord(t.v) ?? `ไม่เข้าใจคำว่า ${t.v} ตรงต้นบรรทัด ลองเช็กตัวสะกด`)
    if (['+', '-'].includes(next.v) && p.toks[p.i + 2]?.v === next.v && p.toks.length === p.i + 3)
      p.fail(`Python ไม่มี ${next.v}${next.v} ใช้ ${t.v} ${next.v}= 1 หรือ ${t.v} = ${t.v} ${next.v} 1`)
  }
  const e = p.expr()
  p.end()
  return { k: 'expr', e, line }
}

function parse(lines: Line[]): Stmt[] {
  let at = 0

  const body = (p: LineParser, word: string, indent: number): Stmt[] => {
    if (p.peek()) return [simple(p)] // body on the same line
    const next = lines[at]
    if (!next || next.indent <= indent)
      throw new Fail('IndentationError', next?.no ?? p.no, `หลังบรรทัด ${word} ที่ลงท้ายด้วย : ต้องมีคำสั่งที่ย่อหน้าเข้าไปอย่างน้อย 1 บรรทัด`)
    return block(next.indent)
  }

  const block = (indent: number): Stmt[] => {
    const out: Stmt[] = []
    while (at < lines.length) {
      const l = lines[at]
      if (l.indent < indent) {
        // Python wants the line to match one of the blocks outside this one
        if (!open.includes(l.indent)) throw new Fail('IndentationError', l.no, 'ย่อหน้าบรรทัดนี้ไม่ตรงกับบรรทัดไหนด้านบนเลย')
        break
      }
      if (l.indent > indent) throw new Fail('IndentationError', l.no, 'บรรทัดนี้ย่อหน้าลึกเกินไป ย่อได้เฉพาะหลังบรรทัดที่ลงท้ายด้วย :')
      open.push(indent)
      out.push(statement(l))
      open.pop()
    }
    return out
  }

  const statement = (l: Line): Stmt => {
    at++
    const p = new LineParser(l)
    if (p.take('for')) {
      const name = p.name('หลัง for ต้องเป็นชื่อตัวแปร เช่น for item in waste_list:')
      p.need('in', `หลัง for ${name} ต้องมีคำว่า in (ตัวเล็ก)`)
      const over = p.expr()
      p.colon('for')
      return { k: 'for', name, over, body: body(p, 'for', l.indent), line: l.no }
    }
    if (p.take('while')) {
      const cond = p.expr()
      p.colon('while')
      return { k: 'while', cond, body: body(p, 'while', l.indent), line: l.no }
    }
    if (p.take('if')) {
      const arms: { line: number; cond: Expr | null; body: Stmt[] }[] = []
      const first = p.expr()
      p.colon('if')
      arms.push({ line: l.no, cond: first, body: body(p, 'if', l.indent) })
      while (at < lines.length && lines[at].indent === l.indent && lines[at].toks[0].t === 'kw' && ['elif', 'else'].includes(lines[at].toks[0].v)) {
        const al = lines[at++]
        const ap = new LineParser(al)
        const word = al.toks[0].v
        ap.i++
        const cond = word === 'elif' ? ap.expr() : null
        ap.colon(word)
        arms.push({ line: al.no, cond, body: body(ap, word, al.indent) })
        if (!cond) break
      }
      return { k: 'if', arms, line: l.no }
    }
    if (p.peek('elif') || p.peek('else')) p.fail(`${l.toks[0].v} ต้องอยู่ต่อจาก if และย่อหน้าตรงกับ if`)
    return simple(p)
  }

  const open: number[] = []
  if (lines.length && lines[0].indent > 0) throw new Fail('IndentationError', lines[0].no, 'บรรทัดแรกต้องชิดซ้าย ไม่ต้องย่อหน้า')
  return block(0)
}

// Python refuses the whole program when break or continue stands outside a loop
function checkLoops(stmts: Stmt[]) {
  for (const s of stmts) {
    if (s.k === 'break' || s.k === 'continue') throw new Fail('SyntaxError', s.line, `${s.k} ใช้ได้เฉพาะในลูป`)
    if (s.k === 'if') s.arms.forEach((a) => checkLoops(a.body))
  }
}

// ---------- running ----------

function typeName(v: PyValue) {
  return typeof v === 'number' ? 'int' : typeof v === 'string' ? 'str' : typeof v === 'boolean' ? 'bool' : 'list'
}
function show(v: PyValue, inside = false): string {
  if (typeof v === 'boolean') return v ? 'True' : 'False'
  if (typeof v === 'string') return inside ? `'${v}'` : v
  if (Array.isArray(v)) return `[${v.map((x) => show(x, true)).join(', ')}]`
  return String(v)
}
function truthy(v: PyValue) {
  return Array.isArray(v) ? v.length > 0 : Boolean(v)
}
function same(a: PyValue, b: PyValue): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]))
  return a === b
}

/** Reads the program once, so it can be run many times (a game runs it on every catch). */
export function preparePython(source: string): (globals?: Record<string, PyValue>) => PyResult {
  let program: Stmt[]
  try {
    program = parse(readLines(source))
    checkLoops(program)
  } catch (e) {
    if (!(e instanceof Fail)) throw e
    const error = { kind: e.kind, line: e.line, message: e.message }
    return () => ({ prints: [], rounds: [], vars: {}, error })
  }
  return (globals = {}) => execute(program, globals)
}
export const runPython = (source: string, globals: Record<string, PyValue> = {}): PyResult => preparePython(source)(globals)

function execute(program: Stmt[], globals: Record<string, PyValue>): PyResult {
  const vars = new Map<string, PyValue>(Object.entries(globals))
  const prints: string[] = []
  const rounds: PyRound[] = []
  let steps = 0
  let loopDepth = 0

  const tick = (line: number) => {
    if (++steps > MAX_STEPS) throw new Fail('วนไม่รู้จบ', line, 'โปรแกรมวนซ้ำนานเกินไป ลองเช็กว่าเงื่อนไขของลูปมีวันเป็นเท็จไหม')
  }

  const unknown = (name: string, line: number, self: boolean): never => {
    const near = [...vars.keys()].find((k) => k.toLowerCase().replace(/_/g, '') === name.toLowerCase().replace(/_/g, ''))
    const word = hintForWord(name)
    let hint = 'ถ้าเป็นชื่อตัวแปร ต้องเก็บค่าให้ก่อนใช้ ถ้าเป็นข้อความ ต้องใส่เครื่องหมายคำพูด'
    if (/^_+$/.test(name)) throw new Fail('ยังไม่ได้เติม', line, `เติมตัวเลขลงในช่องว่าง ${name} ก่อนนะ`)
    if (word) hint = word
    else if (near) hint = `หมายถึง ${near} หรือเปล่า? ต้องสะกดให้ตรงกันทุกตัว`
    else if (self) hint = `ต้องตั้งค่าเริ่มต้นก่อน เช่น ${name} = 0 แล้วค่อยนำมาบวกเพิ่ม`
    else if (name === 'item') hint = 'item จะมีค่าเมื่ออยู่ในลูป for item in waste_list: เท่านั้น'
    throw new Fail('NameError', line, `ยังไม่รู้จัก ${name} — ${hint}`)
  }

  const int = (v: PyValue) => (typeof v === 'boolean' ? Number(v) : typeof v === 'number' ? v : null)

  const evalExpr = (e: Expr, line: number, target?: string): PyValue => {
    const ev = (x: Expr) => evalExpr(x, line, target)
    switch (e.k) {
      case 'lit':
        return e.v
      case 'name': {
        const v = vars.get(e.v)
        if (v === undefined) return unknown(e.v, line, target === e.v)
        return v
      }
      case 'list':
        return e.items.map(ev)
      case 'index': {
        const of = ev(e.of)
        const at = int(ev(e.at))
        if (at === null || (!Array.isArray(of) && typeof of !== 'string')) throw new Fail('TypeError', line, 'ใช้ [ ] ได้กับรายการหรือข้อความ และต้องใส่ตัวเลขลำดับ')
        const v = of[at < 0 ? of.length + at : at]
        if (v === undefined) throw new Fail('IndexError', line, `ไม่มีข้อมูลลำดับที่ ${at} (ลำดับแรกคือ 0)`)
        return v
      }
      case 'and': {
        const a = ev(e.a)
        return truthy(a) ? ev(e.b) : a
      }
      case 'or': {
        const a = ev(e.a)
        return truthy(a) ? a : ev(e.b)
      }
      case 'not':
        return !truthy(ev(e.a))
      case 'neg': {
        const a = int(ev(e.a))
        if (a === null) throw new Fail('TypeError', line, 'ใส่เครื่องหมายลบหน้าค่านี้ไม่ได้')
        return a === 0 ? 0 : -a
      }
      case 'cmp': {
        let a = ev(e.first)
        for (const { op, e: be } of e.rest) {
          const b = ev(be)
          if (!compare(op, a, b, line)) return false
          a = b
        }
        return true
      }
      case 'bin':
        return arithmetic(e.op, ev(e.a), ev(e.b), line)
      case 'call':
        return call(e.fn, e.args.map(ev), line)
    }
  }

  const compare = (op: string, a: PyValue, b: PyValue, line: number): boolean => {
    const eq = (x: PyValue, y: PyValue) => same(int(x) ?? x, int(y) ?? y)
    if (op === '==') return eq(a, b)
    if (op === '!=') return !eq(a, b)
    if (op === 'in' || op === 'not in') {
      let has: boolean
      if (Array.isArray(b)) has = b.some((x) => eq(x, a))
      else if (typeof b === 'string' && typeof a === 'string') has = b.includes(a)
      else throw new Fail('TypeError', line, 'หลัง in ต้องเป็นรายการหรือข้อความ')
      return has === (op === 'in')
    }
    const x = typeof a === 'string' ? a : int(a)
    const y = typeof b === 'string' ? b : int(b)
    if (x === null || y === null || typeof x !== typeof y) throw new Fail('TypeError', line, `เปรียบเทียบ ${op} ระหว่าง ${typeName(a)} กับ ${typeName(b)} ไม่ได้`)
    return op === '<' ? x < y : op === '>' ? x > y : op === '<=' ? x <= y : x >= y
  }

  const arithmetic = (op: string, a: PyValue, b: PyValue, line: number): PyValue => {
    const x = int(a)
    const y = int(b)
    if (x !== null && y !== null) {
      if (op === '+') return x + y
      if (op === '-') return x - y
      if (op === '*') return x * y
      if (y === 0) throw new Fail('ZeroDivisionError', line, 'หารด้วย 0 ไม่ได้')
      const q = Math.floor(x / y)
      return op === '//' ? q : x - q * y
    }
    if (op === '+' && typeof a === 'string' && typeof b === 'string') return a + b
    if (op === '+' && Array.isArray(a) && Array.isArray(b)) return [...a, ...b]
    throw new Fail('TypeError', line, `นำ ${typeName(a)} กับ ${typeName(b)} มา ${op} กันไม่ได้ (int = ตัวเลข, str = ข้อความ, list = รายการ)`)
  }

  const call = (fn: string, args: PyValue[], line: number): PyValue => {
    if (fn === 'print') {
      prints.push(args.map((a) => show(a)).join(' '))
      return false
    }
    if (fn === 'str' && args.length === 1) return show(args[0])
    if (fn === 'len' && args.length === 1) {
      const a = args[0]
      if (Array.isArray(a) || typeof a === 'string') return a.length
      throw new Fail('TypeError', line, 'len( ) ใช้กับรายการหรือข้อความ')
    }
    if (fn === 'range' && args.length >= 1 && args.length <= 2) {
      const n = args.map(int)
      if (n.includes(null)) throw new Fail('TypeError', line, 'ใน range( ) ต้องเป็นตัวเลข')
      const [from, to] = n.length === 1 ? [0, n[0]!] : [n[0]!, n[1]!]
      if (to - from > MAX_STEPS) steps = MAX_STEPS
      tick(line)
      return Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i)
    }
    if (KNOWN_FUNCTIONS.includes(fn)) throw new Fail('TypeError', line, `ใส่ค่าในวงเล็บของ ${fn}( ) ไม่ครบหรือเกิน`)
    const word = hintForWord(fn)
    if (word) throw new Fail('NameError', line, `ยังไม่รู้จัก ${fn} — ${word}`)
    throw new Fail('ยังไม่รองรับ', line, `ตัวรันของด่านนี้ยังไม่รู้จักคำสั่ง ${fn}( ) ลองเช็กตัวสะกด หรือใช้ for กับ if แทนนะ`)
  }

  type Flow = 'break' | 'continue' | null
  const exec = (stmts: Stmt[]): Flow => {
    for (const s of stmts) {
      tick(s.line)
      switch (s.k) {
        case 'pass':
          break
        case 'break':
        case 'continue':
          return s.k
        case 'assign':
          vars.set(s.name, evalExpr(s.e, s.line, s.self ? s.name : undefined))
          break
        case 'expr':
          evalExpr(s.e, s.line)
          break
        case 'if': {
          const arm = s.arms.find((a) => !a.cond || truthy(evalExpr(a.cond, a.line)))
          const flow = arm ? exec(arm.body) : null
          if (flow) return flow
          break
        }
        case 'while':
          loopDepth++
          while (truthy(evalExpr(s.cond, s.line))) {
            tick(s.line)
            if (exec(s.body) === 'break') break
          }
          loopDepth--
          break
        case 'for': {
          const over = evalExpr(s.over, s.line)
          if (!Array.isArray(over) && typeof over !== 'string') throw new Fail('TypeError', s.line, `for วนได้กับรายการเท่านั้น แต่ค่านี้เป็น ${typeName(over)}`)
          loopDepth++
          for (const v of over) {
            tick(s.line)
            vars.set(s.name, v)
            const flow = exec(s.body)
            if (loopDepth === 1) {
              const now = [...vars].filter(([k, x]) => k !== s.name && !Array.isArray(x)).map(([k, x]) => [k, show(x, true)])
              rounds.push({ item: show(v, true), vars: Object.fromEntries(now) })
            }
            if (flow === 'break') break
          }
          loopDepth--
        }
      }
    }
    return null
  }

  try {
    exec(program)
    return { prints, rounds, vars: Object.fromEntries(vars) }
  } catch (e) {
    if (e instanceof Fail) return { prints, rounds, vars: Object.fromEntries(vars), error: { kind: e.kind, line: e.line, message: e.message } }
    throw e
  }
}
