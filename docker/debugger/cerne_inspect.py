"""Inspeção estruturada para o Debugger Workbench (roda dentro do GDB).

Acrescenta três comandos à interface MI. Eles só LEEM: não executam o programa,
não chamam funções dele e não alteram memória.

  -cerne-target                  o que o GDB sabe do alvo (arquitetura, ordem dos bytes)
  -cerne-variables <pedido>      variáveis de um frame, com tipo, endereço, estado e filhos
  -cerne-regions <pedido>        mapeamento de /proc/<pid>/maps que contém cada endereço

O pedido é JSON em base64 (alfabeto seguro na linguagem MI) e a resposta é um campo
`json`. Os valores vêm da API do GDB; nada é obtido lendo texto de terminal.

Estados de uma variável:
  ok             o GDB leu o valor
  pending        a declaração ainda não executou: os bytes existem, o objeto não
  optimized-out  o compilador não deixou o valor em lugar nenhum
  unavailable    o GDB não conseguiu avaliar (motivo em `detail`)
  unreadable     o endereço do objeto não pôde ser lido
  null           ponteiro nulo
  bad-pointer    ponteiro cujo destino não pode ser lido
`doubt`, quando presente, diz por que um valor lido pode ainda não valer.
"""

import base64
import json
import os
import re
import time
import zlib

import gdb

MAX_NODES = 600
MAX_CHILDREN = 100
MAX_TEXT = 200
BUDGET_SECONDS = 4.0

# Variáveis que o compilador cria para um range-for.
SYNTHETIC = re.compile(r"^(__for_(range|begin|end)|__(range|begin|end)\d+)$")


def request(argv):
    if len(argv) != 1:
        raise gdb.GdbError("um argumento")
    return json.loads(base64.b64decode(argv[0], validate=True))


def hexaddr(value):
    return "0x%x" % (int(value) & 0xFFFFFFFFFFFFFFFF)


def clip(text):
    return text if len(text) <= MAX_TEXT else text[: MAX_TEXT - 1] + "…"


# --------------------------------------------------------------------------
# Onde, no texto e no código de máquina, a declaração de uma variável executa
# --------------------------------------------------------------------------

_sources = {}


def source_lines(symtab):
    if symtab is None:
        return []
    name = symtab.fullname()
    if name not in _sources:
        try:
            with open(name, encoding="utf-8", errors="replace") as f:
                _sources[name] = f.read().split("\n")
        except OSError:
            _sources[name] = []
    return _sources[name]


def declaration_end(lines, first):
    """Última linha da declaração que começa em `first` (1-based): acompanha ( [ e chaves de
    inicializador, não as de um bloco (`for (…) {`, `if (…) {`)."""
    depth = 0
    for number in range(first, min(first + 40, len(lines) + 1)):
        text = re.sub(r'"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|//.*', '""', lines[number - 1])
        for i, ch in enumerate(text):
            if ch in "([":
                depth += 1
            elif ch in ")]":
                depth -= 1
            elif ch == "{":
                if depth == 0 and text[:i].rstrip().endswith(")"):
                    return number
                depth += 1
            elif ch == "}":
                depth -= 1
            elif ch == ";" and depth <= 0:
                return number
        if depth < 0:
            return number
    return first


class Position:
    """O ponto de execução de um frame, para decidir se uma declaração já executou."""

    def __init__(self, frame, level):
        self.level = level
        self.pc = frame.pc()
        sal = frame.find_sal()
        self.symtab = sal.symtab
        self.line = sal.line if sal.symtab else 0
        self.entries = []  # (endereço, linha) da função, em ordem
        self.prologue = False
        function = frame.function()
        if function is None or self.symtab is None:
            return
        block = function.symtab and frame.block()
        while block and block.function is None:
            block = block.superblock
        if not block:
            return
        table = function.symtab.linetable()
        if table is None:
            return
        entries = sorted((e.pc, e.line) for e in table if block.start <= e.pc < block.end and e.line > 0)
        self.entries = entries
        later = [pc for pc, _ in entries if pc > block.start]
        # O GDB usa a segunda entrada da tabela de linhas como fim do prólogo; antes dela,
        # os parâmetros ainda não foram guardados nos seus lugares.
        self.prologue = level == 0 and bool(later) and self.pc < later[0]

    def first_run(self, line):
        """Trecho [início, fim) do primeiro código gerado para a linha."""
        for i, (pc, number) in enumerate(self.entries):
            if number != line:
                continue
            for after, other in self.entries[i + 1 :]:
                if other != line:
                    return pc, after
            return pc, None
        return None

    def declaration(self, symbol):
        """None quando a declaração já executou; 'pending' ou 'declaring' quando não."""
        if not symbol.line or self.symtab is None or symbol.symtab is None:
            return None
        if symbol.symtab.fullname() != self.symtab.fullname():
            return None
        if symbol.line > self.line:
            return "pending"
        if symbol.line < self.line:
            lines = source_lines(self.symtab)
            return "declaring" if self.line <= declaration_end(lines, symbol.line) else None
        run = self.first_run(symbol.line)
        if run is None:
            return "declaring"
        start, end = run
        # Em um frame chamador, o pc é o endereço de retorno: a chamada em curso pode ser o inicializador.
        pc = self.pc if self.level == 0 else self.pc - 1
        if pc < start or (end is not None and pc >= end):
            return None
        if self.level > 0 or pc == start:
            return "pending"
        return "declaring"


# --------------------------------------------------------------------------
# Valores
# --------------------------------------------------------------------------

SCALARS = {
    gdb.TYPE_CODE_INT: "int",
    gdb.TYPE_CODE_FLT: "float",
    gdb.TYPE_CODE_BOOL: "bool",
    gdb.TYPE_CODE_CHAR: "char",
    gdb.TYPE_CODE_ENUM: "enum",
}


def is_char(t):
    t = t.strip_typedefs().unqualified()
    return t.sizeof == 1 and t.code in (gdb.TYPE_CODE_INT, gdb.TYPE_CODE_CHAR) and str(t) in ("char", "signed char", "unsigned char", "char8_t")


def printer_text(text):
    """Texto de um pretty-printer: str, gdb.Value ou string preguiçosa."""
    if text is None:
        return None
    if isinstance(text, str):
        return text
    if hasattr(text, "value") and not isinstance(text, gdb.Value):  # gdb.LazyString
        # `length` é o da string; nunca é lido mais que o exibido.
        length = min(text.length, MAX_TEXT) if text.length >= 0 else MAX_TEXT
        raw = text.value()
        return json.dumps(raw.string(encoding="utf-8", errors="replace", length=length), ensure_ascii=False)
    return text.format_string(max_depth=1, max_elements=8)


class Walker:
    def __init__(self, expanded):
        self.expanded = expanded
        self.nodes = 0
        self.truncated = False
        self.deadline = time.monotonic() + BUDGET_SECONDS

    def full(self):
        if self.nodes >= MAX_NODES or time.monotonic() > self.deadline:
            self.truncated = True
            return True
        return False

    def describe(self, name, key, value, role="local"):
        self.nodes += 1
        node = {"name": name, "key": key, "role": role, "type": str(value.type), "size": None, "address": None, "kind": "other", "state": "ok", "value": None, "expandable": False}
        try:
            self.fill(node, value)
        except gdb.MemoryError as error:
            node.update(state="unreadable", value=None, detail=clip(str(error)))
        except (gdb.error, RuntimeError, ValueError, UnicodeError, OverflowError, StopIteration) as error:
            node.update(state="unavailable", value=None, detail=clip(str(error)))
        return node

    def fill(self, node, value):
        node["size"] = value.type.strip_typedefs().sizeof
        if value.is_optimized_out:
            node["state"] = "optimized-out"
            return
        code = value.type.strip_typedefs().code
        if code in (gdb.TYPE_CODE_REF, gdb.TYPE_CODE_RVALUE_REF):
            self.reference(node, value)
            return
        if value.address is not None:
            node["address"] = hexaddr(value.address)
        value.fetch_lazy()
        raw = bytes(value.bytes) if 0 < node["size"] <= 4096 else b""
        if 0 < len(raw) <= 16:
            node["bytes"] = raw.hex()
        elif raw:
            node["digest"] = "%08x" % zlib.crc32(raw)

        visualizer = gdb.default_visualizer(value)
        if visualizer is not None:
            self.printed(node, value, visualizer)
        elif code == gdb.TYPE_CODE_PTR:
            self.pointer(node, value)
        elif code in (gdb.TYPE_CODE_STRUCT, gdb.TYPE_CODE_UNION):
            self.aggregate(node, value)
        elif code == gdb.TYPE_CODE_ARRAY:
            self.array(node, value)
        else:
            # O GDB trata char como um inteiro de um byte; o nome do tipo distingue os dois.
            node["kind"] = "char" if str(value.type.strip_typedefs().unqualified()) == "char" else SCALARS.get(code, "other")
            node["value"] = clip(value.format_string(symbols=True))

    # ------------------------------------------------------------------

    def children(self, node, items):
        """`items` produz (nome, função que devolve o gdb.Value, papel). Só são lidos se o nó está expandido."""
        if node["key"] not in self.expanded:
            return
        out = []
        for i, (name, read, role) in enumerate(items):
            if len(out) >= MAX_CHILDREN or self.full():
                node["truncated"] = True
                break
            key = "%s/%d" % (node["key"], i)
            try:
                child = read()
            except (gdb.error, RuntimeError) as error:
                self.nodes += 1
                state = "unreadable" if isinstance(error, gdb.MemoryError) else "unavailable"
                out.append({"name": name, "key": key, "role": role, "type": "?", "size": None, "address": None, "kind": "other", "state": state, "value": None, "expandable": False, "detail": clip(str(error))})
                continue
            out.append(self.describe(name, key, child, role))
        node["children"] = out

    def reference(self, node, value):
        node["kind"] = "reference"
        target = value.referenced_value()
        node["target"] = hexaddr(target.address) if target.address is not None else None
        node["address"] = node["target"]
        inner = {"key": node["key"], "state": "ok", "value": None, "expandable": False}
        inner["size"] = target.type.strip_typedefs().sizeof
        inner["kind"] = "other"
        target.fetch_lazy()
        self.fill(inner, target)
        node["size"] = inner["size"]
        for field in ("state", "value", "expandable", "children", "truncated", "bytes", "digest", "count", "target"):
            if field in inner:
                if field == "target":
                    node["pointee"] = inner[field]
                else:
                    node[field] = inner[field]

    def pointer(self, node, value):
        node["kind"] = "pointer"
        target_type = value.type.strip_typedefs().target().strip_typedefs()
        address = int(value) & 0xFFFFFFFFFFFFFFFF
        node["target"] = hexaddr(address)
        if address == 0:
            node.update(state="null", value="nullptr")
            return
        if target_type.code == gdb.TYPE_CODE_FUNC:
            node["kind"] = "function"
            node["value"] = clip(value.format_string(symbols=True))
            return
        if target_type.code == gdb.TYPE_CODE_VOID or target_type.sizeof == 0:
            node["value"] = node["target"]
            return
        try:
            target = value.dereference()
            target.fetch_lazy()
        except gdb.MemoryError as error:
            node.update(state="bad-pointer", value=node["target"], detail=clip(str(error)))
            return
        except gdb.error as error:
            node.update(value=node["target"], detail=clip(str(error)))
            return
        node["value"] = node["target"]
        if is_char(target_type):
            try:
                text = self.c_string(value)
                if text is not None:
                    node["value"] = "%s %s" % (node["target"], text)
            except gdb.error:
                pass
        node["expandable"] = True
        self.children(node, [("*" + node_name(node), lambda: target, "pointee")])

    def c_string(self, value):
        """Até MAX_TEXT bytes, parando no terminador; None quando não há terminador legível por perto."""
        inferior = gdb.selected_inferior()
        address = int(value) & 0xFFFFFFFFFFFFFFFF
        data = b""
        while len(data) < MAX_TEXT:
            try:
                piece = bytes(inferior.read_memory(address + len(data), 1))
            except gdb.error:
                return None
            if piece == b"\0":
                return json.dumps(data.decode("utf-8", "replace"), ensure_ascii=False)
            data += piece
        return json.dumps(data.decode("utf-8", "replace"), ensure_ascii=False) + "…"

    def aggregate(self, node, value):
        node["kind"] = "struct"
        fields = [f for f in value.type.strip_typedefs().fields() if hasattr(f, "bitpos")]
        node["count"] = len(fields)
        node["value"] = clip(value.format_string(max_depth=1, max_elements=6, repeat_threshold=0, symbols=False))
        node["expandable"] = bool(fields)

        def items():
            for f in fields:
                name = "base " + f.name if f.is_base_class else (f.name or "(anônimo)")
                role = "base" if f.is_base_class else "artificial" if f.artificial else "member"
                yield name, (lambda f=f: value[f]), role

        self.children(node, items())

    def array(self, node, value):
        node["kind"] = "array"
        t = value.type.strip_typedefs()
        low, high = t.range()
        count = high - low + 1
        node["count"] = count
        node["value"] = clip(value.format_string(max_elements=8, max_depth=2, repeat_threshold=0))
        node["expandable"] = count > 0
        self.children(node, ((("[%d]" % i), (lambda i=i: value[i]), "element") for i in range(low, high + 1)))

    def printed(self, node, value, visualizer):
        """Tipo com pretty-printer (std::string, std::vector, std::unique_ptr…)."""
        node["kind"] = "library"
        hint = visualizer.display_hint() if hasattr(visualizer, "display_hint") else None
        text = printer_text(visualizer.to_string()) if hasattr(visualizer, "to_string") else None
        node["value"] = clip(text) if text is not None else "{…}"
        if not hasattr(visualizer, "children"):
            return
        if hint == "string":
            return
        try:
            first = next(iter(visualizer.children()), None)
        except gdb.error as error:
            node.update(state="unavailable", value=None, detail=clip(str(error)))
            return
        node["expandable"] = first is not None

        def as_value(child):
            return child if isinstance(child, gdb.Value) else gdb.Value(child)

        def items():
            iterator = iter(visualizer.children())
            if hint == "map":
                # Chaves e valores vêm alternados.
                for _, k in iterator:
                    try:
                        _, v = next(iterator)
                    except StopIteration:
                        return
                    label = k.format_string(max_elements=24) if isinstance(k, gdb.Value) else str(k)
                    yield "[%s]" % clip(label), (lambda v=v: as_value(v)), "element"
                return
            for name, child in iterator:
                yield str(name), (lambda child=child: as_value(child)), "element"

        self.children(node, items())


def node_name(node):
    return node.get("name") or ""


# --------------------------------------------------------------------------
# Comandos
# --------------------------------------------------------------------------


def frame_at(level):
    frame = gdb.newest_frame()
    for _ in range(level):
        frame = frame.older()
        if frame is None:
            raise gdb.GdbError("o frame %d não existe" % level)
    return frame


def special_member(frame):
    """'constructing' ou 'destroying' quando o frame é de um construtor ou destrutor."""
    function = frame.function()
    if function is None:
        return None
    name = re.sub(r"\[abi:[^\]]*\]", "", (function.name or "").split("(")[0])
    name = re.sub(r"<[^<>]*>", "", re.sub(r"<[^<>]*>", "", name))
    parts = name.split("::")
    if len(parts) < 2:
        return None
    if parts[-1] == parts[-2]:
        return "constructing"
    if parts[-1] == "~" + parts[-2]:
        return "destroying"
    return None


def declaring_blocks(block):
    """Os blocos léxicos visíveis, do atual ao da função, cada um com o que o identifica.

    A identidade de um bloco é o nível dele contado a partir da função e o deslocamento do seu
    início em relação ao dela. Nenhum dos dois depende de onde a execução está (a distância até o
    bloco atual depende) nem do endereço de carga do programa, que muda a cada reinício. O
    deslocamento separa blocos irmãos, mesmo escritos na mesma linha; o nível separa um bloco do
    que o contém quando os dois começam na mesma instrução.
    """
    chain = []
    while block is not None:
        chain.append(block)
        if block.function is not None:
            break
        block = block.superblock
    origin = chain[-1].start if chain else 0
    top = len(chain) - 1
    return [("%d.%x" % (top - i, (b.start - origin) & 0xFFFFFFFFFFFFFFFF), b) for i, b in enumerate(chain)]


class Variables(gdb.MICommand):
    def invoke(self, argv):
        ask = request(argv)
        level = int(ask["level"])
        exact = bool(ask["exact"])  # sem otimização, a ordem das linhas é a da execução
        frame = frame_at(level)
        walker = Walker(set(ask["expanded"]))
        try:
            block = frame.block()
        except RuntimeError:
            return {"json": json.dumps({"available": False, "variables": [], "truncated": False})}
        position = Position(frame, level)
        special = special_member(frame)
        found = []
        order = 0
        visible = set()
        for where, block in declaring_blocks(block):
            for symbol in block:
                if not (symbol.is_argument or symbol.is_variable):
                    continue
                found.append((not symbol.is_argument, symbol.line, order, where, symbol, symbol.name in visible))
                order += 1
            visible.update(s.name for s in block)
        found.sort(key=lambda item: item[:3])

        out = []
        omitted = False  # variáveis em escopo que não couberam na lista
        for _, line, _, where, symbol, shadowed in found:
            if walker.full():
                omitted = True
                break
            role = "argument" if symbol.is_argument else "static" if symbol.addr_class == gdb.SYMBOL_LOC_STATIC else "local"
            key = "%s@%d.%s" % (symbol.name, line, where)
            declared = position.declaration(symbol) if role == "local" else None
            doubt = None
            if role == "argument" and position.prologue:
                doubt = "prologue"
            elif declared == "declaring" or (declared == "pending" and not exact):
                doubt = "declaring"
            elif symbol.name == "this" and special:
                doubt = special
            try:
                value = symbol.value(frame)
            except (gdb.error, RuntimeError, TypeError) as error:
                node = {"name": symbol.name, "key": key, "role": role, "type": str(symbol.type), "size": None, "address": None, "kind": "other", "state": "unavailable", "value": None, "expandable": False, "detail": clip(str(error))}
            else:
                if declared == "pending" and exact:
                    # Nada do objeto é interpretado: só onde ele ficará, quanto ocupa e o tipo.
                    walker.nodes += 1
                    node = {"name": symbol.name, "key": key, "role": role, "type": str(value.type), "size": value.type.strip_typedefs().sizeof, "address": None, "kind": "other", "state": "pending", "value": None, "expandable": False}
                    try:
                        if value.type.strip_typedefs().code not in (gdb.TYPE_CODE_REF, gdb.TYPE_CODE_RVALUE_REF) and value.address is not None:
                            node["address"] = hexaddr(value.address)
                    except gdb.error:
                        pass
                else:
                    node = walker.describe(symbol.name, key, value, role)
            if doubt:
                node["doubt"] = doubt
            if shadowed:
                node["shadowed"] = True
            if SYNTHETIC.match(symbol.name):
                node["role"] = "synthetic"
            node["line"] = line
            out.append(node)
        return {"json": json.dumps({"available": True, "variables": out, "truncated": walker.truncated, "omitted": omitted})}


class Target(gdb.MICommand):
    def invoke(self, argv):
        with open(gdb.current_progspace().filename, "rb") as f:
            head = f.read(20)
        little = head[5] == 1
        machine = int.from_bytes(head[18:20], "little" if little else "big")
        return {
            "json": json.dumps(
                {
                    "gdb": gdb.VERSION,
                    "debuggerPid": os.getpid(),
                    "machine": {183: "aarch64", 62: "x86-64"}.get(machine, "e_machine %d" % machine),
                    "bits": 64 if head[4] == 2 else 32,
                    "byteOrder": "little" if little else "big",
                }
            )
        }


class Regions(gdb.MICommand):
    def invoke(self, argv):
        addresses = [int(a, 16) for a in request(argv)["addresses"]]
        pid = gdb.selected_inferior().pid
        maps = []
        if pid:
            with open("/proc/%d/maps" % pid) as f:
                for line in f:
                    parts = line.split(None, 5)
                    low, high = (int(x, 16) for x in parts[0].split("-"))
                    maps.append((low, high, parts[1], parts[5].strip() if len(parts) > 5 else ""))
        out = []
        for a in addresses:
            hit = next((m for m in maps if m[0] <= a < m[1]), None)
            out.append(None if hit is None else {"start": hexaddr(hit[0]), "end": hexaddr(hit[1]), "permissions": hit[2], "name": hit[3]})
        return {"json": json.dumps({"regions": out})}


Variables("-cerne-variables")
Target("-cerne-target")
Regions("-cerne-regions")
