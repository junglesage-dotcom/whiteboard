use crate::core::error::{AidwError, AidwResult};

/// Safe recursive-descent math evaluator for scientific calculator & function graphing.
/// Supports: +, -, *, /, ^, parentheses, pi, e, x, sin, cos, tan, sqrt, abs, ln, log, exp.
pub fn evaluate_expression(expr: &str, x_value: Option<f64>) -> AidwResult<f64> {
    let tokens = tokenize(expr)?;
    if tokens.is_empty() {
        return Err(AidwError::Validation("Empty expression".to_string()));
    }
    let mut parser = Parser {
        tokens: &tokens,
        pos: 0,
        x_value,
    };
    let val = parser.parse_expr()?;
    if parser.pos < parser.tokens.len() {
        return Err(AidwError::Validation(format!(
            "Unexpected token at position {}",
            parser.pos
        )));
    }
    if !val.is_finite() {
        return Err(AidwError::Validation(
            "Expression resulted in non-finite value".to_string(),
        ));
    }
    Ok(val)
}

pub fn sample_function(
    expr: &str,
    x_min: f64,
    x_max: f64,
    samples: usize,
) -> AidwResult<Vec<(f64, f64)>> {
    if samples < 2 || x_max <= x_min {
        return Err(AidwError::Validation(
            "Invalid domain or sample count".to_string(),
        ));
    }
    let mut points = Vec::with_capacity(samples);
    let step = (x_max - x_min) / (samples - 1) as f64;
    for i in 0..samples {
        let x = x_min + i as f64 * step;
        if let Ok(y) = evaluate_expression(expr, Some(x)) {
            if y.is_finite() {
                points.push((x, y));
            }
        }
    }
    Ok(points)
}

#[derive(Debug, Clone, PartialEq)]
enum Token {
    Number(f64),
    Ident(String),
    Plus,
    Minus,
    Star,
    Slash,
    Caret,
    LParen,
    RParen,
}

fn tokenize(input: &str) -> AidwResult<Vec<Token>> {
    let mut tokens = Vec::new();
    let chars: Vec<char> = input.chars().collect();
    let mut i = 0;

    while i < chars.len() {
        let c = chars[i];
        if c.is_whitespace() {
            i += 1;
            continue;
        }
        if c.is_ascii_digit() || c == '.' {
            let start = i;
            while i < chars.len() && (chars[i].is_ascii_digit() || chars[i] == '.') {
                i += 1;
            }
            let num_str: String = chars[start..i].iter().collect();
            let val: f64 = num_str
                .parse()
                .map_err(|_| AidwError::Validation(format!("Invalid number: {num_str}")))?;
            tokens.push(Token::Number(val));
            continue;
        }
        if c.is_ascii_alphabetic() {
            let start = i;
            while i < chars.len() && (chars[i].is_ascii_alphanumeric() || chars[i] == '_') {
                i += 1;
            }
            let ident: String = chars[start..i].iter().collect();
            tokens.push(Token::Ident(ident.to_lowercase()));
            continue;
        }
        let tok = match c {
            '+' => Token::Plus,
            '-' => Token::Minus,
            '*' => Token::Star,
            '/' => Token::Slash,
            '^' => Token::Caret,
            '(' => Token::LParen,
            ')' => Token::RParen,
            _ => {
                return Err(AidwError::Validation(format!(
                    "Unsupported character '{c}'"
                )))
            }
        };
        tokens.push(tok);
        i += 1;
    }
    Ok(tokens)
}

struct Parser<'a> {
    tokens: &'a [Token],
    pos: usize,
    x_value: Option<f64>,
}

impl<'a> Parser<'a> {
    fn peek(&self) -> Option<&Token> {
        self.tokens.get(self.pos)
    }

    fn next(&mut self) -> Option<&Token> {
        let tok = self.tokens.get(self.pos);
        if tok.is_some() {
            self.pos += 1;
        }
        tok
    }

    fn parse_expr(&mut self) -> AidwResult<f64> {
        let mut left = self.parse_term()?;
        while let Some(tok) = self.peek() {
            match tok {
                Token::Plus => {
                    self.next();
                    left += self.parse_term()?;
                }
                Token::Minus => {
                    self.next();
                    left -= self.parse_term()?;
                }
                _ => break,
            }
        }
        Ok(left)
    }

    fn parse_term(&mut self) -> AidwResult<f64> {
        let mut left = self.parse_power()?;
        while let Some(tok) = self.peek() {
            match tok {
                Token::Star => {
                    self.next();
                    left *= self.parse_power()?;
                }
                Token::Slash => {
                    self.next();
                    let denom = self.parse_power()?;
                    if denom == 0.0 {
                        return Err(AidwError::Validation("Division by zero".to_string()));
                    }
                    left /= denom;
                }
                _ => break,
            }
        }
        Ok(left)
    }

    fn parse_power(&mut self) -> AidwResult<f64> {
        let base = self.parse_unary()?;
        if matches!(self.peek(), Some(Token::Caret)) {
            self.next();
            let exp = self.parse_power()?;
            return Ok(base.powf(exp));
        }
        Ok(base)
    }

    fn parse_unary(&mut self) -> AidwResult<f64> {
        match self.peek() {
            Some(Token::Plus) => {
                self.next();
                self.parse_unary()
            }
            Some(Token::Minus) => {
                self.next();
                Ok(-self.parse_unary()?)
            }
            _ => self.parse_primary(),
        }
    }

    fn parse_primary(&mut self) -> AidwResult<f64> {
        match self.next().cloned() {
            Some(Token::Number(n)) => Ok(n),
            Some(Token::LParen) => {
                let v = self.parse_expr()?;
                match self.next() {
                    Some(Token::RParen) => Ok(v),
                    _ => Err(AidwError::Validation("Missing closing ')'".to_string())),
                }
            }
            Some(Token::Ident(name)) => {
                if matches!(self.peek(), Some(Token::LParen)) {
                    self.next();
                    let arg = self.parse_expr()?;
                    match self.next() {
                        Some(Token::RParen) => {}
                        _ => {
                            return Err(AidwError::Validation(format!(
                                "Missing ')' after {name}("
                            )))
                        }
                    }
                    match name.as_str() {
                        "sin" => Ok(arg.sin()),
                        "cos" => Ok(arg.cos()),
                        "tan" => Ok(arg.tan()),
                        "sqrt" => {
                            if arg < 0.0 {
                                Err(AidwError::Validation(
                                    "Square root of negative number".to_string(),
                                ))
                            } else {
                                Ok(arg.sqrt())
                            }
                        }
                        "abs" => Ok(arg.abs()),
                        "ln" => Ok(arg.ln()),
                        "log" => Ok(arg.log10()),
                        "exp" => Ok(arg.exp()),
                        _ => Err(AidwError::Validation(format!("Unknown function '{name}'"))),
                    }
                } else {
                    match name.as_str() {
                        "pi" => Ok(std::f64::consts::PI),
                        "e" => Ok(std::f64::consts::E),
                        "x" => self.x_value.ok_or_else(|| {
                            AidwError::Validation("Variable 'x' is undefined".to_string())
                        }),
                        _ => Err(AidwError::Validation(format!(
                            "Unknown identifier '{name}'"
                        ))),
                    }
                }
            }
            _ => Err(AidwError::Validation("Unexpected end of expression".to_string())),
        }
    }
}
