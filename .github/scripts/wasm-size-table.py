# /// script
# ///
"""Print the sizes of a native WASM build as Markdown tables.

Used by `.github/workflows/build-ifcopenshell-native-wasm.yml`. The tables go
to stdout and, when GITHUB_STEP_SUMMARY is set, to the job summary.

For each `.wasm`: file size, gzip size, and the code, data, import, export
and custom sections, with the number of imports and exports and the bytes of
their names. For each glue file: size, gzip size, and the bytes of mangled
C++ names in it.

It also checks that each plugin finds its imports: in the exports of the main
module, in the exports of the plugins it depends on (transitively, from the
manifest), or in the JS imports of the glue. The loader passes
`allowUndefined: true`, so a missing function fails only when it is called.

A missing OpenCASCADE symbol in a plugin that depends on a kernel is a kernel
gap: the kernel plugin is expected to export it. Any other missing name is a
core gap: the main module should export it. With --strict, core gaps fail.
"""

from __future__ import annotations

import argparse
import gzip
import json
import os
import re
import sys
from pathlib import Path

SECTION_NAMES = {
    0: "custom", 1: "type", 2: "import", 3: "function", 4: "table", 5: "memory",
    6: "global", 7: "export", 8: "start", 9: "element", 10: "code", 11: "data",
    12: "datacount", 13: "tag",
}

# Given to each module by the dynamic linker when it loads it. Everything else,
# __stack_pointer included, comes from the main module's exports or the glue.
LINKER_PROVIDED = {"memory", "__indirect_function_table", "__memory_base", "__table_base"}

GLUE_FILES = ["ifcopenshell_wasm.mjs", "ifcopenshell_wasm.node.mjs", "ifcopenshell_api.mjs"]
MANGLED = re.compile(r"\b_{1,3}Z[A-Za-z0-9_$]+")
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
    return buf[pos:pos + length].decode("utf-8", "replace"), pos + length


def limits(buf: bytes, pos: int) -> int:
    flags = buf[pos]
    _, pos = uleb(buf, pos + 1)
    if flags & 1:
        _, pos = uleb(buf, pos)
    return pos


class Wasm:
    def __init__(self, path: Path):
        self.path = path
        data = path.read_bytes()
        self.size = len(data)
        self.gzip = len(gzip.compress(data, 6))
        self.sections: dict[str, int] = {}
        self.custom: dict[str, int] = {}
        self.imports: list[tuple[str, str, int]] = []
        self.exports: list[tuple[str, int]] = []
        if data[:4] != b"\0asm":
            raise ValueError(f"{path} is not a wasm module")
        pos = 8
        while pos < len(data):
            sid = data[pos]
            size, body = uleb(data, pos + 1)
            end = body + size
            label = SECTION_NAMES.get(sid, f"id{sid}")
            if sid == 0:
                custom_name, _ = name(data, body)
                self.custom[custom_name] = self.custom.get(custom_name, 0) + (end - pos)
            self.sections[label] = self.sections.get(label, 0) + (end - pos)
            if sid == 2:
                self._imports(data, body)
            elif sid == 7:
                self._exports(data, body)
            pos = end

    def _imports(self, data: bytes, pos: int) -> None:
        count, pos = uleb(data, pos)
        for _ in range(count):
            module, pos = name(data, pos)
            field, pos = name(data, pos)
            kind = data[pos]
            pos += 1
            if kind == 0:
                _, pos = uleb(data, pos)
            elif kind == 1:
                pos = limits(data, pos + 1)
            elif kind == 2:
                pos = limits(data, pos)
            elif kind == 3:
                pos += 2
            elif kind == 4:
                _, pos = uleb(data, pos + 1)
            else:
                raise ValueError(f"unknown import kind {kind} in {self.path}")
            self.imports.append((module, field, kind))

    def _exports(self, data: bytes, pos: int) -> None:
        count, pos = uleb(data, pos)
        for _ in range(count):
            field, pos = name(data, pos)
            kind = data[pos]
            _, pos = uleb(data, pos + 1)
            self.exports.append((field, kind))

    @property
    def import_name_bytes(self) -> int:
        return sum(len(m.encode()) + len(f.encode()) for m, f, _ in self.imports)

    @property
    def export_name_bytes(self) -> int:
        return sum(len(f.encode()) for f, _ in self.exports)

    def export_names(self) -> set[str]:
        return {f for f, _ in self.exports}


def mb(value: int) -> str:
    return f"{value / 1e6:.2f}"


def glue_imports(text: str) -> set[str]:
    """Keys of the `wasmImports` object, which the dynamic linker searches."""
    match = re.search(r"\bwasmImports\s*=\s*\{", text)
    if not match:
        return set()
    # Entries such as `__stack_pointer: new WebAssembly.Global({...})` hold
    # braces: keep only the keys at the object's own depth.
    keys: set[str] = set()
    depth = 0
    start = match.end()
    for pos in range(start, len(text)):
        char = text[pos]
        if char in "({[":
            depth += 1
        elif char in ")}]":
            if depth == 0:
                break
            depth -= 1
        elif depth == 0 and (pos == start or text[pos - 1] in ",{\n \t"):
            key = re.match(r"\s*([A-Za-z_$][\w$]*)\s*:", text[pos:pos + 200])
            if key:
                keys.add(key.group(1))
    return keys


def wasm_table(rows: list[Wasm], root: Path) -> list[str]:
    lines = [
        "| file | size MB | gzip MB | code MB | data MB | imports | import names MB | exports | export names MB | custom MB |",
        "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
    ]
    total = {"size": 0, "gzip": 0, "code": 0, "data": 0, "in": 0, "inb": 0, "ex": 0, "exb": 0, "custom": 0}
    for w in rows:
        custom = w.sections.get("custom", 0)
        lines.append(
            f"| {w.path.relative_to(root).as_posix()} | {mb(w.size)} | {mb(w.gzip)} | {mb(w.sections.get('code', 0))} "
            f"| {mb(w.sections.get('data', 0))} | {len(w.imports)} | {mb(w.import_name_bytes)} "
            f"| {len(w.exports)} | {mb(w.export_name_bytes)} | {mb(custom)} |"
        )
        total["size"] += w.size
        total["gzip"] += w.gzip
        total["code"] += w.sections.get("code", 0)
        total["data"] += w.sections.get("data", 0)
        total["in"] += len(w.imports)
        total["inb"] += w.import_name_bytes
        total["ex"] += len(w.exports)
        total["exb"] += w.export_name_bytes
        total["custom"] += custom
    lines.append(
        f"| **all .wasm** | **{mb(total['size'])}** | **{mb(total['gzip'])}** | {mb(total['code'])} | {mb(total['data'])} "
        f"| {total['in']} | {mb(total['inb'])} | {total['ex']} | {mb(total['exb'])} | {mb(total['custom'])} |"
    )
    return lines


def glue_table(root: Path) -> tuple[list[str], int]:
    lines = [
        "| glue file | size MB | gzip MB | mangled names | mangled name MB |",
        "|---|---:|---:|---:|---:|",
    ]
    total = 0
    for file in GLUE_FILES:
        path = root / file
        if not path.is_file():
            continue
        data = path.read_bytes()
        names = MANGLED.findall(data.decode("utf-8", "replace"))
        total += len(data)
        lines.append(
            f"| {file} | {mb(len(data))} | {mb(len(gzip.compress(data, 6)))} | {len(names)} "
            f"| {mb(sum(len(n) for n in names))} |"
        )
    return lines, total


def resolve_check(
    root: Path, main: Wasm, plugins: dict[str, Wasm], manifest: dict,
) -> tuple[list[str], dict[str, list[str]], dict[str, list[str]]]:
    provided_js: set[str] = set()
    for file in GLUE_FILES[:2]:
        path = root / file
        if path.is_file():
            provided_js |= glue_imports(path.read_text("utf-8", "replace"))

    deps: dict[str, list[str]] = {}
    for kind, entries in manifest.items():
        for pid, entry in entries.items():
            deps[f"{kind}:{pid}"] = list(entry.get("depends", []))
    manifest_keys = set(deps)
    # Mapping and document plugins read the schema classes of their schema. A
    # manifest that does not list that schema plugin relies on the application
    # to load it first: count it as a dependency.
    inferred = []
    for key in deps:
        kind, pid = key.split(":", 1)
        schema = f"schema:{pid.rsplit('.', 1)[-1]}"
        if kind in ("mapping", "document") and schema in manifest_keys and schema not in deps[key]:
            deps[key].append(schema)
            inferred.append(key)

    def closure(key: str, seen: set[str]) -> set[str]:
        for dep in deps.get(key, []):
            if dep not in seen:
                seen.add(dep)
                closure(dep, seen)
        return seen

    main_exports = main.export_names()
    missing: dict[str, list[str]] = {}
    kernel_gaps: dict[str, list[str]] = {}
    lines = [
        f"Plugin imports that nothing provides (main module exports, dependency plugin exports, "
        f"or one of the {len(provided_js)} JS imports of the glue)"
        + (f". The manifest lists no schema plugin for {len(inferred)} mapping and document plugins: "
           "they are checked with the schema plugin of their schema." if inferred else "."),
        "",
        "| plugin | imports | core gaps | kernel gaps |",
        "|---|---:|---:|---:|",
    ]
    # The main module starts with no plugin loaded: only the glue and its own
    # exports provide its imports.
    main_unresolved = sorted({
        field for module, field, _ in main.imports
        if field not in LINKER_PROVIDED and field not in provided_js and field not in main_exports
        and module in ("env", "GOT.mem", "GOT.func")
    })
    missing["main"] = main_unresolved
    lines.append(f"| main module | {len(main.imports)} | {len(main_unresolved)} | 0 |")
    for key, wasm in plugins.items():
        provided = set(main_exports) | provided_js
        dependencies = closure(key, set())
        on_kernel = any(dep.startswith("kernel:") for dep in dependencies)
        for dep in dependencies:
            if dep in plugins:
                provided |= plugins[dep].export_names()
        own = wasm.export_names()
        unresolved = sorted({
            field for module, field, _ in wasm.imports
            if field not in LINKER_PROVIDED and field not in provided and field not in own
            and module in ("env", "GOT.mem", "GOT.func")
        })
        kernel = [name for name in unresolved if on_kernel and is_occt(name)]
        missing[key] = [name for name in unresolved if name not in kernel]
        kernel_gaps[key] = kernel
        lines.append(f"| {key} | {len(wasm.imports)} | {len(missing[key])} | {len(kernel)} |")
    return lines, missing, kernel_gaps


def demangle(names: list[str]) -> list[str]:
    """Readable C++ names, when c++filt is on the PATH."""
    import shutil
    import subprocess
    tool = shutil.which("c++filt")
    if not tool or not names:
        return names
    result = subprocess.run([tool], input="\n".join(names), capture_output=True, text=True)
    out = result.stdout.splitlines()
    return out if result.returncode == 0 and len(out) == len(names) else names


def names_section(missing: dict[str, list[str]], heading: str) -> list[str]:
    lines = [f"#### {heading}", ""]
    for key, names in missing.items():
        if not names:
            continue
        readable = demangle(names)
        lines.append(f"<details><summary><code>{key}</code>: {len(names)}</summary>")
        lines.append("")
        lines.append("| import | demangled |")
        lines.append("|---|---|")
        for raw, nice in list(zip(names, readable))[:300]:
            nice_text = nice.replace("|", "\\|") if nice != raw else ""
            lines.append(f"| `{raw}` | {nice_text} |")
        if len(names) > 300:
            lines.append(f"| ... {len(names) - 300} more | |")
        lines.append("")
        lines.append("</details>")
        lines.append("")
    if len(lines) == 2:
        lines.append("None.")
        lines.append("")
    return lines


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("wasm_dir", type=Path)
    parser.add_argument("--title", default="WASM sizes")
    parser.add_argument("--missing-out", type=Path, help="write the unresolved imports as JSON")
    parser.add_argument("--strict", action="store_true", help="fail when the main module misses a name (a core gap)")
    args = parser.parse_args()
    root: Path = args.wasm_dir
    if not root.is_dir():
        print(f"{root} does not exist", file=sys.stderr)
        return 1

    failed = False
    manifest_path = root / "ifcopenshell_plugins.json"
    manifest = json.loads(manifest_path.read_text()) if manifest_path.is_file() else {}

    wasm_files = sorted(root.rglob("*.wasm"), key=lambda p: (p.parent != root, p.as_posix()))
    rows = [Wasm(p) for p in wasm_files]
    lines = [f"### {args.title}", "", f"`{root}`", ""]
    lines += wasm_table(rows, root)
    lines.append("")
    glue_lines, glue_total = glue_table(root)
    lines += glue_lines
    lines.append("")
    wasm_total = sum(w.size for w in rows)
    lines.append(f"Total of the .wasm files and the glue files: **{mb(wasm_total + glue_total)} MB**")
    lines.append("")

    main_wasm = next((w for w in rows if w.path.name == "ifcopenshell_wasm.wasm"), None)
    if main_wasm:
        names = [f for f, _ in main_wasm.exports]
        settings = [n for n in names if "settings_container" in n]
        lines.append(
            f"Main module exports: {len(names)}; of these {len(settings)} are `settings_container` "
            f"({mb(sum(len(n) for n in settings))} MB of names), "
            f"{sum(1 for n in names if n.startswith('_Z'))} are mangled C++ names."
        )
        lines.append("")
        by_file = {w.path.relative_to(root).as_posix(): w for w in rows}
        plugins: dict[str, Wasm] = {}
        for kind, entries in manifest.items():
            for pid, entry in entries.items():
                wasm = by_file.get(entry["wasm"])
                if wasm:
                    plugins[f"{kind}:{pid}"] = wasm
        if plugins:
            check_lines, missing, kernel_gaps = resolve_check(root, main_wasm, plugins, manifest)
            lines += check_lines
            lines.append("")
            if args.missing_out:
                args.missing_out.write_text(json.dumps({"core": missing, "kernel": kernel_gaps}, indent=1))
            lines += names_section(missing, "Core gaps: names the main module should export")
            lines += names_section(kernel_gaps, "Kernel gaps: OpenCASCADE names the kernel should export")
            for gaps, label in ((missing, "core gaps"), (kernel_gaps, "kernel gaps")):
                for key, names_missing in gaps.items():
                    if names_missing:
                        print(f"::group::{key}: {len(names_missing)} {label}")
                        print("\n".join(names_missing))
                        print("::endgroup::")
            core_total = sum(len(v) for v in missing.values())
            if args.strict and core_total:
                failed = True
                print(f"::error::{core_total} plugin imports that the main module should export are missing")

    text = "\n".join(lines) + "\n"
    print(text)
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as handle:
            handle.write(text)
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
