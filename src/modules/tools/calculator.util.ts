const CALCULATOR_PREFIX = /^\s*calculate\s+/i;
const SAFE_EXPRESSION = /^[\d+\-*/().\s]+$/;

export function extractArithmeticExpression(query: string): string | null {
  const normalized = query.replace(CALCULATOR_PREFIX, '').trim();
  if (!normalized) {
    return null;
  }

  if (!SAFE_EXPRESSION.test(normalized)) {
    return null;
  }

  const compact = normalized.replace(/\s+/g, '');
  if (!/\d/.test(compact) || !/[+\-*/()]/.test(compact)) {
    return null;
  }

  return normalized;
}

export function isArithmeticQuery(query: string): boolean {
  return extractArithmeticExpression(query) !== null;
}

export function evaluateArithmeticExpression(expression: string): number {
  const sanitized = expression.replace(/\s+/g, '');
  if (!sanitized) {
    throw new Error('Expression is empty');
  }

  const tokens = tokenize(sanitized);
  const parser = new ArithmeticParser(tokens);
  const value = parser.parseExpression();

  if (!parser.isAtEnd()) {
    throw new Error('Unexpected input after the end of expression');
  }

  if (!Number.isFinite(value)) {
    throw new Error('Calculation did not produce a finite result');
  }

  return value;
}

type Token = string;

function tokenize(expression: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;

  while (index < expression.length) {
    const current = expression[index];

    if (/\d|\./.test(current)) {
      let number = current;
      index += 1;

      while (index < expression.length && /[\d.]/.test(expression[index])) {
        number += expression[index];
        index += 1;
      }

      if (!/^\d+(\.\d+)?$|^\.\d+$|^\d+\.$/.test(number)) {
        throw new Error(`Invalid number: ${number}`);
      }

      if (number.endsWith('.')) {
        number = `${number}0`;
      }

      tokens.push(number);
      continue;
    }

    if ('+-*/()'.includes(current)) {
      tokens.push(current);
      index += 1;
      continue;
    }

    throw new Error(`Unsupported character: ${current}`);
  }

  return tokens;
}

class ArithmeticParser {
  private current = 0;

  constructor(private readonly tokens: Token[]) {}

  parseExpression(): number {
    let value = this.parseTerm();

    while (this.match('+', '-')) {
      const operator = this.previous();
      const right = this.parseTerm();
      value = operator === '+' ? value + right : value - right;
    }

    return value;
  }

  isAtEnd(): boolean {
    return this.current >= this.tokens.length;
  }

  private parseTerm(): number {
    let value = this.parseFactor();

    while (this.match('*', '/')) {
      const operator = this.previous();
      const right = this.parseFactor();
      if (operator === '*') {
        value *= right;
      } else {
        if (right === 0) {
          throw new Error('Division by zero is not allowed');
        }
        value /= right;
      }
    }

    return value;
  }

  private parseFactor(): number {
    if (this.match('-')) {
      return -this.parseFactor();
    }

    if (this.match('+')) {
      return this.parseFactor();
    }

    if (this.match('(')) {
      const value = this.parseExpression();
      this.consume(')', 'Expected closing parenthesis');
      return value;
    }

    const token = this.advance();
    if (!token || !/^\d+(\.\d+)?$|^\.\d+$/.test(token)) {
      throw new Error(`Expected a number but received "${token ?? 'end of input'}"`);
    }

    return Number(token);
  }

  private match(...expected: Token[]): boolean {
    if (this.isAtEnd()) {
      return false;
    }

    const token = this.peek();
    if (token && expected.includes(token)) {
      this.current += 1;
      return true;
    }

    return false;
  }

  private consume(expected: Token, message: string): void {
    if (!this.match(expected)) {
      throw new Error(message);
    }
  }

  private advance(): Token | undefined {
    if (this.isAtEnd()) {
      return undefined;
    }

    const token = this.tokens[this.current];
    this.current += 1;
    return token;
  }

  private peek(): Token | undefined {
    return this.tokens[this.current];
  }

  private previous(): Token {
    return this.tokens[this.current - 1];
  }
}
