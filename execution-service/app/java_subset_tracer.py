"""
Deterministic Java Subset Lexer, Parser, Static Analyzer & Execution Tracer.

Used in two ways:
1. Fallback execution engine when JDK/Docker is not available on the host.
2. Fast deterministic trace generator with exact line numbers, variable snapshots,
   condition evaluations, loop pointers, arrays, stacks, and queues.

Every response clearly tags `trace_source = "JAVA_SUBSET_INTERPRETER"` so the UI
always tells the student honestly which engine produced the trace.
"""

from __future__ import annotations

import copy
import re
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional, Tuple

MAX_STEPS = 220
MAX_OUTPUT_CHARS = 8192

KEYWORDS = {
    "public", "private", "protected", "static", "final", "void", "class",
    "new", "if", "else", "for", "while", "break", "continue", "return",
    "import", "true", "false", "null", "int", "long", "double", "float",
    "boolean", "String", "char", "Stack", "Queue", "LinkedList", "Integer",
}

MULTI_OPS = {"==", "!=", "<=", ">=", "&&", "||", "++", "--", "+=", "-=", "*=", "/=", "%="}
SINGLE_OPS = set("+-*/%<>=!&|(){}[];,.:?")


@dataclass
class Token:
    kind: str  # KW, ID, INT, FLOAT, STR, CHAR, OP, EOF
    value: str
    line: int
    col: int


class JavaSyntaxError(Exception):
    def __init__(self, message: str, line: int, col: int = 1):
        super().__init__(message)
        self.message = message
        self.line = line
        self.col = col


class JavaRuntimeError(Exception):
    def __init__(self, exc_type: str, message: str, line: int):
        super().__init__(f"{exc_type}: {message}")
        self.exc_type = exc_type
        self.message = message
        self.line = line


class _BreakSignal(Exception):
    pass


class _ContinueSignal(Exception):
    pass


class _ReturnSignal(Exception):
    def __init__(self, value: Any = None):
        self.value = value


def tokenize(source: str) -> List[Token]:
    tokens: List[Token] = []
    i = 0
    n = len(source)
    line = 1
    col = 1

    while i < n:
        ch = source[i]
        if ch == "\r":
            i += 1
            continue
        if ch == "\n":
            line += 1
            col = 1
            i += 1
            continue
        if ch.isspace():
            i += 1
            col += 1
            continue

        # Single-line comment
        if ch == "/" and i + 1 < n and source[i + 1] == "/":
            while i < n and source[i] != "\n":
                i += 1
            continue

        # Multi-line comment
        if ch == "/" and i + 1 < n and source[i + 1] == "*":
            start_line = line
            i += 2
            col += 2
            closed = False
            while i + 1 < n:
                if source[i] == "\n":
                    line += 1
                    col = 1
                    i += 1
                    continue
                if source[i] == "*" and source[i + 1] == "/":
                    i += 2
                    col += 2
                    closed = True
                    break
                i += 1
                col += 1
            if not closed:
                raise JavaSyntaxError("Unclosed block comment '/*'", start_line, col)
            continue

        # String literal
        if ch == '"':
            start_line, start_col = line, col
            i += 1
            col += 1
            buf: List[str] = []
            closed = False
            while i < n:
                c = source[i]
                if c == "\n":
                    raise JavaSyntaxError("Unterminated string literal", start_line, start_col)
                if c == "\\" and i + 1 < n:
                    nxt = source[i + 1]
                    esc = {"n": "\n", "t": "\t", "r": "\r", '"': '"', "\\": "\\"}.get(nxt, nxt)
                    buf.append(esc)
                    i += 2
                    col += 2
                    continue
                if c == '"':
                    i += 1
                    col += 1
                    closed = True
                    break
                buf.append(c)
                i += 1
                col += 1
            if not closed:
                raise JavaSyntaxError("Unterminated string literal", start_line, start_col)
            tokens.append(Token("STR", "".join(buf), start_line, start_col))
            continue

        # Char literal
        if ch == "'":
            start_line, start_col = line, col
            i += 1
            col += 1
            if i >= n:
                raise JavaSyntaxError("Unterminated character literal", start_line, start_col)
            if source[i] == "\\" and i + 1 < n:
                c = source[i + 1]
                i += 2
                col += 2
            else:
                c = source[i]
                i += 1
                col += 1
            if i >= n or source[i] != "'":
                raise JavaSyntaxError("Unterminated character literal", start_line, start_col)
            i += 1
            col += 1
            tokens.append(Token("CHAR", c, start_line, start_col))
            continue

        # Numbers
        if ch.isdigit():
            start_col = col
            num = []
            is_float = False
            while i < n and (source[i].isdigit() or source[i] == "."):
                if source[i] == ".":
                    if is_float:
                        break
                    is_float = True
                num.append(source[i])
                i += 1
                col += 1
            if i < n and source[i] in ("L", "l", "f", "F", "d", "D"):
                if source[i] in ("f", "F", "d", "D"):
                    is_float = True
                i += 1
                col += 1
            tokens.append(Token("FLOAT" if is_float else "INT", "".join(num), line, start_col))
            continue

        # Identifiers / keywords
        if ch.isalpha() or ch in ("_", "$"):
            start_col = col
            ident = []
            while i < n and (source[i].isalnum() or source[i] in ("_", "$")):
                ident.append(source[i])
                i += 1
                col += 1
            val = "".join(ident)
            tokens.append(Token("KW" if val in KEYWORDS else "ID", val, line, start_col))
            continue

        # Two-char operators
        if i + 1 < n and source[i : i + 2] in MULTI_OPS:
            tokens.append(Token("OP", source[i : i + 2], line, col))
            i += 2
            col += 2
            continue

        if ch in SINGLE_OPS:
            tokens.append(Token("OP", ch, line, col))
            i += 1
            col += 1
            continue

        raise JavaSyntaxError(f"Unexpected character '{ch}'", line, col)

    tokens.append(Token("EOF", "", line, col))
    return tokens


# ---------------------------------------------------------------------------
# AST Nodes
# ---------------------------------------------------------------------------

@dataclass
class Stmt:
    line: int


@dataclass
class Block(Stmt):
    stmts: List[Stmt] = field(default_factory=list)


@dataclass
class VarDecl(Stmt):
    var_type: str
    name: str
    is_array: bool
    init: Optional[Any]


@dataclass
class Assign(Stmt):
    target: str
    index_expr: Optional[Any]
    op: str
    value: Any


@dataclass
class UpdateStmt(Stmt):
    target: str
    op: str  # ++ or --


@dataclass
class ExprStmt(Stmt):
    expr: Any


@dataclass
class IfStmt(Stmt):
    cond: Any
    then_branch: Stmt
    else_branch: Optional[Stmt]


@dataclass
class ForStmt(Stmt):
    init: Optional[Stmt]
    cond: Optional[Any]
    update: Optional[Stmt]
    body: Stmt


@dataclass
class ForEachStmt(Stmt):
    var_type: str
    var_name: str
    iterable: Any
    body: Stmt


@dataclass
class WhileStmt(Stmt):
    cond: Any
    body: Stmt


@dataclass
class BreakStmt(Stmt):
    pass


@dataclass
class ContinueStmt(Stmt):
    pass


@dataclass
class ReturnStmt(Stmt):
    value: Optional[Any]


@dataclass
class Expr:
    line: int


@dataclass
class Literal(Expr):
    value: Any


@dataclass
class ArrayLit(Expr):
    elements: List[Expr]


@dataclass
class NewArray(Expr):
    elem_type: str
    size: Expr


@dataclass
class NewObject(Expr):
    class_name: str
    args: List[Expr]


@dataclass
class VarRef(Expr):
    name: str


@dataclass
class ArrayAccess(Expr):
    name: str
    index: Expr


@dataclass
class UnaryExpr(Expr):
    op: str
    operand: Expr


@dataclass
class BinaryExpr(Expr):
    op: str
    left: Expr
    right: Expr


@dataclass
class FieldAccess(Expr):
    obj: Expr
    field_name: str


@dataclass
class MethodCall(Expr):
    receiver: Optional[Expr]
    name: str
    args: List[Expr]


# ---------------------------------------------------------------------------
# Parser
# ---------------------------------------------------------------------------

TYPE_KEYWORDS = {"int", "long", "double", "float", "boolean", "String", "char", "Stack", "Queue", "LinkedList"}


class Parser:
    def __init__(self, tokens: List[Token]):
        self.tokens = tokens
        self.pos = 0

    def peek(self, offset: int = 0) -> Token:
        idx = self.pos + offset
        if idx >= len(self.tokens):
            return self.tokens[-1]
        return self.tokens[idx]

    def advance(self) -> Token:
        tok = self.peek()
        if self.pos < len(self.tokens) - 1:
            self.pos += 1
        return tok

    def check(self, kind: str, value: Optional[str] = None) -> bool:
        t = self.peek()
        return t.kind == kind and (value is None or t.value == value)

    def match(self, kind: str, value: Optional[str] = None) -> Optional[Token]:
        if self.check(kind, value):
            return self.advance()
        return None

    def expect(self, kind: str, value: Optional[str] = None, msg: Optional[str] = None) -> Token:
        t = self.peek()
        if self.check(kind, value):
            return self.advance()
        expected = f"'{value}'" if value else kind
        found = f"'{t.value}'" if t.kind != "EOF" else "end of file"
        raise JavaSyntaxError(msg or f"Expected {expected}, found {found}", t.line, t.col)

    def parse_program(self) -> List[Stmt]:
        # Skip import statements
        while self.check("KW", "import"):
            self.advance()
            while not self.check("OP", ";") and not self.check("EOF"):
                self.advance()
            self.expect("OP", ";", "Missing ';' at end of import statement")

        # If class wrapper exists, extract main(...) body
        if self._looks_like_class_start():
            while self.peek().value in ("public", "private", "protected", "final", "static"):
                self.advance()
            self.expect("KW", "class")
            self.expect("ID", msg="Expected class name")
            self.expect("OP", "{", "Expected '{' after class declaration")
            main_body = self._find_main_body()
            if main_body is None:
                raise JavaSyntaxError("Could not find 'public static void main(String[] args)' method", self.peek().line)
            return main_body

        stmts: List[Stmt] = []
        while not self.check("EOF"):
            stmts.append(self.parse_stmt())
        return stmts

    def _looks_like_class_start(self) -> bool:
        idx = 0
        while self.peek(idx).value in ("public", "private", "protected", "final", "static"):
            idx += 1
        return self.peek(idx).kind == "KW" and self.peek(idx).value == "class"

    def _find_main_body(self) -> Optional[List[Stmt]]:
        while not self.check("OP", "}") and not self.check("EOF"):
            if self._is_main_method_header():
                while not self.check("OP", "{") and not self.check("EOF"):
                    self.advance()
                block = self.parse_block()
                return block.stmts
            # Skip other declarations or nested classes cleanly
            depth = 0
            started = False
            while not self.check("EOF"):
                t = self.peek()
                if t.kind == "OP" and t.value == "{":
                    depth += 1
                    started = True
                    self.advance()
                elif t.kind == "OP" and t.value == "}":
                    if started:
                        depth -= 1
                        self.advance()
                        if depth == 0:
                            break
                    else:
                        break
                elif t.kind == "OP" and t.value == ";" and not started:
                    self.advance()
                    break
                else:
                    self.advance()
        if self.check("OP", "}"):
            self.advance()
        return None

    def _is_main_method_header(self) -> bool:
        for i in range(0, 8):
            t = self.peek(i)
            if t.kind == "EOF" or (t.kind == "OP" and t.value in ("{", ";")):
                return False
            if t.kind == "ID" and t.value == "main" and self.peek(i + 1).value == "(":
                return True
        return False

    def parse_block(self) -> Block:
        open_tok = self.expect("OP", "{", "Expected '{'")
        stmts: List[Stmt] = []
        while not self.check("OP", "}") and not self.check("EOF"):
            stmts.append(self.parse_stmt())
        self.expect("OP", "}", "Missing closing '}' for block started on line " + str(open_tok.line))
        return Block(line=open_tok.line, stmts=stmts)

    def parse_stmt(self) -> Stmt:
        t = self.peek()
        if t.kind == "OP" and t.value == "{":
            return self.parse_block()
        if t.kind == "OP" and t.value == ";":
            self.advance()
            return Block(line=t.line, stmts=[])
        if t.kind == "KW" and t.value == "if":
            return self.parse_if()
        if t.kind == "KW" and t.value == "for":
            return self.parse_for()
        if t.kind == "KW" and t.value == "while":
            return self.parse_while()
        if t.kind == "KW" and t.value == "break":
            self.advance()
            self.expect("OP", ";", "Missing ';' after break")
            return BreakStmt(line=t.line)
        if t.kind == "KW" and t.value == "continue":
            self.advance()
            self.expect("OP", ";", "Missing ';' after continue")
            return ContinueStmt(line=t.line)
        if t.kind == "KW" and t.value == "return":
            self.advance()
            val = None if self.check("OP", ";") else self.parse_expr()
            self.expect("OP", ";", "Missing ';' after return statement")
            return ReturnStmt(line=t.line, value=val)
        if t.kind == "KW" and t.value == "final":
            self.advance()
            return self.parse_var_decl(require_semi=True)
        if self._is_type_start():
            return self.parse_var_decl(require_semi=True)

        stmt = self.parse_simple_stmt()
        self.expect("OP", ";", f"Missing ';' at end of statement on line {stmt.line}")
        return stmt

    def _is_type_start(self) -> bool:
        t = self.peek()
        if t.kind == "KW" and t.value in TYPE_KEYWORDS:
            return True
        return False

    def _parse_type(self) -> Tuple[str, bool]:
        base = self.advance().value
        # Optional generics e.g. Stack<Integer>
        if self.match("OP", "<"):
            inner = []
            while not self.check("OP", ">") and not self.check("EOF"):
                inner.append(self.advance().value)
            self.expect("OP", ">", "Missing '>' in generic type")
            base = f"{base}<{''.join(inner)}>"
        is_array = False
        if self.check("OP", "[") and self.peek(1).value == "]":
            self.advance()
            self.advance()
            is_array = True
        return base, is_array

    def parse_var_decl(self, require_semi: bool = True) -> VarDecl:
        line = self.peek().line
        base_type, is_array = self._parse_type()
        name_tok = self.expect("ID", msg="Expected variable name")
        if self.check("OP", "[") and self.peek(1).value == "]":
            self.advance()
            self.advance()
            is_array = True
        init = None
        if self.match("OP", "="):
            if self.check("OP", "{"):
                init = self.parse_array_lit()
            else:
                init = self.parse_expr()
        if require_semi:
            self.expect("OP", ";", f"Missing ';' after declaration of '{name_tok.value}' on line {line}")
        return VarDecl(line=line, var_type=base_type, name=name_tok.value, is_array=is_array, init=init)

    def parse_simple_stmt(self) -> Stmt:
        t = self.peek()
        # Prefix ++i / --i
        if t.kind == "OP" and t.value in ("++", "--"):
            op = self.advance().value
            id_tok = self.expect("ID", msg=f"Expected variable name after '{op}'")
            return UpdateStmt(line=t.line, target=id_tok.value, op=op)

        # Assignment or postfix update: id = ..., id[i] = ..., id += ..., id++
        if t.kind == "ID":
            nxt = self.peek(1)
            if nxt.kind == "OP" and nxt.value in ("++", "--"):
                self.advance()
                op = self.advance().value
                return UpdateStmt(line=t.line, target=t.value, op=op)
            if nxt.kind == "OP" and nxt.value in ("=", "+=", "-=", "*=", "/=", "%="):
                self.advance()
                op = self.advance().value
                val = self.parse_expr()
                return Assign(line=t.line, target=t.value, index_expr=None, op=op, value=val)
            if nxt.kind == "OP" and nxt.value == "[":
                # Look ahead past matching ]
                save = self.pos
                self.advance()
                idx_expr = self._try_parse_index_assign(t.value, t.line)
                if idx_expr is not None:
                    return idx_expr
                self.pos = save

        expr = self.parse_expr()
        return ExprStmt(line=t.line, expr=expr)

    def _try_parse_index_assign(self, target: str, line: int) -> Optional[Assign]:
        if not self.match("OP", "["):
            return None
        idx_expr = self.parse_expr()
        if not self.match("OP", "]"):
            return None
        if self.peek().kind == "OP" and self.peek().value in ("=", "+=", "-=", "*=", "/=", "%="):
            op = self.advance().value
            val = self.parse_expr()
            return Assign(line=line, target=target, index_expr=idx_expr, op=op, value=val)
        return None

    def parse_if(self) -> IfStmt:
        tok = self.expect("KW", "if")
        self.expect("OP", "(", "Expected '(' after 'if'")
        cond = self.parse_expr()
        self.expect("OP", ")", "Expected ')' after if condition")
        then_b = self.parse_stmt()
        else_b = self.parse_stmt() if self.match("KW", "else") else None
        return IfStmt(line=tok.line, cond=cond, then_branch=then_b, else_branch=else_b)

    def parse_for(self) -> Stmt:
        tok = self.expect("KW", "for")
        self.expect("OP", "(", "Expected '(' after 'for'")

        # Check enhanced for: for (int x : arr)
        if self._is_type_start() and self.peek(1).kind == "ID" and self.peek(2).value == ":":
            var_type, _ = self._parse_type()
            var_name = self.expect("ID").value
            self.expect("OP", ":")
            iterable = self.parse_expr()
            self.expect("OP", ")", "Expected ')' after enhanced for header")
            body = self.parse_stmt()
            return ForEachStmt(line=tok.line, var_type=var_type, var_name=var_name, iterable=iterable, body=body)

        init: Optional[Stmt] = None
        if not self.check("OP", ";"):
            if self._is_type_start():
                init = self.parse_var_decl(require_semi=False)
            else:
                init = self.parse_simple_stmt()
        self.expect("OP", ";", "Expected ';' in for loop header")

        cond = None if self.check("OP", ";") else self.parse_expr()
        self.expect("OP", ";", "Expected ';' in for loop header")

        update = None if self.check("OP", ")") else self.parse_simple_stmt()
        self.expect("OP", ")", "Expected ')' after for loop header")

        body = self.parse_stmt()
        return ForStmt(line=tok.line, init=init, cond=cond, update=update, body=body)

    def parse_while(self) -> WhileStmt:
        tok = self.expect("KW", "while")
        self.expect("OP", "(", "Expected '(' after 'while'")
        cond = self.parse_expr()
        self.expect("OP", ")", "Expected ')' after while condition")
        body = self.parse_stmt()
        return WhileStmt(line=tok.line, cond=cond, body=body)

    def parse_array_lit(self) -> ArrayLit:
        tok = self.expect("OP", "{")
        elems: List[Expr] = []
        if not self.check("OP", "}"):
            elems.append(self.parse_expr())
            while self.match("OP", ","):
                if self.check("OP", "}"):
                    break
                elems.append(self.parse_expr())
        self.expect("OP", "}", "Expected '}' to close array literal")
        return ArrayLit(line=tok.line, elements=elems)

    # Expression precedence climbing
    def parse_expr(self) -> Expr:
        return self.parse_or()

    def parse_or(self) -> Expr:
        expr = self.parse_and()
        while self.match("OP", "||"):
            line = self.tokens[self.pos - 1].line
            expr = BinaryExpr(line=line, op="||", left=expr, right=self.parse_and())
        return expr

    def parse_and(self) -> Expr:
        expr = self.parse_equality()
        while self.match("OP", "&&"):
            line = self.tokens[self.pos - 1].line
            expr = BinaryExpr(line=line, op="&&", left=expr, right=self.parse_equality())
        return expr

    def parse_equality(self) -> Expr:
        expr = self.parse_relational()
        while self.peek().kind == "OP" and self.peek().value in ("==", "!="):
            op = self.advance()
            expr = BinaryExpr(line=op.line, op=op.value, left=expr, right=self.parse_relational())
        return expr

    def parse_relational(self) -> Expr:
        expr = self.parse_additive()
        while self.peek().kind == "OP" and self.peek().value in ("<", "<=", ">", ">="):
            op = self.advance()
            expr = BinaryExpr(line=op.line, op=op.value, left=expr, right=self.parse_additive())
        return expr

    def parse_additive(self) -> Expr:
        expr = self.parse_multiplicative()
        while self.peek().kind == "OP" and self.peek().value in ("+", "-"):
            op = self.advance()
            expr = BinaryExpr(line=op.line, op=op.value, left=expr, right=self.parse_multiplicative())
        return expr

    def parse_multiplicative(self) -> Expr:
        expr = self.parse_unary()
        while self.peek().kind == "OP" and self.peek().value in ("*", "/", "%"):
            op = self.advance()
            expr = BinaryExpr(line=op.line, op=op.value, left=expr, right=self.parse_unary())
        return expr

    def parse_unary(self) -> Expr:
        t = self.peek()
        if t.kind == "OP" and t.value in ("!", "-", "+"):
            self.advance()
            return UnaryExpr(line=t.line, op=t.value, operand=self.parse_unary())
        return self.parse_postfix()

    def parse_postfix(self) -> Expr:
        expr = self.parse_primary()
        while True:
            if self.match("OP", "["):
                idx = self.parse_expr()
                self.expect("OP", "]", "Expected ']' after array index")
                if isinstance(expr, VarRef):
                    expr = ArrayAccess(line=expr.line, name=expr.name, index=idx)
                else:
                    raise JavaSyntaxError("Only variable array indexing is supported", expr.line)
            elif self.match("OP", "."):
                member = self.advance()
                if member.kind not in ("ID", "KW"):
                    raise JavaSyntaxError(f"Expected field or method name after '.', found '{member.value}'", member.line)
                if self.match("OP", "("):
                    args: List[Expr] = []
                    if not self.check("OP", ")"):
                        args.append(self.parse_expr())
                        while self.match("OP", ","):
                            args.append(self.parse_expr())
                    self.expect("OP", ")", "Expected ')' after method arguments")
                    expr = MethodCall(line=member.line, receiver=expr, name=member.value, args=args)
                else:
                    expr = FieldAccess(line=member.line, obj=expr, field_name=member.value)
            else:
                break
        return expr

    def parse_primary(self) -> Expr:
        t = self.peek()
        if t.kind == "INT":
            self.advance()
            return Literal(line=t.line, value=int(t.value))
        if t.kind == "FLOAT":
            self.advance()
            return Literal(line=t.line, value=float(t.value))
        if t.kind == "STR":
            self.advance()
            return Literal(line=t.line, value=t.value)
        if t.kind == "CHAR":
            self.advance()
            return Literal(line=t.line, value=t.value)
        if t.kind == "KW" and t.value == "true":
            self.advance()
            return Literal(line=t.line, value=True)
        if t.kind == "KW" and t.value == "false":
            self.advance()
            return Literal(line=t.line, value=False)
        if t.kind == "KW" and t.value == "null":
            self.advance()
            return Literal(line=t.line, value=None)
        if t.kind == "KW" and t.value == "new":
            self.advance()
            class_tok = self.advance()
            if self.match("OP", "<"):
                while not self.check("OP", ">") and not self.check("EOF"):
                    self.advance()
                self.expect("OP", ">")
            if self.match("OP", "["):
                size = self.parse_expr()
                self.expect("OP", "]")
                return NewArray(line=t.line, elem_type=class_tok.value, size=size)
            if self.match("OP", "("):
                args: List[Expr] = []
                if not self.check("OP", ")"):
                    args.append(self.parse_expr())
                    while self.match("OP", ","):
                        args.append(self.parse_expr())
                self.expect("OP", ")")
                return NewObject(line=t.line, class_name=class_tok.value, args=args)
            raise JavaSyntaxError("Expected '[' or '(' after 'new' type", t.line)
        if t.kind == "OP" and t.value == "(":
            self.advance()
            expr = self.parse_expr()
            self.expect("OP", ")", "Expected closing ')'")
            return expr
        if t.kind == "ID" or (t.kind == "KW" and t.value == "Integer"):
            self.advance()
            return VarRef(line=t.line, name=t.value)
        raise JavaSyntaxError(f"Unexpected token '{t.value or 'EOF'}' in expression", t.line, t.col)


# ---------------------------------------------------------------------------
# Pretty expression formatter for human-readable trace events
# ---------------------------------------------------------------------------

def fmt_expr(e: Optional[Expr]) -> str:
    if e is None:
        return ""
    if isinstance(e, Literal):
        if isinstance(e.value, str):
            return f'"{e.value}"'
        if isinstance(e.value, bool):
            return "true" if e.value else "false"
        return str(e.value)
    if isinstance(e, VarRef):
        return e.name
    if isinstance(e, ArrayAccess):
        return f"{e.name}[{fmt_expr(e.index)}]"
    if isinstance(e, ArrayLit):
        return "{" + ", ".join(fmt_expr(x) for x in e.elements) + "}"
    if isinstance(e, NewArray):
        return f"new {e.elem_type}[{fmt_expr(e.size)}]"
    if isinstance(e, NewObject):
        return f"new {e.class_name}({', '.join(fmt_expr(x) for x in e.args)})"
    if isinstance(e, UnaryExpr):
        return f"{e.op}{fmt_expr(e.operand)}"
    if isinstance(e, BinaryExpr):
        return f"{fmt_expr(e.left)} {e.op} {fmt_expr(e.right)}"
    if isinstance(e, FieldAccess):
        return f"{fmt_expr(e.obj)}.{e.field_name}"
    if isinstance(e, MethodCall):
        rec = f"{fmt_expr(e.receiver)}." if e.receiver else ""
        return f"{rec}{e.name}({', '.join(fmt_expr(x) for x in e.args)})"
    return ""


# ---------------------------------------------------------------------------
# Deterministic Interpreter & Trace Recorder
# ---------------------------------------------------------------------------

class _StackBox:
    def __init__(self):
        self.items: List[Any] = []


class _QueueBox:
    def __init__(self):
        self.items: List[Any] = []


class JavaSubsetTracer:
    def __init__(self, source: str, test_overrides: Optional[Dict[str, Any]] = None):
        self.source = source
        self.source_lines = source.splitlines()
        self.test_overrides = test_overrides or {}
        self.scopes: List[Dict[str, Any]] = [{}]
        self.types: Dict[str, str] = {}
        self.stdout_buf: List[str] = []
        self.steps: List[Dict[str, Any]] = []
        self.active_pointer: Optional[Tuple[str, int]] = None
        self.override_applied = False

    def _push_scope(self):
        self.scopes.append({})

    def _pop_scope(self):
        if len(self.scopes) > 1:
            self.scopes.pop()

    def _lookup_scope(self, name: str) -> Optional[Dict[str, Any]]:
        for scope in reversed(self.scopes):
            if name in scope:
                return scope
        return None

    def _snapshot(self) -> Tuple[Dict[str, Any], Dict[str, str]]:
        flat: Dict[str, Any] = {}
        ds_kinds: Dict[str, str] = {}
        for scope in self.scopes:
            for k, v in scope.items():
                if isinstance(v, _StackBox):
                    flat[k] = list(v.items)
                    ds_kinds[k] = "stack"
                elif isinstance(v, _QueueBox):
                    flat[k] = list(v.items)
                    ds_kinds[k] = "queue"
                elif isinstance(v, list):
                    flat[k] = copy.deepcopy(v)
                    ds_kinds[k] = "array"
                else:
                    flat[k] = v
                    ds_kinds[k] = self.types.get(k, type(v).__name__)
        return flat, ds_kinds

    def _emit(
        self,
        line: int,
        event: str,
        expression: str,
        evaluated_result: Optional[str] = None,
        pointer_name: Optional[str] = None,
        pointer_index: Optional[int] = None,
        target_name: Optional[str] = None,
        changed_vars: Optional[List[str]] = None,
        condition_result: Optional[bool] = None,
        visual_type: str = "variable",
        emotion: str = "explaining",
        extra: Optional[Dict[str, Any]] = None,
    ):
        if len(self.steps) >= MAX_STEPS:
            raise JavaRuntimeError(
                "TraceLimitExceeded",
                f"Stopped after {MAX_STEPS} execution steps to prevent an infinite loop.",
                line,
            )
        snap, ds_kinds = self._snapshot()
        ptr_n = pointer_name if pointer_name is not None else (self.active_pointer[0] if self.active_pointer else None)
        ptr_i = pointer_index if pointer_index is not None else (self.active_pointer[1] if self.active_pointer else None)
        step_obj: Dict[str, Any] = {
            "step": len(self.steps) + 1,
            "line": line,
            "codeLine": self.source_lines[line - 1].strip() if 1 <= line <= len(self.source_lines) else "",
            "event": event,
            "expression": expression,
            "evaluatedResult": evaluated_result,
            "pointerName": ptr_n,
            "pointerIndex": ptr_i,
            "targetName": target_name,
            "variables": snap,
            "variableTypes": ds_kinds,
            "changedVars": changed_vars or [],
            "conditionResult": condition_result,
            "visualType": visual_type,
            "teacherEmotion": emotion,
            "stdoutSoFar": "".join(self.stdout_buf),
            "extra": extra or {},
        }
        self.steps.append(step_obj)

    def _append_output(self, text: str, line: int):
        current = "".join(self.stdout_buf)
        if len(current) + len(text) > MAX_OUTPUT_CHARS:
            raise JavaRuntimeError("OutputLimitExceeded", "Program output exceeded maximum allowed size.", line)
        self.stdout_buf.append(text)

    def run(self) -> Dict[str, Any]:
        # Static logical issue check before/alongside execution
        issues: List[Dict[str, Any]] = detect_static_issues(self.source)

        try:
            tokens = tokenize(self.source)
            parser = Parser(tokens)
            stmts = parser.parse_program()
        except JavaSyntaxError as exc:
            issues.insert(0, {
                "category": "CONFIRMED_COMPILER_ERROR",
                "severity": "error",
                "line": exc.line,
                "message": f"Syntax error: {exc.message}",
                "suggestion": "Check semicolons, matching brackets/parentheses, and Java syntax on this line.",
            })
            return {
                "compilationSuccess": False,
                "runtimeSuccess": False,
                "stdout": "",
                "stderr": f"Line {exc.line}: {exc.message}",
                "exitCode": 1,
                "steps": [],
                "issues": issues,
                "complexity": estimate_complexity(self.source),
                "traceSource": "JAVA_SUBSET_INTERPRETER",
            }

        try:
            for s in stmts:
                self._exec_stmt(s)
        except JavaRuntimeError as exc:
            issues.append({
                "category": "CONFIRMED_RUNTIME_ERROR",
                "severity": "error",
                "line": exc.line,
                "message": f"{exc.exc_type}: {exc.message}",
                "suggestion": "Inspect the variable values and index bounds right before this step.",
            })
            self._emit(
                line=exc.line,
                event="EXCEPTION_RAISED",
                expression=f"{exc.exc_type}: {exc.message}",
                evaluated_result=exc.exc_type,
                visual_type="error",
                emotion="surprised",
            )
            return {
                "compilationSuccess": True,
                "runtimeSuccess": False,
                "stdout": "".join(self.stdout_buf),
                "stderr": f"{exc.exc_type} at line {exc.line}: {exc.message}",
                "exitCode": 1,
                "steps": self.steps,
                "issues": issues,
                "complexity": estimate_complexity(self.source),
                "traceSource": "JAVA_SUBSET_INTERPRETER",
            }

        return {
            "compilationSuccess": True,
            "runtimeSuccess": True,
            "stdout": "".join(self.stdout_buf),
            "stderr": "",
            "exitCode": 0,
            "steps": self.steps,
            "issues": issues,
            "complexity": estimate_complexity(self.source),
            "traceSource": "JAVA_SUBSET_INTERPRETER",
        }

    def _exec_stmt(self, stmt: Stmt):
        if isinstance(stmt, Block):
            self._push_scope()
            try:
                for s in stmt.stmts:
                    self._exec_stmt(s)
            finally:
                self._pop_scope()
            return

        if isinstance(stmt, VarDecl):
            if stmt.name in self.scopes[-1]:
                raise JavaRuntimeError("CompilationError", f"Variable '{stmt.name}' is already declared in this scope", stmt.line)
            if stmt.init is None:
                val: Any = [] if stmt.is_array else (0 if stmt.var_type in ("int", "long") else 0.0 if stmt.var_type in ("double", "float") else False if stmt.var_type == "boolean" else "")
            elif stmt.name in self.test_overrides and (stmt.is_array or not isinstance(stmt.init, NewObject)):
                val = copy.deepcopy(self.test_overrides[stmt.name])
                self.override_applied = True
            else:
                val = self._eval_expr(stmt.init)

            self.scopes[-1][stmt.name] = val
            self.types[stmt.name] = f"{stmt.var_type}[]" if stmt.is_array else stmt.var_type

            if isinstance(val, _StackBox):
                self._emit(stmt.line, "STACK_INITIALIZED", f"{stmt.var_type} {stmt.name} = new Stack<>()", "[]", target_name=stmt.name, changed_vars=[stmt.name], visual_type="stack", emotion="happy")
            elif isinstance(val, _QueueBox):
                self._emit(stmt.line, "QUEUE_INITIALIZED", f"{stmt.var_type} {stmt.name} = new LinkedList<>()", "[]", target_name=stmt.name, changed_vars=[stmt.name], visual_type="queue", emotion="happy")
            elif isinstance(val, list):
                self._emit(stmt.line, "ARRAY_INITIALIZED", f"{stmt.var_type}[] {stmt.name} = {val}", str(val), target_name=stmt.name, changed_vars=[stmt.name], visual_type="array", emotion="happy")
            else:
                self._emit(stmt.line, "VARIABLE_INITIALIZED", f"{stmt.var_type} {stmt.name} = {val}", str(val), target_name=stmt.name, changed_vars=[stmt.name], visual_type="variable", emotion="explaining")
            return

        if isinstance(stmt, Assign):
            scope = self._lookup_scope(stmt.target)
            if scope is None:
                raise JavaRuntimeError("CompilationError", f"Cannot find variable '{stmt.target}'", stmt.line)
            rhs = self._eval_expr(stmt.value)
            if stmt.index_expr is not None:
                arr = scope[stmt.target]
                if not isinstance(arr, list):
                    raise JavaRuntimeError("TypeError", f"'{stmt.target}' is not an array", stmt.line)
                idx = self._eval_expr(stmt.index_expr)
                if not isinstance(idx, int) or idx < 0 or idx >= len(arr):
                    raise JavaRuntimeError("ArrayIndexOutOfBoundsException", f"Index {idx} out of bounds for length {len(arr)}", stmt.line)
                old_val = arr[idx]
                new_val = self._apply_assign_op(stmt.op, old_val, rhs, stmt.line)
                arr[idx] = new_val
                self._emit(
                    stmt.line,
                    "ARRAY_UPDATED",
                    f"{stmt.target}[{idx}] {stmt.op} {rhs}",
                    f"{old_val} → {new_val}",
                    pointer_name=stmt.target,
                    pointer_index=idx,
                    target_name=stmt.target,
                    changed_vars=[stmt.target],
                    visual_type="array",
                    emotion="celebrating",
                    extra={"updatedIndex": idx, "oldValue": old_val, "newValue": new_val},
                )
            else:
                old_val = scope[stmt.target]
                new_val = self._apply_assign_op(stmt.op, old_val, rhs, stmt.line)
                scope[stmt.target] = new_val
                self._emit(
                    stmt.line,
                    "VARIABLE_UPDATED",
                    f"{stmt.target} {stmt.op} {fmt_expr(stmt.value)}",
                    f"{old_val} → {new_val}",
                    target_name=stmt.target,
                    changed_vars=[stmt.target],
                    visual_type="variable",
                    emotion="celebrating" if stmt.target in ("max", "min", "sum", "foundIndex", "result") else "explaining",
                    extra={"oldValue": old_val, "newValue": new_val},
                )
            return

        if isinstance(stmt, UpdateStmt):
            scope = self._lookup_scope(stmt.target)
            if scope is None:
                raise JavaRuntimeError("CompilationError", f"Cannot find variable '{stmt.target}'", stmt.line)
            old_val = scope[stmt.target]
            new_val = old_val + 1 if stmt.op == "++" else old_val - 1
            scope[stmt.target] = new_val
            if stmt.target in ("i", "j", "idx", "left", "right"):
                self.active_pointer = (stmt.target, int(new_val))
            self._emit(
                stmt.line,
                "VARIABLE_UPDATED",
                f"{stmt.target}{stmt.op}",
                f"{old_val} → {new_val}",
                pointer_name=stmt.target if stmt.target in ("i", "j", "idx") else None,
                pointer_index=int(new_val) if stmt.target in ("i", "j", "idx") else None,
                target_name=stmt.target,
                changed_vars=[stmt.target],
                visual_type="loop",
                emotion="explaining",
            )
            return

        if isinstance(stmt, IfStmt):
            cond_val = bool(self._eval_expr(stmt.cond))
            detail = self._describe_comparison(stmt.cond)
            self._emit(
                stmt.line,
                "CONDITION_EVALUATED",
                fmt_expr(stmt.cond),
                f"{detail} → {'TRUE' if cond_val else 'FALSE'}",
                condition_result=cond_val,
                visual_type="condition",
                emotion="happy" if cond_val else "thinking",
                extra={"detail": detail},
            )
            if cond_val:
                self._exec_stmt(stmt.then_branch)
            elif stmt.else_branch is not None:
                self._exec_stmt(stmt.else_branch)
            return

        if isinstance(stmt, ForStmt):
            self._push_scope()
            try:
                if stmt.init is not None:
                    self._exec_stmt(stmt.init)
                    if isinstance(stmt.init, VarDecl) and stmt.init.name in ("i", "j", "idx"):
                        init_val = self.scopes[-1].get(stmt.init.name)
                        if isinstance(init_val, int):
                            self.active_pointer = (stmt.init.name, init_val)
                iteration = 0
                while True:
                    if stmt.cond is not None:
                        cond_val = bool(self._eval_expr(stmt.cond))
                        detail = self._describe_comparison(stmt.cond)
                        # Update active pointer from loop index if present
                        ptr_n, ptr_i = self._guess_pointer()
                        self._emit(
                            stmt.line,
                            "LOOP_ITERATION_START" if cond_val else "LOOP_COMPLETED",
                            fmt_expr(stmt.cond),
                            f"{detail} → {'TRUE' if cond_val else 'FALSE'}",
                            pointer_name=ptr_n,
                            pointer_index=ptr_i,
                            condition_result=cond_val,
                            visual_type="loop",
                            emotion="explaining" if cond_val else "happy",
                            extra={"iteration": iteration, "detail": detail},
                        )
                        if not cond_val:
                            break
                    try:
                        self._exec_stmt(stmt.body)
                    except _BreakSignal:
                        self._emit(stmt.line, "LOOP_COMPLETED", "break", "Exited loop early", visual_type="loop", emotion="surprised")
                        break
                    except _ContinueSignal:
                        pass
                    iteration += 1
                    if stmt.update is not None:
                        self._exec_stmt(stmt.update)
            finally:
                self._pop_scope()
            return

        if isinstance(stmt, ForEachStmt):
            seq = self._eval_expr(stmt.iterable)
            if not isinstance(seq, (list, str)):
                raise JavaRuntimeError("TypeError", "Enhanced for-loop requires an array or string", stmt.line)
            self._push_scope()
            try:
                for idx, item in enumerate(seq):
                    self.scopes[-1][stmt.var_name] = item
                    self.types[stmt.var_name] = stmt.var_type
                    self.active_pointer = (stmt.var_name, idx)
                    self._emit(
                        stmt.line,
                        "LOOP_ITERATION_START",
                        f"{stmt.var_name} = {item} (index {idx})",
                        str(item),
                        pointer_name=stmt.var_name,
                        pointer_index=idx,
                        target_name=stmt.var_name,
                        changed_vars=[stmt.var_name],
                        visual_type="loop",
                        emotion="explaining",
                    )
                    try:
                        self._exec_stmt(stmt.body)
                    except _BreakSignal:
                        break
                    except _ContinueSignal:
                        pass
            finally:
                self._pop_scope()
            return

        if isinstance(stmt, WhileStmt):
            iteration = 0
            while True:
                cond_val = bool(self._eval_expr(stmt.cond))
                detail = self._describe_comparison(stmt.cond)
                self._emit(
                    stmt.line,
                    "LOOP_ITERATION_START" if cond_val else "LOOP_COMPLETED",
                    fmt_expr(stmt.cond),
                    f"{detail} → {'TRUE' if cond_val else 'FALSE'}",
                    condition_result=cond_val,
                    visual_type="loop",
                    emotion="explaining" if cond_val else "happy",
                    extra={"iteration": iteration, "detail": detail},
                )
                if not cond_val:
                    break
                try:
                    self._exec_stmt(stmt.body)
                except _BreakSignal:
                    break
                except _ContinueSignal:
                    pass
                iteration += 1
            return

        if isinstance(stmt, BreakStmt):
            raise _BreakSignal()
        if isinstance(stmt, ContinueStmt):
            raise _ContinueSignal()
        if isinstance(stmt, ReturnStmt):
            raise _ReturnSignal(self._eval_expr(stmt.value) if stmt.value else None)

        if isinstance(stmt, ExprStmt):
            self._eval_expr(stmt.expr)

    def _guess_pointer(self) -> Tuple[Optional[str], Optional[int]]:
        for name in ("i", "j", "idx", "left", "right"):
            scope = self._lookup_scope(name)
            if scope is not None and isinstance(scope[name], int):
                return name, scope[name]
        return None, None

    def _describe_comparison(self, expr: Expr) -> str:
        if isinstance(expr, BinaryExpr):
            try:
                lv = self._eval_expr(expr.left)
                rv = self._eval_expr(expr.right)
                return f"{lv} {expr.op} {rv}"
            except Exception:
                return fmt_expr(expr)
        return fmt_expr(expr)

    def _apply_assign_op(self, op: str, old: Any, rhs: Any, line: int) -> Any:
        if op == "=":
            return rhs
        if op == "+=":
            if isinstance(old, str) or isinstance(rhs, str):
                return str(old) + str(rhs)
            return old + rhs
        if op == "-=":
            return old - rhs
        if op == "*=":
            return old * rhs
        if op == "/=":
            if rhs == 0:
                raise JavaRuntimeError("ArithmeticException", "/ by zero", line)
            return int(old / rhs) if isinstance(old, int) and isinstance(rhs, int) else old / rhs
        if op == "%=":
            if rhs == 0:
                raise JavaRuntimeError("ArithmeticException", "/ by zero", line)
            return old % rhs
        raise JavaRuntimeError("UnsupportedOperation", f"Unsupported assignment operator '{op}'", line)

    def _eval_expr(self, expr: Expr) -> Any:
        if isinstance(expr, Literal):
            return expr.value
        if isinstance(expr, ArrayLit):
            return [self._eval_expr(el) for el in expr.elements]
        if isinstance(expr, NewArray):
            size = int(self._eval_expr(expr.size))
            if size < 0:
                raise JavaRuntimeError("NegativeArraySizeException", f"Array size {size} cannot be negative", expr.line)
            default = "" if expr.elem_type == "String" else False if expr.elem_type == "boolean" else 0.0 if expr.elem_type in ("double", "float") else 0
            return [default for _ in range(size)]
        if isinstance(expr, NewObject):
            if expr.class_name == "Stack":
                return _StackBox()
            if expr.class_name in ("LinkedList", "ArrayDeque", "Queue"):
                return _QueueBox()
            raise JavaRuntimeError("UnsupportedType", f"Class '{expr.class_name}' is supported in Docker/JDK execution mode.", expr.line)
        if isinstance(expr, VarRef):
            scope = self._lookup_scope(expr.name)
            if scope is not None:
                return scope[expr.name]
            # Handle System.out / Math / Integer pseudo-namespaces
            if expr.name in ("System", "Math", "Integer"):
                return ("__CLASS__", expr.name)
            raise JavaRuntimeError("CompilationError", f"Cannot find symbol '{expr.name}'", expr.line)
        if isinstance(expr, ArrayAccess):
            scope = self._lookup_scope(expr.name)
            if scope is None:
                raise JavaRuntimeError("CompilationError", f"Cannot find array '{expr.name}'", expr.line)
            arr = scope[expr.name]
            idx = self._eval_expr(expr.index)
            if not isinstance(idx, int):
                raise JavaRuntimeError("TypeError", "Array index must be an integer", expr.line)
            if idx < 0 or idx >= len(arr):
                raise JavaRuntimeError("ArrayIndexOutOfBoundsException", f"Index {idx} out of bounds for length {len(arr)}", expr.line)
            return arr[idx]
        if isinstance(expr, FieldAccess):
            obj = self._eval_expr(expr.obj)
            if obj == ("__CLASS__", "System") and expr.field_name == "out":
                return ("__SYSTEM_OUT__",)
            if obj == ("__CLASS__", "Integer") and expr.field_name == "MIN_VALUE":
                return -2147483648
            if obj == ("__CLASS__", "Integer") and expr.field_name == "MAX_VALUE":
                return 2147483647
            if isinstance(obj, list) and expr.field_name == "length":
                return len(obj)
            raise JavaRuntimeError("CompilationError", f"Unknown field '{expr.field_name}'", expr.line)
        if isinstance(expr, UnaryExpr):
            v = self._eval_expr(expr.operand)
            if expr.op == "!":
                return not bool(v)
            if expr.op == "-":
                return -v
            if expr.op == "+":
                return +v
        if isinstance(expr, BinaryExpr):
            if expr.op == "&&":
                return bool(self._eval_expr(expr.left)) and bool(self._eval_expr(expr.right))
            if expr.op == "||":
                return bool(self._eval_expr(expr.left)) or bool(self._eval_expr(expr.right))
            l = self._eval_expr(expr.left)
            r = self._eval_expr(expr.right)
            if expr.op == "+":
                if isinstance(l, str) or isinstance(r, str):
                    return str(l) + str(r)
                return l + r
            if expr.op == "-":
                return l - r
            if expr.op == "*":
                return l * r
            if expr.op == "/":
                if r == 0:
                    raise JavaRuntimeError("ArithmeticException", "/ by zero", expr.line)
                return int(l / r) if isinstance(l, int) and isinstance(r, int) else l / r
            if expr.op == "%":
                if r == 0:
                    raise JavaRuntimeError("ArithmeticException", "/ by zero", expr.line)
                return l % r
            if expr.op == "<":
                return l < r
            if expr.op == "<=":
                return l <= r
            if expr.op == ">":
                return l > r
            if expr.op == ">=":
                return l >= r
            if expr.op == "==":
                return l == r
            if expr.op == "!=":
                return l != r
        if isinstance(expr, MethodCall):
            rec = self._eval_expr(expr.receiver) if expr.receiver else None
            args = [self._eval_expr(a) for a in expr.args]
            if rec == ("__SYSTEM_OUT__",):
                text = "" if not args else str(args[0])
                if expr.name == "println":
                    self._append_output(text + "\n", expr.line)
                elif expr.name == "print":
                    self._append_output(text, expr.line)
                self._emit(
                    expr.line,
                    "OUTPUT_PRINTED",
                    f"System.out.{expr.name}({text})",
                    text,
                    visual_type="output",
                    emotion="celebrating",
                    extra={"printed": text},
                )
                return None
            if rec == ("__CLASS__", "Math"):
                if expr.name == "max":
                    return max(args[0], args[1])
                if expr.name == "min":
                    return min(args[0], args[1])
                if expr.name == "abs":
                    return abs(args[0])
            if isinstance(rec, str):
                if expr.name == "length":
                    return len(rec)
                if expr.name == "charAt":
                    idx = int(args[0])
                    if idx < 0 or idx >= len(rec):
                        raise JavaRuntimeError("StringIndexOutOfBoundsException", f"String index out of range: {idx}", expr.line)
                    return rec[idx]
                if expr.name == "equals":
                    return rec == str(args[0])
                if expr.name == "toUpperCase":
                    return rec.upper()
                if expr.name == "toLowerCase":
                    return rec.lower()
            if isinstance(rec, _StackBox):
                target = expr.receiver.name if isinstance(expr.receiver, VarRef) else "stack"
                if expr.name == "push":
                    rec.items.append(args[0])
                    self._emit(expr.line, "STACK_PUSH", f"{target}.push({args[0]})", f"Pushed {args[0]} to top", target_name=target, changed_vars=[target], visual_type="stack", emotion="happy", extra={"value": args[0]})
                    return args[0]
                if expr.name == "pop":
                    if not rec.items:
                        raise JavaRuntimeError("EmptyStackException", "Cannot pop from an empty stack", expr.line)
                    val = rec.items.pop()
                    self._emit(expr.line, "STACK_POP", f"{target}.pop()", f"Popped {val} from top", target_name=target, changed_vars=[target], visual_type="stack", emotion="surprised", extra={"value": val})
                    return val
                if expr.name == "peek":
                    if not rec.items:
                        raise JavaRuntimeError("EmptyStackException", "Cannot peek an empty stack", expr.line)
                    return rec.items[-1]
                if expr.name == "isEmpty":
                    return len(rec.items) == 0
                if expr.name == "size":
                    return len(rec.items)
            if isinstance(rec, _QueueBox):
                target = expr.receiver.name if isinstance(expr.receiver, VarRef) else "queue"
                if expr.name in ("add", "offer"):
                    rec.items.append(args[0])
                    self._emit(expr.line, "QUEUE_ENQUEUE", f"{target}.{expr.name}({args[0]})", f"Joined back: {args[0]}", target_name=target, changed_vars=[target], visual_type="queue", emotion="happy", extra={"value": args[0]})
                    return True
                if expr.name in ("remove", "poll"):
                    if not rec.items:
                        if expr.name == "poll":
                            return None
                        raise JavaRuntimeError("NoSuchElementException", "Cannot remove from an empty queue", expr.line)
                    val = rec.items.pop(0)
                    self._emit(expr.line, "QUEUE_DEQUEUE", f"{target}.{expr.name}()", f"Left front: {val}", target_name=target, changed_vars=[target], visual_type="queue", emotion="surprised", extra={"value": val})
                    return val
                if expr.name == "peek":
                    return rec.items[0] if rec.items else None
                if expr.name == "isEmpty":
                    return len(rec.items) == 0
                if expr.name == "size":
                    return len(rec.items)
            raise JavaRuntimeError("UnsupportedMethod", f"Method '{expr.name}' is not supported in the subset interpreter.", expr.line)
        raise JavaRuntimeError("RuntimeError", f"Unsupported expression at line {expr.line}", expr.line)


# ---------------------------------------------------------------------------
# Static Logical Issue Detector & Complexity Estimator
# ---------------------------------------------------------------------------

def detect_static_issues(source: str) -> List[Dict[str, Any]]:
    issues: List[Dict[str, Any]] = []
    lines = source.splitlines()

    max_zero_line: Optional[int] = None
    min_zero_line: Optional[int] = None
    uses_greater_max = False
    uses_less_min = False

    for idx, line in enumerate(lines, start=1):
        stripped = line.strip()
        if re.search(r"\bint\s+max\s*=\s*0\s*;", stripped):
            max_zero_line = idx
        if re.search(r"\bint\s+min\s*=\s*0\s*;", stripped):
            min_zero_line = idx
        if re.search(r">\s*max\b", stripped):
            uses_greater_max = True
        if re.search(r"<\s*min\b", stripped):
            uses_less_min = True
        if re.search(r"<\s*=\s*\w+\.length\b", stripped):
            issues.append({
                "category": "POTENTIAL_LOGICAL_ISSUE",
                "severity": "warning",
                "line": idx,
                "message": "Loop condition uses '<= length', which can cause an ArrayIndexOutOfBoundsException on the last iteration.",
                "suggestion": "Valid array indices run from 0 to arr.length - 1. Consider using '<' instead of '<='.",
            })
        if re.search(r"if\s*\([^)]*=\s*[^=][^)]*\)", stripped) and "==" not in stripped and "!=" not in stripped and "<=" not in stripped and ">=" not in stripped:
            issues.append({
                "category": "POTENTIAL_LOGICAL_ISSUE",
                "severity": "warning",
                "line": idx,
                "message": "Possible assignment '=' used inside an if condition instead of comparison '=='.",
                "suggestion": "Use '==' to compare values.",
            })

    if max_zero_line and uses_greater_max:
        issues.append({
            "category": "POTENTIAL_LOGICAL_ISSUE",
            "severity": "warning",
            "line": max_zero_line,
            "message": "Initializing 'max = 0' fails when all elements in the array are negative (it would return 0 instead of the largest negative number).",
            "suggestion": "Initialize 'int max = arr[0];' (after checking arr.length > 0) or 'Integer.MIN_VALUE'.",
        })
    if min_zero_line and uses_less_min:
        issues.append({
            "category": "POTENTIAL_LOGICAL_ISSUE",
            "severity": "warning",
            "line": min_zero_line,
            "message": "Initializing 'min = 0' fails when all elements in the array are positive (it would return 0 instead of the smallest number).",
            "suggestion": "Initialize 'int min = arr[0];' (after checking arr.length > 0) or 'Integer.MAX_VALUE'.",
        })

    return issues


def estimate_complexity(source: str) -> Dict[str, str]:
    loop_lines = [l for l in source.splitlines() if re.search(r"\b(for|while)\s*\(", l)]
    max_nested = 0
    depth = 0
    loop_depths: List[int] = []
    for line in source.splitlines():
        if re.search(r"\b(for|while)\s*\(", line):
            loop_depths.append(depth)
            max_nested = max(max_nested, len(loop_depths))
        depth += line.count("{") - line.count("}")
        while loop_depths and depth <= loop_depths[-1]:
            loop_depths.pop()

    if max_nested >= 2:
        time_c = "O(n²)"
    elif len(loop_lines) >= 1:
        time_c = "O(n)"
    else:
        time_c = "O(1)"

    if re.search(r"new\s+\w+\s*\[|new\s+Stack|new\s+LinkedList", source):
        space_c = "O(n)"
    else:
        space_c = "O(1)"

    return {"time": time_c, "space": space_c}


def run_test_cases(source: str, test_cases: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    results: List[Dict[str, Any]] = []
    for tc in test_cases:
        overrides = tc.get("overrides") or {}
        tracer = JavaSubsetTracer(source, test_overrides=overrides)
        res = tracer.run()
        actual = res["stdout"].strip()
        expected = str(tc.get("expectedOutput", "")).strip()
        passed = res["compilationSuccess"] and res["runtimeSuccess"] and actual == expected
        results.append({
            "label": tc.get("label", "Test case"),
            "caseType": tc.get("caseType", "NORMAL"),
            "inputData": tc.get("inputData", ""),
            "expectedOutput": expected,
            "actualOutput": actual if res["runtimeSuccess"] else "",
            "passed": passed,
            "errorMessage": res["stderr"] if not res["runtimeSuccess"] else None,
        })
    return results
