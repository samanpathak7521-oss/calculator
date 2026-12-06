export type AngleMode = 'DEG' | 'RAD';

export interface EvaluationResult {
  ok: boolean;
  value: number | null;
  formatted: string;
  error?: string;
}

type Token =
  | { type: 'number'; value: number }
  | { type: 'constant'; name: 'π' | 'e' }
  | { type: 'func'; name: FuncName }
  | { type: 'op'; value: '+' | '-' | '×' | '÷' | '^' }
  | { type: 'postfix'; value: '!' | '%' }
  | { type: 'lparen' }
  | { type: 'rparen' };

export type FuncName =
  | 'sin'
  | 'cos'
  | 'tan'
  | 'sin⁻¹'
  | 'cos⁻¹'
  | 'tan⁻¹'
  | 'sqrt'
  | 'cbrt'
  | 'log'
  | 'ln'
  | 'abs'
  | 'exp10'
  | 'expE';

const FUNC_PREFIXES: { prefix: string; name: FuncName }[] = [
  { prefix: 'sin⁻¹(', name: 'sin⁻¹' },
  { prefix: 'cos⁻¹(', name: 'cos⁻¹' },
  { prefix: 'tan⁻¹(', name: 'tan⁻¹' },
  { prefix: 'asin(', name: 'sin⁻¹' },
  { prefix: 'acos(', name: 'cos⁻¹' },
  { prefix: 'atan(', name: 'tan⁻¹' },
  { prefix: 'sqrt(', name: 'sqrt' },
  { prefix: 'cbrt(', name: 'cbrt' },
  { prefix: 'sin(', name: 'sin' },
  { prefix: 'cos(', name: 'cos' },
  { prefix: 'tan(', name: 'tan' },
  { prefix: 'log(', name: 'log' },
  { prefix: 'ln(', name: 'ln' },
  { prefix: 'abs(', name: 'abs' },
  { prefix: '10^(', name: 'exp10' },
  { prefix: 'e^(', name: 'expE' },
  { prefix: '√(', name: 'sqrt' },
  { prefix: '∛(', name: 'cbrt' },
];

export const FUNCTION_TOKENS_FOR_BACKSPACE = [
  'sin⁻¹(',
  'cos⁻¹(',
  'tan⁻¹(',
  'sqrt(',
  'cbrt(',
  'sin(',
  'cos(',
  'tan(',
  'log(',
  'ln(',
  'abs(',
  '10^(',
  'e^(',
  '√(',
  '∛(',
  'Ans',
];

function cleanPrecision(num: number): number {
  if (!Number.isFinite(num)) return num;
  if (Math.abs(num) < 1e-13) return 0;
  // Eliminate classic IEEE-754 drift (e.g. 0.1 + 0.2 = 0.30000000000000004, sin(180deg) = 1.22e-16)
  const rounded = Number(num.toPrecision(12));
  if (Math.abs(rounded) < 1e-13) return 0;
  return rounded;
}

export function formatNumber(num: number): string {
  if (!Number.isFinite(num)) {
    return Number.isNaN(num) ? 'Error' : num > 0 ? '∞' : '-∞';
  }
  const cleaned = cleanPrecision(num);
  if (cleaned === 0) return '0';

  const abs = Math.abs(cleaned);
  if (abs >= 1e12 || (abs > 0 && abs < 1e-9)) {
    const exp = cleaned.toExponential(7);
    return exp.replace(/\.?0+e/, 'e');
  }

  // Format with grouping commas on integer part while preserving decimal precision
  const str = String(cleaned);
  if (str.includes('e') || str.includes('E')) {
    return str;
  }
  const [intPart, decPart] = str.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
}

export function formatRawNumber(num: number): string {
  const cleaned = cleanPrecision(num);
  if (cleaned === 0) return '0';
  return String(cleaned);
}

function factorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
    throw new Error('Factorial requires a non-negative integer');
  }
  if (n > 170) {
    throw new Error('Overflow: factorial limit exceeded');
  }
  let res = 1;
  for (let i = 2; i <= n; i++) {
    res *= i;
  }
  return res;
}

export function autoCloseParens(expr: string): string {
  let balance = 0;
  for (const ch of expr) {
    if (ch === '(') balance++;
    else if (ch === ')') balance--;
  }
  if (balance > 0) {
    return expr + ')'.repeat(balance);
  }
  return expr;
}

export function tokenize(rawExpr: string, ansValue: number): Token[] {
  const expr = rawExpr.replace(/,/g, '').replace(/\s+/g, '');
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const slice = expr.slice(i);

    // Check Ans token
    if (slice.startsWith('Ans')) {
      tokens.push({ type: 'number', value: ansValue });
      i += 3;
      continue;
    }

    // Check function prefixes (such as sin(, sin⁻¹(, √(, 10^(, etc.)
    const funcMatch = FUNC_PREFIXES.find((f) => slice.startsWith(f.prefix));
    if (funcMatch) {
      tokens.push({ type: 'func', name: funcMatch.name });
      tokens.push({ type: 'lparen' });
      i += funcMatch.prefix.length;
      continue;
    }

    const ch = expr[i];

    // Number literal (including scientific notation like 1.5e-4 or 2e10)
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let hasDot = false;
      while (i < expr.length && (/[0-9]/.test(expr[i]) || (expr[i] === '.' && !hasDot))) {
        if (expr[i] === '.') hasDot = true;
        numStr += expr[i];
        i++;
      }
      // Handle scientific notation exponent e.g. 1e+5 or 2.3e-4 (not Euler's constant 'e')
      if (
        i < expr.length &&
        (expr[i] === 'e' || expr[i] === 'E') &&
        i + 1 < expr.length &&
        (/[0-9]/.test(expr[i + 1]) ||
          ((expr[i + 1] === '+' || expr[i + 1] === '-') &&
            i + 2 < expr.length &&
            /[0-9]/.test(expr[i + 2])))
      ) {
        numStr += expr[i];
        i++;
        if (expr[i] === '+' || expr[i] === '-') {
          numStr += expr[i];
          i++;
        }
        while (i < expr.length && /[0-9]/.test(expr[i])) {
          numStr += expr[i];
          i++;
        }
      }

      if (numStr === '.') {
        throw new Error('Invalid decimal point');
      }
      const parsed = Number(numStr);
      if (Number.isNaN(parsed)) {
        throw new Error('Invalid number');
      }
      tokens.push({ type: 'number', value: parsed });
      continue;
    }

    if (ch === 'π') {
      tokens.push({ type: 'constant', name: 'π' });
      i++;
      continue;
    }

    if (ch === 'e') {
      tokens.push({ type: 'constant', name: 'e' });
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }

    if (ch === '!' || ch === '%') {
      tokens.push({ type: 'postfix', value: ch });
      i++;
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '×' || ch === '*' || ch === '÷' || ch === '/' || ch === '^') {
      const normalized =
        ch === '*' ? '×' : ch === '/' ? '÷' : (ch as '+' | '-' | '×' | '÷' | '^');
      tokens.push({ type: 'op', value: normalized });
      i++;
      continue;
    }

    if (ch === '−') {
      tokens.push({ type: 'op', value: '-' });
      i++;
      continue;
    }

    throw new Error(`Unexpected character "${ch}"`);
  }

  // Insert implicit multiplication where mathematically standard:
  // number/constant/rparen/postfix followed by lparen/func/constant/number
  const withImplicitMul: Token[] = [];
  for (let idx = 0; idx < tokens.length; idx++) {
    const curr = tokens[idx];
    const prev = withImplicitMul[withImplicitMul.length - 1];
    if (prev) {
      const prevEndsValue =
        prev.type === 'number' ||
        prev.type === 'constant' ||
        prev.type === 'rparen' ||
        prev.type === 'postfix';
      const currStartsValue =
        curr.type === 'lparen' ||
        curr.type === 'func' ||
        curr.type === 'constant' ||
        curr.type === 'number';
      if (prevEndsValue && currStartsValue) {
        withImplicitMul.push({ type: 'op', value: '×' });
      }
    }
    withImplicitMul.push(curr);
  }

  return withImplicitMul;
}

class Parser {
  private tokens: Token[];
  private pos = 0;
  private angleMode: AngleMode;

  constructor(tokens: Token[], angleMode: AngleMode) {
    this.tokens = tokens;
    this.angleMode = angleMode;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token {
    return this.tokens[this.pos++];
  }

  public parse(): number {
    if (this.tokens.length === 0) {
      return 0;
    }
    const result = this.parseAddSub();
    if (this.pos < this.tokens.length) {
      throw new Error('Invalid expression syntax');
    }
    return result;
  }

  // Handles + and - including contextual percentage (e.g. 200 + 10% => 220)
  private parseAddSub(): number {
    let left = this.parseMulDiv();

    while (true) {
      const token = this.peek();
      if (!token || token.type !== 'op' || (token.value !== '+' && token.value !== '-')) {
        break;
      }
      this.consume();

      // Peek to see if RHS is a simple term ending with '%' for contextual percentage:
      // e.g., 200 + 10% = 200 + (200 * 0.10) = 220
      const startPos = this.pos;
      const rightInfo = this.parseMulDivWithPercentFlag();

      const rightVal = rightInfo.endedWithDirectPercent
        ? left * rightInfo.value
        : rightInfo.value;

      if (token.value === '+') {
        left = left + rightVal;
      } else {
        left = left - rightVal;
      }
      void startPos;
    }

    return left;
  }

  private parseMulDivWithPercentFlag(): { value: number; endedWithDirectPercent: boolean } {
    const startPos = this.pos;
    const val = this.parseMulDiv();
    const endPos = this.pos;

    // Contextual percent applies when the RHS of + or - is a single percentage term like "10%" or "(5+5)%"
    // Check if there were no * or / operators at top level of this RHS and the last token consumed was '%'
    const lastToken = this.tokens[endPos - 1];
    let hasMulDiv = false;
    let depth = 0;
    for (let k = startPos; k < endPos; k++) {
      const t = this.tokens[k];
      if (t.type === 'lparen') depth++;
      else if (t.type === 'rparen') depth--;
      else if (depth === 0 && t.type === 'op' && (t.value === '×' || t.value === '÷')) {
        hasMulDiv = true;
      }
    }

    return {
      value: val,
      endedWithDirectPercent: !hasMulDiv && lastToken?.type === 'postfix' && lastToken.value === '%',
    };
  }

  private parseMulDiv(): number {
    let left = this.parseUnary();

    while (true) {
      const token = this.peek();
      if (!token || token.type !== 'op' || (token.value !== '×' && token.value !== '÷')) {
        break;
      }
      this.consume();
      const right = this.parseUnary();
      if (token.value === '×') {
        left = left * right;
      } else {
        if (right === 0) {
          throw new Error('Cannot divide by zero');
        }
        left = left / right;
      }
    }

    return left;
  }

  private parseUnary(): number {
    const token = this.peek();
    if (token && token.type === 'op' && (token.value === '+' || token.value === '-')) {
      this.consume();
      const val = this.parseUnary();
      return token.value === '-' ? -val : val;
    }
    return this.parsePower();
  }

  // Right-associative exponentiation: 2^3^2 = 2^(3^2) = 512
  // Note: standard math convention -3^2 = -(3^2) = -9, whereas (-3)^2 = 9.
  // Because parseUnary calls parsePower, -3^2 parses as -(3^2)!
  private parsePower(): number {
    const base = this.parsePostfix();
    const token = this.peek();
    if (token && token.type === 'op' && token.value === '^') {
      this.consume();
      // Allow unary minus in exponent like 2^-3
      const exponent = this.parseUnary();
      const result = Math.pow(base, exponent);
      if (Number.isNaN(result)) {
        throw new Error('Domain error in power operation');
      }
      if (!Number.isFinite(result)) {
        throw new Error('Overflow: result too large');
      }
      return result;
    }
    return base;
  }

  private parsePostfix(): number {
    let val = this.parsePrimary();

    while (true) {
      const token = this.peek();
      if (!token || token.type !== 'postfix') {
        break;
      }
      this.consume();
      if (token.value === '!') {
        val = factorial(val);
      } else if (token.value === '%') {
        val = val / 100;
      }
    }

    return val;
  }

  private parsePrimary(): number {
    const token = this.peek();
    if (!token) {
      throw new Error('Incomplete expression');
    }

    if (token.type === 'number') {
      this.consume();
      return token.value;
    }

    if (token.type === 'constant') {
      this.consume();
      return token.name === 'π' ? Math.PI : Math.E;
    }

    if (token.type === 'func') {
      this.consume();
      const lp = this.peek();
      if (!lp || lp.type !== 'lparen') {
        throw new Error('Expected "(" after function');
      }
      this.consume();
      const arg = this.parseAddSub();
      const rp = this.peek();
      if (!rp || rp.type !== 'rparen') {
        throw new Error('Missing closing ")"');
      }
      this.consume();
      return this.evalFunc(token.name, arg);
    }

    if (token.type === 'lparen') {
      this.consume();
      const val = this.parseAddSub();
      const rp = this.peek();
      if (!rp || rp.type !== 'rparen') {
        throw new Error('Missing closing ")"');
      }
      this.consume();
      return val;
    }

    throw new Error('Invalid expression syntax');
  }

  private evalFunc(name: FuncName, arg: number): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const toDeg = (rad: number) => (rad * 180) / Math.PI;

    switch (name) {
      case 'sin': {
        const rad = this.angleMode === 'DEG' ? toRad(arg) : arg;
        return cleanPrecision(Math.sin(rad));
      }
      case 'cos': {
        const rad = this.angleMode === 'DEG' ? toRad(arg) : arg;
        return cleanPrecision(Math.cos(rad));
      }
      case 'tan': {
        if (this.angleMode === 'DEG') {
          const mod = ((arg % 180) + 180) % 180;
          if (Math.abs(mod - 90) < 1e-10) {
            throw new Error('Undefined: tan(90°)');
          }
          return cleanPrecision(Math.tan(toRad(arg)));
        } else {
          const cosVal = Math.cos(arg);
          if (Math.abs(cosVal) < 1e-12) {
            throw new Error('Undefined: tan(π/2)');
          }
          return cleanPrecision(Math.tan(arg));
        }
      }
      case 'sin⁻¹': {
        if (arg < -1 || arg > 1) {
          throw new Error('Domain error: sin⁻¹ requires [-1, 1]');
        }
        const rad = Math.asin(arg);
        return cleanPrecision(this.angleMode === 'DEG' ? toDeg(rad) : rad);
      }
      case 'cos⁻¹': {
        if (arg < -1 || arg > 1) {
          throw new Error('Domain error: cos⁻¹ requires [-1, 1]');
        }
        const rad = Math.acos(arg);
        return cleanPrecision(this.angleMode === 'DEG' ? toDeg(rad) : rad);
      }
      case 'tan⁻¹': {
        const rad = Math.atan(arg);
        return cleanPrecision(this.angleMode === 'DEG' ? toDeg(rad) : rad);
      }
      case 'sqrt': {
        if (arg < 0) {
          throw new Error('Domain error: √ of negative');
        }
        return cleanPrecision(Math.sqrt(arg));
      }
      case 'cbrt': {
        return cleanPrecision(Math.cbrt(arg));
      }
      case 'log': {
        if (arg <= 0) {
          throw new Error('Domain error: log requires > 0');
        }
        return cleanPrecision(Math.log10(arg));
      }
      case 'ln': {
        if (arg <= 0) {
          throw new Error('Domain error: ln requires > 0');
        }
        return cleanPrecision(Math.log(arg));
      }
      case 'abs': {
        return Math.abs(arg);
      }
      case 'exp10': {
        const res = Math.pow(10, arg);
        if (!Number.isFinite(res)) throw new Error('Overflow: 10ˣ too large');
        return cleanPrecision(res);
      }
      case 'expE': {
        const res = Math.exp(arg);
        if (!Number.isFinite(res)) throw new Error('Overflow: eˣ too large');
        return cleanPrecision(res);
      }
    }
  }
}

export function evaluateExpression(
  rawExpression: string,
  angleMode: AngleMode,
  ansValue = 0,
  autoClose = true
): EvaluationResult {
  const trimmed = rawExpression.trim();
  if (!trimmed) {
    return { ok: true, value: 0, formatted: '0' };
  }

  try {
    const prepared = autoClose ? autoCloseParens(trimmed) : trimmed;
    const tokens = tokenize(prepared, ansValue);
    const parser = new Parser(tokens, angleMode);
    const rawResult = parser.parse();
    const cleaned = cleanPrecision(rawResult);

    if (!Number.isFinite(cleaned)) {
      return {
        ok: false,
        value: null,
        formatted: 'Error',
        error: 'Result out of range',
      };
    }

    return {
      ok: true,
      value: cleaned,
      formatted: formatNumber(cleaned),
    };
  } catch (err) {
    return {
      ok: false,
      value: null,
      formatted: 'Error',
      error: err instanceof Error ? err.message : 'Invalid expression',
    };
  }
}

/**
 * Helper to toggle sign (+/-) on the trailing numeric token or parenthesized negation.
 */
export function toggleSignInExpression(expr: string): string {
  if (!expr || expr === '0') return '-';

  // If expression is just "-", revert to ""
  if (expr === '-') return '';

  // Case 1: Ends with "(-123.45)" -> "123.45"
  const wrappedNegMatch = expr.match(/\((-(\d*\.?\d+|π|e|Ans))\)$/);
  if (wrappedNegMatch) {
    const fullMatch = wrappedNegMatch[0];
    const positiveInner = wrappedNegMatch[2];
    return expr.slice(0, expr.length - fullMatch.length) + positiveInner;
  }

  // Case 2: Whole expression is "-123.45" -> "123.45"
  if (/^-(\d*\.?\d+|π|e|Ans)$/.test(expr)) {
    return expr.slice(1);
  }

  // Case 3: Trailing standalone number/constant after an operator or '('
  const trailingNumMatch = expr.match(/(^|[+\-×÷^(])(\d*\.?\d+|π|e|Ans)$/);
  if (trailingNumMatch) {
    const prefixOp = trailingNumMatch[1];
    const numToken = trailingNumMatch[2];
    const prefixEnd = expr.length - numToken.length;

    if (prefixOp === '') {
      return `-${numToken}`;
    }
    if (prefixOp === '(') {
      return expr.slice(0, prefixEnd) + `-${numToken}`;
    }
    return expr.slice(0, prefixEnd) + `(-${numToken})`;
  }

  // Case 4: Expression ends with "(-" -> remove it
  if (expr.endsWith('(-')) {
    return expr.slice(0, -2);
  }

  // Default: wrap or append (-
  return expr.endsWith('+') || expr.endsWith('-') || expr.endsWith('×') || expr.endsWith('÷') || expr.endsWith('^') || expr.endsWith('(')
    ? `${expr}(-`
    : `-(${expr})`;
}
