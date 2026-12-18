# This file was generated with the assistance of an AI coding tool.
"""Write the EXPORTED_FUNCTIONS list of the wasm main module (MAIN_MODULE=2).

The main module exports each symbol a plugin imports that neither the plugin
nor the plugins it depends on (transitively, from the manifest) define, and
the C functions that the generated API glue calls. Plugins load on demand, so
a symbol that only an unrelated plugin defines must come from the main module.
A mapping or document plugin also depends on the schema plugin of its schema,
whether or not the manifest lists it. OpenCASCADE symbols of a plugin that
depends on a kernel are left out: the kernel has to export them, and emcc
fails on an exported symbol that the main module does not define. Emscripten takes the list
as -sEXPORTED_FUNCTIONS=@file: C symbols are exported when defined, and JS
library functions in it go into the glue's table of imports, where the
dynamic linker finds them for the plugins.

Passing the plugins themselves on the link line gives the same exports, but
emcc then writes a JS stub into the glue for each import of each plugin.
"""

from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

# Given to each module by the dynamic linker when it loads it. Everything else,
# __stack_pointer included, comes from the main module's exports or the glue.
LINKER_PROVIDED = {"memory", "__indirect_function_table", "__memory_base", "__table_base"}
# First source name of a mangled name: _ZN18STEPControl_WriterC1Ev -> STEPControl_Writer.
FIRST_NAME = re.compile(r"^_Z(?:T[IVS])?N?[rVK]*(\d+)")
# OpenCASCADE classes are Package_Class; handles are in namespace opencascade.
OCCT_NAME = re.compile(r"^(opencascade|[A-Z][A-Za-z0-9]*_[A-Za-z0-9_]+)$")


def is_occt(symbol: str) -> bool:
    match = FIRST_NAME.match(symbol)
    if not match:
        return False
    start = match.end()
    return bool(OCCT_NAME.match(symbol[start:start + int(match.group(1))]))


def uleb(buf: bytes, pos: int) -> tuple[int, int]:
    result = shift = 0
    while True:
        byte = buf[pos]
        pos += 1
        result |= (byte & 0x7F) << shift
        if not byte & 0x80:
            return result, pos
        shift += 7


def name(buf: bytes, pos: int) -> tuple[str, int]:
    length, pos = uleb(buf, pos)
    return buf[pos:pos + length].decode("utf-8"), pos + length


def skip_limits(buf: bytes, pos: int) -> int:
    flags = buf[pos]
    _, pos = uleb(buf, pos + 1)
    if flags & 1:
        _, pos = uleb(buf, pos)
    return pos


def imports_and_exports(path: Path) -> tuple[set[str], set[str]]:
    data = path.read_bytes()
    if data[:4] != b"\0asm":
        raise SystemExit(f"{path} is not a wasm module")
    imports: set[str] = set()
    exports: set[str] = set()
    pos = 8
    while pos < len(data):
        sid = data[pos]
        size, body = uleb(data, pos + 1)
        if sid == 2:
            count, p = uleb(data, body)
            for _ in range(count):
                module, p = name(data, p)
                field, p = name(data, p)
                kind = data[p]
                p += 1
                if kind == 0:
                    _, p = uleb(data, p)
                elif kind == 1:
                    p = skip_limits(data, p + 1)
                elif kind == 2:
                    p = skip_limits(data, p)
                elif kind == 3:
                    p += 2
                elif kind == 4:
                    _, p = uleb(data, p + 1)
                if module in ("env", "GOT.mem", "GOT.func"):
                    imports.add(field)
        elif sid == 7:
            count, p = uleb(data, body)
            for _ in range(count):
                field, p = name(data, p)
                _, p = uleb(data, p + 1)
                exports.add(field)
        pos = body + size
    return imports, exports


def api_calls(path: Path) -> set[str]:
    """C functions the API glue calls as module._name(...)."""
    text = path.read_text(encoding="utf-8")
    called = set(re.findall(r"module\._([A-Za-z]\w*)\s*\(", text))
    assigned = set(re.findall(r"module\._([A-Za-z]\w*)\s*=[^=]", text))
    return called - assigned


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", type=Path, required=True, help="ifcopenshell_plugins.json")
    parser.add_argument("--api-glue", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()

    manifest = json.loads(args.manifest.read_text(encoding="utf-8"))
    root = args.manifest.parent
    plugins: dict[str, tuple[set[str], set[str]]] = {}
    depends: dict[str, list[str]] = {}
    for kind, entries in manifest.items():
        for pid, entry in entries.items():
            key = f"{kind}:{pid}"
            plugins[key] = imports_and_exports(root / entry["wasm"])
            depends[key] = list(entry.get("depends", []))
            schema = f"schema:{pid.rsplit('.', 1)[-1]}"
            if kind in ("mapping", "document") and schema not in depends[key]:
                depends[key].append(schema)
    if not plugins:
        raise SystemExit(f"No plugins in {args.manifest}")

    def closure(key: str, seen: set[str]) -> set[str]:
        for dep in depends.get(key, []):
            if dep not in seen:
                seen.add(dep)
                closure(dep, seen)
        return seen

    needed: set[str] = set()
    for key, (imports, exports) in plugins.items():
        defined = set(exports)
        dependencies = closure(key, set())
        for dep in dependencies:
            if dep in plugins:
                defined |= plugins[dep][1]
        missing = imports - defined
        if any(dep.startswith("kernel:") for dep in dependencies):
            missing = {s for s in missing if not is_occt(s)}
        needed |= missing
    needed = {s for s in needed if s not in LINKER_PROVIDED and not s.startswith("invoke_")}
    needed |= api_calls(args.api_glue)

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(sorted(f"_{s}" for s in needed), indent=0), encoding="utf-8")
    print(f"{len(needed)} main module exports for {len(plugins)} plugins -> {args.output}")


if __name__ == "__main__":
    main()
