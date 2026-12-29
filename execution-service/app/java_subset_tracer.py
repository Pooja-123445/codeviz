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
    "HashMap", "HashSet", "ArrayList", "StringBuilder", "Map", "Set", "List",
    "Character", "Boolean", "Double",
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
class VarDeclList(Stmt):
    decls: List[VarDecl]


@dataclass
class StmtList(Stmt):
    stmts: List[Stmt]


@dataclass
class MethodDef:
    line: int
    return_type: str
    name: str
    params: List[Tuple[str, str]]
    body: Block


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
class TernaryExpr(Expr):
    cond: Expr
    true_expr: Expr
    false_expr: Expr


@dataclass
class IncDecExpr(Expr):
    target: str
    op: str  # ++ or --
    prefix: bool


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

TYPE_KEYWORDS = {
    "int", "long", "double", "float", "boolean", "String", "char",
    "Stack", "Queue", "LinkedList", "HashMap", "HashSet", "ArrayList",
    "StringBuilder", "Map", "Set", "List", "Character", "Boolean", "Double",
}


class Parser:
    def __init__(self, tokens: List[Token]):
        self.tokens = tokens
        self.pos = 0
        self.methods: Dict[str, MethodDef] = {}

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
        main_stmts: Optional[List[Stmt]] = None
        while not self.check("OP", "}") and not self.check("EOF"):
            if self._is_main_method_header():
                while not self.check("OP", "{") and not self.check("EOF"):
                    self.advance()
                block = self.parse_block()
                main_stmts = block.stmts
                continue

            # Try parsing a helper static method inside the class
            saved = self.pos
            helper = self._try_parse_helper_method()
            if helper is not None:
                self.methods[helper.name] = helper
                continue
            self.pos = saved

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
        return main_stmts

    def _try_parse_helper_method(self) -> Optional[MethodDef]:
        try:
            while self.peek().value in ("public", "private", "protected", "final", "static"):
                self.advance()
            line = self.peek().line
            if not (self.check("KW", "void") or self._is_type_start()):
                return None
            ret_type = "void" if self.match("KW", "void") else self._parse_type()[0]
            if not self.check("ID"):
                return None
            name = self.advance().value
            if not self.match("OP", "("):
                return None
            params: List[Tuple[str, str]] = []
            if not self.check("OP", ")"):
                while True:
                    if not self._is_type_start():
                        return None
                    p_type, p_arr = self._parse_type()
                    if not self.check("ID"):
                        return None
                    p_name = self.advance().value
                    if self.check("OP", "[") and self.peek(1).value == "]":
                        self.advance()
                        self.advance()
                        p_arr = True
                    params.append((f"{p_type}[]" if p_arr else p_type, p_name))
                    if not self.match("OP", ","):
                        break
            if not self.match("OP", ")") or not self.check("OP", "{"):
                return None
            body = self.parse_block()
            return MethodDef(line=line, return_type=ret_type, name=name, params=params, body=body)
        except Exception:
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
        # Optional generics e.g. Stack<Integer>, HashMap<Integer, Integer>
        if self.match("OP", "<"):
            inner = []
            depth = 1
            while depth > 0 and not self.check("EOF"):
                tok = self.advance()
                if tok.kind == "OP" and tok.value == "<":
                    depth += 1
                    inner.append("<")
                elif tok.kind == "OP" and tok.value == ">":
                    depth -= 1
                    if depth > 0:
                        inner.append(">")
                else:
                    inner.append(tok.value)
            base = f"{base}<{''.join(inner)}>"
        is_array = False
        if self.check("OP", "[") and self.peek(1).value == "]":
            self.advance()
            self.advance()
            is_array = True
        return base, is_array

    def parse_var_decl(self, require_semi: bool = True) -> Stmt:
        line = self.peek().line
        base_type, is_array = self._parse_type()
        decls: List[VarDecl] = []
        while True:
            name_tok = self.expect("ID", msg="Expected variable name")
            item_is_array = is_array
            if self.check("OP", "[") and self.peek(1).value == "]":
                self.advance()
                self.advance()
                item_is_array = True
            init = None
            if self.match("OP", "="):
                if self.check("OP", "{"):
                    init = self.parse_array_lit()
                else:
                    init = self.parse_expr()
            decls.append(VarDecl(line=line, var_type=base_type, name=name_tok.value, is_array=item_is_array, init=init))
            if not self.match("OP", ","):
                break
        if require_semi:
            self.expect("OP", ";", f"Missing ';' after declaration of '{decls[-1].name}' on line {line}")
        return decls[0] if len(decls) == 1 else VarDeclList(line=line, decls=decls)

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

        update: Optional[Stmt] = None
        if not self.check("OP", ")"):
            updates = [self.parse_simple_stmt()]
            while self.match("OP", ","):
                updates.append(self.parse_simple_stmt())
            update = updates[0] if len(updates) == 1 else StmtList(line=tok.line, stmts=updates)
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
        return self.parse_ternary()

    def parse_ternary(self) -> Expr:
        expr = self.parse_or()
        if self.match("OP", "?"):
            line = self.tokens[self.pos - 1].line
            t_expr = self.parse_expr()
            self.expect("OP", ":", "Expected ':' in ternary expression")
            f_expr = self.parse_ternary()
            return TernaryExpr(line=line, cond=expr, true_expr=t_expr, false_expr=f_expr)
        return expr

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
        if t.kind == "OP" and t.value in ("++", "--"):
            self.advance()
            id_tok = self.expect("ID", msg=f"Expected variable name after '{t.value}'")
            return IncDecExpr(line=t.line, target=id_tok.value, op=t.value, prefix=True)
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
            elif self.peek().kind == "OP" and self.peek().value in ("++", "--") and isinstance(expr, VarRef):
                op = self.advance().value
                expr = IncDecExpr(line=expr.line, target=expr.name, op=op, prefix=False)
            elif isinstance(expr, VarRef) and self.match("OP", "("):
                args: List[Expr] = []
                if not self.check("OP", ")"):
                    args.append(self.parse_expr())
                    while self.match("OP", ","):
                        args.append(self.parse_expr())
                self.expect("OP", ")", "Expected ')' after method arguments")
                expr = MethodCall(line=expr.line, receiver=None, name=expr.name, args=args)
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
                if self.match("OP", "]"):
                    return self.parse_array_lit()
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
    if isinstance(e, TernaryExpr):
        return f"{fmt_expr(e.cond)} ? {fmt_expr(e.true_expr)} : {fmt_expr(e.false_expr)}"
    if isinstance(e, IncDecExpr):
        return f"{e.op}{e.target}" if e.prefix else f"{e.target}{e.op}"
    if isinstance(e, FieldAccess):
        return f"{fmt_expr(e.obj)}.{e.field_name}"
    if isinstance(e, MethodCall):
        rec = f"{fmt_expr(e.receiver)}." if e.receiver else ""
        return f"{rec}{e.name}({', '.join(fmt_expr(x) for x in e.args)})"
    return ""


def fmt_stmt_summary(stmt: Optional[Stmt]) -> str:
    if stmt is None:
        return ""
    if isinstance(stmt, Block):
        if not stmt.stmts:
            return "{}"
        parts = [fmt_stmt_summary(s) for s in stmt.stmts[:3]]
        suffix = " ..." if len(stmt.stmts) > 3 else ""
        return "; ".join(p for p in parts if p) + suffix
    if isinstance(stmt, VarDecl):
        init_s = f" = {fmt_expr(stmt.init)}" if stmt.init is not None else ""
        return f"{stmt.var_type} {stmt.name}{init_s}"
    if isinstance(stmt, VarDeclList):
        return ", ".join(fmt_stmt_summary(d) for d in stmt.decls)
    if isinstance(stmt, Assign):
        idx_s = f"[{fmt_expr(stmt.index_expr)}]" if stmt.index_expr is not None else ""
        return f"{stmt.target}{idx_s} {stmt.op} {fmt_expr(stmt.value)}"
    if isinstance(stmt, UpdateStmt):
        return f"{stmt.target}{stmt.op}"
    if isinstance(stmt, StmtList):
        return ", ".join(fmt_stmt_summary(s) for s in stmt.stmts)
    if isinstance(stmt, BreakStmt):
        return "break (exit loop)"
    if isinstance(stmt, ContinueStmt):
        return "continue (next iteration)"
    if isinstance(stmt, ReturnStmt):
        return f"return {fmt_expr(stmt.value)}".strip()
    if isinstance(stmt, ExprStmt):
        return fmt_expr(stmt.expr)
    if isinstance(stmt, IfStmt):
        return f"if ({fmt_expr(stmt.cond)}) ..."
    return ""


POINTER_VAR_NAMES = {
    "i", "j", "k", "idx", "left", "right", "l", "r", "low", "high", "mid",
    "start", "end", "slow", "fast", "read", "write", "p1", "p2", "curr", "prev",
    "windowStart", "windowEnd",
}


# ---------------------------------------------------------------------------
# Deterministic Interpreter & Trace Recorder
# ---------------------------------------------------------------------------

class _StackBox:
    def __init__(self):
        self.items: List[Any] = []


class _QueueBox:
    def __init__(self):
        self.items: List[Any] = []


class _MapBox:
    def __init__(self):
        self.items: Dict[Any, Any] = {}


class _SetBox:
    def __init__(self):
        self.items: List[Any] = []


class _ListBox:
    def __init__(self):
        self.items: List[Any] = []


class _StringBuilderBox:
    def __init__(self, initial: str = ""):
        self.buf: List[str] = [initial] if initial else []

    def value(self) -> str:
        return "".join(self.buf)


class JavaSubsetTracer:
    def __init__(self, source: str, test_overrides: Optional[Dict[str, Any]] = None):
        self.source = source
        self.source_lines = source.splitlines()
        self.test_overrides = test_overrides or {}
        self.scopes: List[Dict[str, Any]] = [{}]
        self.types: Dict[str, str] = {}
        self.methods: Dict[str, MethodDef] = {}
        self.stdout_buf: List[str] = []
        self.steps: List[Dict[str, Any]] = []
        self.active_pointer: Optional[Tuple[str, int]] = None
        self.override_applied = False
        self.call_depth = 0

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
                elif isinstance(v, _MapBox):
                    flat[k] = [f"{mk} → {mv}" for mk, mv in v.items.items()]
                    ds_kinds[k] = "hashmap"
                elif isinstance(v, _SetBox):
                    flat[k] = list(v.items)
                    ds_kinds[k] = "hashset"
                elif isinstance(v, _ListBox):
                    flat[k] = copy.deepcopy(v.items)
                    ds_kinds[k] = "array"
                elif isinstance(v, _StringBuilderBox):
                    flat[k] = v.value()
                    ds_kinds[k] = "StringBuilder"
                elif isinstance(v, list):
                    flat[k] = copy.deepcopy(v)
                    ds_kinds[k] = "array"
                else:
                    flat[k] = v
                    ds_kinds[k] = self.types.get(k, type(v).__name__)
        return flat, ds_kinds

    def _build_active_pointers(self, snap: Dict[str, Any], ds_kinds: Dict[str, str]) -> Dict[str, Dict[str, Any]]:
        sequences = [
            (k, v)
            for k, v in snap.items()
            if isinstance(v, list) and ds_kinds.get(k) == "array"
        ]
        if not sequences:
            sequences = [
                (k, list(v))
                for k, v in snap.items()
                if isinstance(v, str) and ds_kinds.get(k) in ("String", "str") and len(v) >= 2
            ]
        if not sequences:
            return {}
        primary_name, primary_seq = sequences[0]
        ptrs: Dict[str, Dict[str, Any]] = {}
        for k, v in snap.items():
            if isinstance(v, bool) or not isinstance(v, int):
                continue
            if k in POINTER_VAR_NAMES or k.endswith(("Idx", "Index", "Ptr")):
                in_bounds = 0 <= v < len(primary_seq)
                ptrs[k] = {
                    "name": k,
                    "index": v,
                    "target": primary_name,
                    "length": len(primary_seq),
                    "inBounds": in_bounds,
                    "element": primary_seq[v] if in_bounds else None,
                }
        return ptrs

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
        merged_extra = dict(extra or {})
        active_ptrs = self._build_active_pointers(snap, ds_kinds)
        if active_ptrs and "activePointers" not in merged_extra:
            merged_extra["activePointers"] = active_ptrs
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
            "extra": merged_extra,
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
            self.methods = parser.methods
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
        except _ReturnSignal:
            pass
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

        if isinstance(stmt, VarDeclList):
            for decl in stmt.decls:
                self._exec_stmt(decl)
            return

        if isinstance(stmt, StmtList):
            for sub in stmt.stmts:
                self._exec_stmt(sub)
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
            if isinstance(val, int) and not isinstance(val, bool) and stmt.name in POINTER_VAR_NAMES:
                self.active_pointer = (stmt.name, val)

            if isinstance(val, _StackBox):
                self._emit(stmt.line, "STACK_INITIALIZED", f"{stmt.var_type} {stmt.name} = new Stack<>()", "[]", target_name=stmt.name, changed_vars=[stmt.name], visual_type="stack", emotion="happy")
            elif isinstance(val, _QueueBox):
                self._emit(stmt.line, "QUEUE_INITIALIZED", f"{stmt.var_type} {stmt.name} = new LinkedList<>()", "[]", target_name=stmt.name, changed_vars=[stmt.name], visual_type="queue", emotion="happy")
            elif isinstance(val, _MapBox):
                self._emit(stmt.line, "HASHMAP_INITIALIZED", f"{stmt.var_type} {stmt.name} = new HashMap<>()", "{}", target_name=stmt.name, changed_vars=[stmt.name], visual_type="hashmap", emotion="happy")
            elif isinstance(val, _SetBox):
                self._emit(stmt.line, "HASHSET_INITIALIZED", f"{stmt.var_type} {stmt.name} = new HashSet<>()", "[]", target_name=stmt.name, changed_vars=[stmt.name], visual_type="hashset", emotion="happy")
            elif isinstance(val, _ListBox):
                self._emit(stmt.line, "ARRAY_INITIALIZED", f"{stmt.var_type} {stmt.name} = new ArrayList<>()", "[]", target_name=stmt.name, changed_vars=[stmt.name], visual_type="array", emotion="happy")
            elif isinstance(val, _StringBuilderBox):
                self._emit(stmt.line, "VARIABLE_INITIALIZED", f"{stmt.var_type} {stmt.name} = new StringBuilder()", f'"{val.value()}"', target_name=stmt.name, changed_vars=[stmt.name], visual_type="variable", emotion="explaining")
            elif isinstance(val, list):
                self._emit(stmt.line, "ARRAY_INITIALIZED", f"{stmt.var_type}[] {stmt.name} = {val}", str(val), target_name=stmt.name, changed_vars=[stmt.name], visual_type="array", emotion="happy")
            else:
                init_expr_str = fmt_expr(stmt.init) if stmt.init is not None else str(val)
                extra_init: Dict[str, Any] = {}
                if stmt.init is not None and not isinstance(stmt.init, Literal):
                    bd = self._build_expr_breakdown(stmt.name, stmt.init, val)
                    if bd:
                        extra_init["breakdown"] = bd
                eval_display = extra_init["breakdown"]["formula"] if extra_init.get("breakdown", {}).get("formula") else str(val)
                self._emit(
                    stmt.line,
                    "VARIABLE_INITIALIZED",
                    f"{stmt.var_type} {stmt.name} = {init_expr_str}",
                    eval_display,
                    target_name=stmt.name,
                    changed_vars=[stmt.name],
                    visual_type="variable",
                    emotion="explaining",
                    extra=extra_init,
                )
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
                breakdown: Dict[str, Any] = {
                    "target": stmt.target,
                    "oldValue": old_val,
                    "rhsExpr": fmt_expr(stmt.value),
                    "rhsValue": rhs,
                    "newValue": new_val,
                    "assignOp": stmt.op,
                }
                if stmt.op in ("+=", "-=", "*=", "/=", "%="):
                    op_sym = stmt.op[0]
                    breakdown["leftLabel"] = stmt.target
                    breakdown["leftVal"] = old_val
                    breakdown["opSymbol"] = op_sym
                    breakdown["rightLabel"] = fmt_expr(stmt.value)
                    breakdown["rightVal"] = rhs
                    breakdown["formula"] = f"{old_val} {op_sym} {rhs} = {new_val}"
                elif isinstance(stmt.value, BinaryExpr):
                    try:
                        lv = self._eval_expr(stmt.value.left)
                        rv = self._eval_expr(stmt.value.right)
                        breakdown["leftLabel"] = fmt_expr(stmt.value.left)
                        breakdown["leftVal"] = lv
                        breakdown["opSymbol"] = stmt.value.op
                        breakdown["rightLabel"] = fmt_expr(stmt.value.right)
                        breakdown["rightVal"] = rv
                        breakdown["formula"] = f"{lv} {stmt.value.op} {rv} = {new_val}"
                    except Exception:
                        breakdown["formula"] = f"{old_val} → {new_val}"
                else:
                    breakdown["formula"] = f"{old_val} → {new_val}"

                self._emit(
                    stmt.line,
                    "VARIABLE_UPDATED",
                    f"{stmt.target} {stmt.op} {fmt_expr(stmt.value)}",
                    breakdown["formula"],
                    target_name=stmt.target,
                    changed_vars=[stmt.target],
                    visual_type="variable",
                    emotion="celebrating" if stmt.target in ("max", "min", "sum", "foundIndex", "result") else "explaining",
                    extra={"oldValue": old_val, "newValue": new_val, "breakdown": breakdown},
                )
            return

        if isinstance(stmt, UpdateStmt):
            scope = self._lookup_scope(stmt.target)
            if scope is None:
                raise JavaRuntimeError("CompilationError", f"Cannot find variable '{stmt.target}'", stmt.line)
            old_val = scope[stmt.target]
            new_val = old_val + 1 if stmt.op == "++" else old_val - 1
            scope[stmt.target] = new_val
            if stmt.target in POINTER_VAR_NAMES:
                self.active_pointer = (stmt.target, int(new_val))
            op_sym = "+" if stmt.op == "++" else "-"
            breakdown = {
                "target": stmt.target,
                "oldValue": old_val,
                "rhsExpr": f"{stmt.target} {op_sym} 1",
                "rhsValue": 1,
                "newValue": new_val,
                "assignOp": "=",
                "leftLabel": stmt.target,
                "leftVal": old_val,
                "opSymbol": op_sym,
                "rightLabel": "1",
                "rightVal": 1,
                "formula": f"{old_val} {op_sym} 1 = {new_val}",
                "originNote": self._pointer_destination_note(stmt.target, new_val),
            }
            self._emit(
                stmt.line,
                "VARIABLE_UPDATED",
                f"{stmt.target}{stmt.op}",
                f"{old_val} → {new_val}",
                pointer_name=stmt.target if stmt.target in POINTER_VAR_NAMES else None,
                pointer_index=int(new_val) if stmt.target in POINTER_VAR_NAMES else None,
                target_name=stmt.target,
                changed_vars=[stmt.target],
                visual_type="loop",
                emotion="explaining",
                extra={"oldValue": old_val, "newValue": new_val, "breakdown": breakdown},
            )
            return

        if isinstance(stmt, IfStmt):
            cond_val = bool(self._eval_expr(stmt.cond))
            detail = self._describe_comparison(stmt.cond)
            decision_analysis = self._build_decision_analysis(stmt, cond_val, detail)
            self._emit(
                stmt.line,
                "CONDITION_EVALUATED",
                fmt_expr(stmt.cond),
                f"{detail} → {'TRUE' if cond_val else 'FALSE'}",
                condition_result=cond_val,
                visual_type="condition",
                emotion="happy" if cond_val else "thinking",
                extra={"detail": detail, "decisionAnalysis": decision_analysis},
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
                iteration = 0
                header_str = (
                    f"for ({fmt_stmt_summary(stmt.init)}; {fmt_expr(stmt.cond)}; {fmt_stmt_summary(stmt.update)})"
                )
                while True:
                    if stmt.cond is not None:
                        cond_val = bool(self._eval_expr(stmt.cond))
                        detail = self._describe_comparison(stmt.cond)
                        ptr_n, ptr_i = self._guess_pointer()
                        loop_analysis = self._build_loop_analysis(
                            loop_type="for",
                            header=header_str,
                            cond_expr=stmt.cond,
                            cond_val=cond_val,
                            detail=detail,
                            iteration=iteration,
                            init_stmt=stmt.init,
                            update_stmt=stmt.update,
                        )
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
                            extra={"iteration": iteration, "detail": detail, "loopAnalysis": loop_analysis},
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
                total_len = len(seq)
                iter_label = fmt_expr(stmt.iterable)
                for idx, item in enumerate(seq):
                    self.scopes[-1][stmt.var_name] = item
                    self.types[stmt.var_name] = stmt.var_type
                    self.active_pointer = (stmt.var_name, idx)
                    loop_analysis = {
                        "loopType": "for-each",
                        "header": f"for ({stmt.var_type} {stmt.var_name} : {iter_label})",
                        "conditionExpr": f"index {idx} < {total_len}",
                        "conditionEvaluated": f"{idx} < {total_len} → TRUE ({stmt.var_name} = {item})",
                        "passNumber": idx + 1,
                        "totalExpected": total_len,
                        "boundsSummary": f"Visits every element in {iter_label} from index 0 to {max(0, total_len - 1)} ({total_len} total items). Currently on item #{idx + 1} ({item}).",
                        "whatHappensNow": f"Assigns {stmt.var_name} = {item} and executes loop body.",
                    }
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
                        extra={"iteration": idx, "loopAnalysis": loop_analysis},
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
            header_str = f"while ({fmt_expr(stmt.cond)})"
            while True:
                cond_val = bool(self._eval_expr(stmt.cond))
                detail = self._describe_comparison(stmt.cond)
                ptr_n, ptr_i = self._guess_pointer()
                loop_analysis = self._build_loop_analysis(
                    loop_type="while",
                    header=header_str,
                    cond_expr=stmt.cond,
                    cond_val=cond_val,
                    detail=detail,
                    iteration=iteration,
                )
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
                    extra={"iteration": iteration, "detail": detail, "loopAnalysis": loop_analysis},
                )
                if not cond_val:
                    break
                try:
                    self._exec_stmt(stmt.body)
                except _BreakSignal:
                    self._emit(stmt.line, "LOOP_COMPLETED", "break", "Exited while loop early", visual_type="loop", emotion="surprised")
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
        for name in ("i", "j", "idx", "left", "right", "low", "high", "mid", "slow", "fast", "start", "end", "read", "write"):
            scope = self._lookup_scope(name)
            if scope is not None and isinstance(scope[name], int) and not isinstance(scope[name], bool):
                return name, scope[name]
        return None, None

    def _safe_eval_pure(self, expr: Optional[Expr]) -> Tuple[bool, Any]:
        if expr is None:
            return False, None
        if isinstance(expr, IncDecExpr):
            return False, None
        if isinstance(expr, Literal):
            return True, expr.value
        if isinstance(expr, VarRef):
            scope = self._lookup_scope(expr.name)
            if scope is not None:
                return True, scope[expr.name]
            if expr.name in ("System", "Math", "Integer", "Arrays", "Character"):
                return True, ("__CLASS__", expr.name)
            return False, None
        if isinstance(expr, ArrayAccess):
            ok_idx, idx = self._safe_eval_pure(expr.index)
            scope = self._lookup_scope(expr.name)
            if ok_idx and scope is not None and isinstance(scope[expr.name], list) and isinstance(idx, int):
                arr = scope[expr.name]
                if 0 <= idx < len(arr):
                    return True, arr[idx]
            return False, None
        if isinstance(expr, FieldAccess):
            ok_obj, obj = self._safe_eval_pure(expr.obj)
            if not ok_obj:
                return False, None
            if obj == ("__CLASS__", "Integer") and expr.field_name == "MIN_VALUE":
                return True, -2147483648
            if obj == ("__CLASS__", "Integer") and expr.field_name == "MAX_VALUE":
                return True, 2147483647
            if isinstance(obj, (list, _ListBox)) and expr.field_name == "length":
                return True, len(obj.items if isinstance(obj, _ListBox) else obj)
            return False, None
        if isinstance(expr, MethodCall):
            if expr.receiver is not None and expr.name in ("length", "size", "charAt"):
                ok_rec, rec = self._safe_eval_pure(expr.receiver)
                if not ok_rec:
                    return False, None
                if expr.name == "length" and isinstance(rec, str):
                    return True, len(rec)
                if expr.name == "size" and hasattr(rec, "items"):
                    return True, len(rec.items)
                if expr.name == "charAt" and isinstance(rec, str) and len(expr.args) == 1:
                    ok_a, a = self._safe_eval_pure(expr.args[0])
                    if ok_a and isinstance(a, int) and 0 <= a < len(rec):
                        return True, rec[a]
            return False, None
        if isinstance(expr, UnaryExpr):
            ok_o, v = self._safe_eval_pure(expr.operand)
            if not ok_o:
                return False, None
            if expr.op == "!":
                return True, not bool(v)
            if expr.op == "-":
                return True, -v
            if expr.op == "+":
                return True, +v
        if isinstance(expr, BinaryExpr):
            ok_l, l = self._safe_eval_pure(expr.left)
            ok_r, r = self._safe_eval_pure(expr.right)
            if not (ok_l and ok_r):
                return False, None
            try:
                if expr.op == "+":
                    return True, (str(l) + str(r)) if (isinstance(l, str) or isinstance(r, str)) else (l + r)
                if expr.op == "-":
                    if isinstance(l, str) and isinstance(r, str) and len(l) == 1 and len(r) == 1:
                        return True, ord(l) - ord(r)
                    return True, l - r
                if expr.op == "*":
                    return True, l * r
                if expr.op == "/" and r != 0:
                    return True, int(l / r) if isinstance(l, int) and isinstance(r, int) else l / r
                if expr.op == "%" and r != 0:
                    return True, l % r
                if expr.op == "<":
                    return True, l < r
                if expr.op == "<=":
                    return True, l <= r
                if expr.op == ">":
                    return True, l > r
                if expr.op == ">=":
                    return True, l >= r
                if expr.op == "==":
                    return True, l == r
                if expr.op == "!=":
                    return True, l != r
                if expr.op == "&&":
                    return True, bool(l) and bool(r)
                if expr.op == "||":
                    return True, bool(l) or bool(r)
            except Exception:
                return False, None
        return False, None

    def _substitute_expr_values(self, expr: Optional[Expr]) -> str:
        if expr is None:
            return ""
        if isinstance(expr, Literal):
            return fmt_expr(expr)
        if isinstance(expr, VarRef):
            ok, val = self._safe_eval_pure(expr)
            return f"{expr.name} ({val})" if ok and not isinstance(val, (tuple, list)) else expr.name
        if isinstance(expr, ArrayAccess):
            ok_i, iv = self._safe_eval_pure(expr.index)
            ok_v, ev = self._safe_eval_pure(expr)
            idx_s = str(iv) if ok_i else fmt_expr(expr.index)
            return f"{expr.name}[{idx_s}] ({ev})" if ok_v else f"{expr.name}[{idx_s}]"
        if isinstance(expr, FieldAccess):
            ok, val = self._safe_eval_pure(expr)
            return f"{fmt_expr(expr)} ({val})" if ok else fmt_expr(expr)
        if isinstance(expr, MethodCall):
            ok, val = self._safe_eval_pure(expr)
            return f"{fmt_expr(expr)} ({val})" if ok else fmt_expr(expr)
        if isinstance(expr, BinaryExpr):
            return f"{self._substitute_expr_values(expr.left)} {expr.op} {self._substitute_expr_values(expr.right)}"
        if isinstance(expr, UnaryExpr):
            return f"{expr.op}{self._substitute_expr_values(expr.operand)}"
        return fmt_expr(expr)

    def _pointer_destination_note(self, var_name: str, val: Any) -> Optional[str]:
        if isinstance(val, bool) or not isinstance(val, int) or var_name not in POINTER_VAR_NAMES:
            return None
        snap, ds_kinds = self._snapshot()
        for k, v in snap.items():
            if isinstance(v, list) and ds_kinds.get(k) == "array":
                if 0 <= val < len(v):
                    pos_label = "first element" if val == 0 else ("last element" if val == len(v) - 1 else f"index {val}")
                    return f"Points to {k}[{val}] = {v[val]} ({pos_label} of length {len(v)})."
                return f"Index {val} is outside {k}[0..{max(0, len(v) - 1)}] (length {len(v)})."
            if isinstance(v, str) and ds_kinds.get(k) in ("String", "str") and len(v) >= 2:
                if 0 <= val < len(v):
                    return f"Points to {k}.charAt({val}) = '{v[val]}' (length {len(v)})."
        return None

    def _build_expr_breakdown(self, target: str, expr: Expr, new_val: Any) -> Optional[Dict[str, Any]]:
        rhs_str = fmt_expr(expr)
        origin_note = self._pointer_destination_note(target, new_val)
        bd: Dict[str, Any] = {
            "target": target,
            "rhsExpr": rhs_str,
            "rhsValue": new_val,
            "newValue": new_val,
            "assignOp": "=",
            "substituted": self._substitute_expr_values(expr),
            "originNote": origin_note,
        }
        if isinstance(expr, BinaryExpr):
            ok_l, lv = self._safe_eval_pure(expr.left)
            ok_r, rv = self._safe_eval_pure(expr.right)
            if ok_l and ok_r:
                bd["leftLabel"] = fmt_expr(expr.left)
                bd["leftVal"] = lv
                bd["opSymbol"] = expr.op
                bd["rightLabel"] = fmt_expr(expr.right)
                bd["rightVal"] = rv
                bd["formula"] = f"{lv} {expr.op} {rv} = {new_val}"
                if expr.op == "-" and fmt_expr(expr.right) == "1" and target in POINTER_VAR_NAMES:
                    bd["originNote"] = (
                        f"{fmt_expr(expr.left)} = {lv}; subtracting 1 converts length to 0-based last index ({lv} - 1 = {new_val})."
                        + (f" {origin_note}" if origin_note else "")
                    )
                return bd
        if isinstance(expr, FieldAccess) and expr.field_name == "length":
            bd["formula"] = f"{rhs_str} = {new_val}"
            bd["originNote"] = f"Reads total number of boxes in {fmt_expr(expr.obj)} ({new_val} elements, indexed 0 to {max(0, int(new_val) - 1)})."
            return bd
        if isinstance(expr, (ArrayAccess, MethodCall, VarRef)):
            bd["formula"] = f"{bd['substituted']} = {new_val}" if not isinstance(new_val, (list, dict)) else str(new_val)
            return bd
        return bd

    def _build_loop_analysis(
        self,
        loop_type: str,
        header: str,
        cond_expr: Optional[Expr],
        cond_val: bool,
        detail: str,
        iteration: int,
        init_stmt: Optional[Stmt] = None,
        update_stmt: Optional[Stmt] = None,
    ) -> Dict[str, Any]:
        cond_str = fmt_expr(cond_expr)
        substituted = self._substitute_expr_values(cond_expr)
        bounds_summary = f"Repeats while '{cond_str}' is TRUE."
        total_expected: Optional[int] = None

        if isinstance(cond_expr, BinaryExpr) and cond_expr.op in ("<", "<="):
            ok_l, lv = self._safe_eval_pure(cond_expr.left)
            ok_r, rv = self._safe_eval_pure(cond_expr.right)
            l_name = fmt_expr(cond_expr.left)
            r_name = fmt_expr(cond_expr.right)
            if ok_l and ok_r and isinstance(lv, int) and isinstance(rv, int):
                last_valid = rv - 1 if cond_expr.op == "<" else rv
                if loop_type == "for" and init_stmt is not None:
                    start_desc = fmt_stmt_summary(init_stmt)
                    if isinstance(init_stmt, VarDecl) and init_stmt.name == l_name:
                        total_expected = max(0, (rv - 0 if cond_expr.op == "<" else rv + 1))
                    bounds_summary = (
                        f"Starts at {start_desc}, runs while {l_name} {cond_expr.op} {r_name} ({rv}) "
                        f"→ valid range up to {last_valid}. Currently pass #{iteration + 1} ({l_name} = {lv})."
                    )
                else:
                    bounds_summary = (
                        f"Two-side guard: continues while {l_name} ({lv}) {cond_expr.op} {r_name} ({rv}). "
                        f"Stops automatically when {l_name} meets or crosses {r_name} ({l_name} {'>=' if cond_expr.op == '<' else '>'} {r_name})."
                    )
        elif isinstance(cond_expr, BinaryExpr) and cond_expr.op in (">", ">="):
            ok_l, lv = self._safe_eval_pure(cond_expr.left)
            ok_r, rv = self._safe_eval_pure(cond_expr.right)
            bounds_summary = (
                f"Countdown guard: continues while {fmt_expr(cond_expr.left)} ({lv}) {cond_expr.op} {fmt_expr(cond_expr.right)} ({rv}), "
                f"stopping once it drops past {rv}."
            )

        what_now = (
            f"Condition ({substituted}) is TRUE → entering loop body for pass #{iteration + 1}."
            if cond_val
            else f"Condition ({substituted}) is FALSE → loop finishes after {iteration} pass(es) and jumps to the line after '}}'."
        )
        return {
            "loopType": loop_type,
            "header": header,
            "conditionExpr": cond_str,
            "substituted": substituted,
            "conditionEvaluated": f"{detail} → {'TRUE' if cond_val else 'FALSE'}",
            "passNumber": iteration + 1 if cond_val else iteration,
            "totalExpected": total_expected,
            "boundsSummary": bounds_summary,
            "whatHappensNow": what_now,
        }

    def _build_decision_analysis(self, stmt: IfStmt, cond_val: bool, detail: str) -> Dict[str, Any]:
        substituted = self._substitute_expr_values(stmt.cond)
        true_action = fmt_stmt_summary(stmt.then_branch) or "Run if-block"
        false_action = (
            fmt_stmt_summary(stmt.else_branch)
            if stmt.else_branch is not None
            else "Skip if-block and keep current variable values unchanged"
        )
        return {
            "conditionExpr": fmt_expr(stmt.cond),
            "substituted": substituted,
            "evaluated": f"{detail} → {'TRUE' if cond_val else 'FALSE'}",
            "branchTaken": "THEN" if cond_val else ("ELSE" if stmt.else_branch is not None else "SKIP"),
            "trueAction": true_action,
            "falseAction": false_action,
        }

    def _describe_comparison(self, expr: Expr) -> str:
        if isinstance(expr, BinaryExpr):
            ok_l, lv = self._safe_eval_pure(expr.left)
            ok_r, rv = self._safe_eval_pure(expr.right)
            if ok_l and ok_r:
                return f"{lv} {expr.op} {rv}"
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
            if expr.class_name in ("HashMap", "Map"):
                return _MapBox()
            if expr.class_name in ("HashSet", "Set"):
                return _SetBox()
            if expr.class_name in ("ArrayList", "List"):
                return _ListBox()
            if expr.class_name == "StringBuilder":
                init_s = str(self._eval_expr(expr.args[0])) if expr.args else ""
                return _StringBuilderBox(init_s)
            raise JavaRuntimeError("UnsupportedType", f"Class '{expr.class_name}' is supported in Docker/JDK execution mode.", expr.line)
        if isinstance(expr, VarRef):
            scope = self._lookup_scope(expr.name)
            if scope is not None:
                return scope[expr.name]
            # Handle System.out / Math / Integer / Arrays / Character pseudo-namespaces
            if expr.name in ("System", "Math", "Integer", "Arrays", "Character"):
                return ("__CLASS__", expr.name)
            raise JavaRuntimeError("CompilationError", f"Cannot find symbol '{expr.name}'", expr.line)
        if isinstance(expr, TernaryExpr):
            cond_v = bool(self._eval_expr(expr.cond))
            return self._eval_expr(expr.true_expr if cond_v else expr.false_expr)
        if isinstance(expr, IncDecExpr):
            scope = self._lookup_scope(expr.target)
            if scope is None:
                raise JavaRuntimeError("CompilationError", f"Cannot find symbol '{expr.target}'", expr.line)
            old_val = scope[expr.target]
            new_val = old_val + 1 if expr.op == "++" else old_val - 1
            scope[expr.target] = new_val
            if expr.target in POINTER_VAR_NAMES:
                self.active_pointer = (expr.target, int(new_val))
            return new_val if expr.prefix else old_val
        if isinstance(expr, ArrayAccess):
            scope = self._lookup_scope(expr.name)
            if scope is None:
                raise JavaRuntimeError("CompilationError", f"Cannot find array '{expr.name}'", expr.line)
            arr = scope[expr.name]
            if isinstance(arr, _ListBox):
                arr = arr.items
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
                    def _jstr(x: Any) -> str:
                        if x is True:
                            return "true"
                        if x is False:
                            return "false"
                        if x is None:
                            return "null"
                        return str(x)
                    return _jstr(l) + _jstr(r)
                return l + r
            if expr.op == "-":
                if isinstance(l, str) and isinstance(r, str) and len(l) == 1 and len(r) == 1:
                    return ord(l) - ord(r)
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
            if expr.receiver is None and expr.name in self.methods:
                mdef = self.methods[expr.name]
                if self.call_depth >= 40:
                    raise JavaRuntimeError("StackOverflowError", f"Recursion depth exceeded calling '{expr.name}()'", expr.line)
                args = [self._eval_expr(a) for a in expr.args]
                self.call_depth += 1
                self._push_scope()
                try:
                    for idx_p, (p_type, p_name) in enumerate(mdef.params):
                        self.scopes[-1][p_name] = args[idx_p] if idx_p < len(args) else None
                        self.types[p_name] = p_type
                    self._emit(
                        expr.line,
                        "METHOD_CALLED",
                        f"{expr.name}({', '.join(str(a) for a in args)})",
                        "Entering method",
                        target_name=expr.name,
                        visual_type="story",
                        emotion="explaining",
                    )
                    try:
                        for s in mdef.body.stmts:
                            self._exec_stmt(s)
                        return None
                    except _ReturnSignal as ret:
                        self._emit(
                            expr.line,
                            "METHOD_RETURNED",
                            f"return {ret.value}",
                            str(ret.value),
                            target_name=expr.name,
                            visual_type="story",
                            emotion="celebrating",
                        )
                        return ret.value
                finally:
                    self._pop_scope()
                    self.call_depth -= 1

            rec = self._eval_expr(expr.receiver) if expr.receiver else None
            args = [self._eval_expr(a) for a in expr.args]
            if rec == ("__SYSTEM_OUT__",):
                if not args:
                    text = ""
                elif args[0] is True:
                    text = "true"
                elif args[0] is False:
                    text = "false"
                elif args[0] is None:
                    text = "null"
                else:
                    text = str(args[0])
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
                if expr.name == "pow":
                    return args[0] ** args[1]
                if expr.name == "sqrt":
                    return args[0] ** 0.5
            if rec == ("__CLASS__", "Integer"):
                if expr.name == "parseInt":
                    return int(str(args[0]).strip())
                if expr.name == "toString":
                    return str(args[0])
            if rec == ("__CLASS__", "Character"):
                ch = str(args[0])
                if expr.name == "isDigit":
                    return ch.isdigit()
                if expr.name == "isLetter":
                    return ch.isalpha()
                if expr.name == "isLetterOrDigit":
                    return ch.isalnum()
                if expr.name == "toLowerCase":
                    return ch.lower()
                if expr.name == "toUpperCase":
                    return ch.upper()
            if rec == ("__CLASS__", "Arrays"):
                if expr.name == "sort" and isinstance(args[0], list):
                    target = expr.args[0].name if isinstance(expr.args[0], VarRef) else "arr"
                    old_arr = list(args[0])
                    args[0].sort()
                    self._emit(
                        expr.line,
                        "ARRAY_UPDATED",
                        f"Arrays.sort({target})",
                        f"{old_arr} → {args[0]}",
                        target_name=target,
                        changed_vars=[target],
                        visual_type="array",
                        emotion="celebrating",
                    )
                    return None
                if expr.name == "toString" and isinstance(args[0], list):
                    return "[" + ", ".join(str(x) for x in args[0]) + "]"
            if isinstance(rec, str):
                if expr.name == "length":
                    return len(rec)
                if expr.name == "charAt":
                    idx = int(args[0])
                    if idx < 0 or idx >= len(rec):
                        raise JavaRuntimeError("StringIndexOutOfBoundsException", f"String index out of range: {idx}", expr.line)
                    return rec[idx]
                if expr.name == "substring":
                    return rec[int(args[0]):] if len(args) == 1 else rec[int(args[0]):int(args[1])]
                if expr.name == "indexOf":
                    return rec.find(str(args[0]))
                if expr.name == "split":
                    sep = str(args[0])
                    return rec.split(sep) if sep else list(rec)
                if expr.name == "toCharArray":
                    return list(rec)
                if expr.name == "trim":
                    return rec.strip()
                if expr.name == "equals":
                    return rec == str(args[0])
                if expr.name == "equalsIgnoreCase":
                    return rec.lower() == str(args[0]).lower()
                if expr.name == "toUpperCase":
                    return rec.upper()
                if expr.name == "toLowerCase":
                    return rec.lower()
            if isinstance(rec, _StringBuilderBox):
                target = expr.receiver.name if isinstance(expr.receiver, VarRef) else "sb"
                if expr.name == "append":
                    rec.buf.append(str(args[0]))
                    self._emit(expr.line, "VARIABLE_UPDATED", f"{target}.append({args[0]})", rec.value(), target_name=target, changed_vars=[target], visual_type="variable", emotion="happy")
                    return rec
                if expr.name == "reverse":
                    rec.buf = [rec.value()[::-1]]
                    self._emit(expr.line, "VARIABLE_UPDATED", f"{target}.reverse()", rec.value(), target_name=target, changed_vars=[target], visual_type="variable", emotion="celebrating")
                    return rec
                if expr.name == "toString":
                    return rec.value()
                if expr.name == "length":
                    return len(rec.value())
                if expr.name == "charAt":
                    return rec.value()[int(args[0])]
            if isinstance(rec, _MapBox):
                target = expr.receiver.name if isinstance(expr.receiver, VarRef) else "map"
                if expr.name == "put":
                    k, v = args[0], args[1]
                    old = rec.items.get(k)
                    rec.items[k] = v
                    self._emit(expr.line, "VARIABLE_UPDATED", f"{target}.put({k}, {v})", f"{k} → {v}", target_name=target, changed_vars=[target], visual_type="hashmap", emotion="happy", extra={"oldValue": old, "newValue": v})
                    return old
                if expr.name == "get":
                    return rec.items.get(args[0])
                if expr.name == "getOrDefault":
                    return rec.items.get(args[0], args[1])
                if expr.name == "containsKey":
                    return args[0] in rec.items
                if expr.name == "containsValue":
                    return args[0] in rec.items.values()
                if expr.name == "remove":
                    val = rec.items.pop(args[0], None)
                    self._emit(expr.line, "VARIABLE_UPDATED", f"{target}.remove({args[0]})", f"Removed {args[0]}", target_name=target, changed_vars=[target], visual_type="hashmap", emotion="explaining")
                    return val
                if expr.name == "size":
                    return len(rec.items)
                if expr.name == "isEmpty":
                    return len(rec.items) == 0
                if expr.name == "keySet":
                    return list(rec.items.keys())
                if expr.name == "values":
                    return list(rec.items.values())
            if isinstance(rec, _SetBox):
                target = expr.receiver.name if isinstance(expr.receiver, VarRef) else "set"
                if expr.name == "add":
                    added = args[0] not in rec.items
                    if added:
                        rec.items.append(args[0])
                    self._emit(expr.line, "VARIABLE_UPDATED", f"{target}.add({args[0]})", f"{'Added' if added else 'Duplicate'} {args[0]}", target_name=target, changed_vars=[target], visual_type="hashset", emotion="happy" if added else "thinking")
                    return added
                if expr.name == "contains":
                    return args[0] in rec.items
                if expr.name == "remove":
                    existed = args[0] in rec.items
                    if existed:
                        rec.items.remove(args[0])
                    return existed
                if expr.name == "size":
                    return len(rec.items)
                if expr.name == "isEmpty":
                    return len(rec.items) == 0
            if isinstance(rec, _ListBox):
                target = expr.receiver.name if isinstance(expr.receiver, VarRef) else "list"
                if expr.name == "add":
                    rec.items.append(args[0])
                    self._emit(expr.line, "ARRAY_UPDATED", f"{target}.add({args[0]})", str(rec.items), target_name=target, changed_vars=[target], visual_type="array", emotion="happy", extra={"updatedIndex": len(rec.items) - 1, "newValue": args[0]})
                    return True
                if expr.name == "get":
                    return rec.items[int(args[0])]
                if expr.name == "set":
                    idx = int(args[0])
                    old_v = rec.items[idx]
                    rec.items[idx] = args[1]
                    self._emit(expr.line, "ARRAY_UPDATED", f"{target}.set({idx}, {args[1]})", f"{old_v} → {args[1]}", target_name=target, changed_vars=[target], visual_type="array", emotion="explaining", extra={"updatedIndex": idx, "oldValue": old_v, "newValue": args[1]})
                    return old_v
                if expr.name == "remove":
                    val = rec.items.pop(int(args[0]))
                    return val
                if expr.name == "size":
                    return len(rec.items)
                if expr.name == "isEmpty":
                    return len(rec.items) == 0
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
