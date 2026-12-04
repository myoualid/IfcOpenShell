# This file was generated with the assistance of an AI coding tool.
"""Write emcc response-file lines with wasm-ld export flags for one side module.

Emscripten appends --no-export-dynamic when SIDE_MODULE=2, which cancels a
user --export-dynamic flag. Symbols that only another plugin references are
then stripped. Explicit --export-if-defined flags are not cancelled.

--undefined-objects-dir adds --undefined so archive members those plugins
reference are pulled in, then --export-if-defined so they are visible at
runtime. Exporting an entire static archive exceeds the JS engine's
100000-export limit.

Each line is a whole emcc argument (-Wl,<flag>), and the file goes to emcc
as @file. emcc expands response files itself: emscripten 5 drops -Wl,@file,
and -Xlinker @file keeps only the first expanded line.
"""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path


def find_nm() -> str:
    emsdk = os.environ.get("EMSDK")
    if emsdk:
        bindir = Path(emsdk) / "upstream" / "bin"
        for name in ("llvm-nm.exe", "llvm-nm"):
            candidate = bindir / name
            if candidate.is_file():
                return str(candidate)
    found = shutil.which("llvm-nm")
    if not found:
        raise SystemExit("llvm-nm was not found. Native wasm builds need the emsdk copy on PATH.")
    return found


def run_nm(nm: str, flags: list[str], objects: list[Path], output: Path) -> list[str]:
    """Symbol lines of all `objects`, in their order, from one llvm-nm run.

    One run per list instead of one per object: starting llvm-nm costs more
    than reading an object, and a kernel has dozens of them. The paths go in a
    response file so a long list stays under the command-line length limit.
    llvm-nm prints a "<path>:" line before each object's symbols when it reads
    more than one; those lines carry no symbol.
    """
    rsp = output.with_name(output.name + ".nm-objects.rsp")
    rsp.parent.mkdir(parents=True, exist_ok=True)
    rsp.write_text("".join(f'"{obj.as_posix()}"\n' for obj in objects), encoding="utf-8")
    try:
        result = subprocess.run(
            [nm, *flags, f"@{rsp}"],
            check=True,
            capture_output=True,
            text=True,
        )
    finally:
        rsp.unlink(missing_ok=True)
    return [line for line in result.stdout.splitlines() if line.strip() and not line.endswith(":")]


def defined_globals(nm: str, objects: list[Path], output: Path) -> list[str]:
    symbols: list[str] = []
    for line in run_nm(nm, ["--extern-only", "--defined-only"], objects, output):
        parts = line.split()
        if len(parts) >= 3 and parts[1].isupper():
            symbols.append(parts[-1])
        elif len(parts) == 2 and parts[0].isupper():
            symbols.append(parts[-1])
    return symbols


def undefined_globals(nm: str, objects: list[Path], output: Path) -> list[str]:
    symbols: list[str] = []
    for line in run_nm(nm, ["--undefined-only"], objects, output):
        parts = line.split()
        if len(parts) >= 2 and parts[-2] == "U":
            symbols.append(parts[-1])
    return symbols


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--objects-dir", type=Path)
    parser.add_argument("--undefined-objects-dir", action="append", default=[], type=Path)
    parser.add_argument("--append", action="store_true")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()

    if not args.objects_dir and not args.undefined_objects_dir:
        raise SystemExit("Pass --objects-dir and/or --undefined-objects-dir")

    nm = find_nm()
    lines: list[str] = []
    seen: set[str] = set()

    if args.objects_dir:
        objects = sorted(args.objects_dir.rglob("*.o"))
        if not objects:
            raise SystemExit(f"No object files to export in {args.objects_dir}")
        for symbol in defined_globals(nm, objects, args.output):
            if symbol in seen:
                continue
            seen.add(symbol)
            lines.append(f"-Wl,--export-if-defined={symbol}\n")

    # Symbols referenced by other side modules. --undefined pulls the defining
    # archive member into this module; --export-if-defined publishes it when
    # this module actually defines it. Symbols satisfied by the main module
    # stay imports.
    consumer_objects: list[Path] = []
    for directory in args.undefined_objects_dir:
        objects = sorted(directory.rglob("*.o")) if directory.is_dir() else []
        if not objects:
            raise SystemExit(f"No object files to import from {directory}")
        consumer_objects += objects
    if consumer_objects:
        for symbol in undefined_globals(nm, consumer_objects, args.output):
            if symbol in seen:
                continue
            seen.add(symbol)
            lines.append(f"-Wl,--undefined={symbol}\n")
            lines.append(f"-Wl,--export-if-defined={symbol}\n")

    args.output.parent.mkdir(parents=True, exist_ok=True)
    if args.append and args.output.is_file():
        args.output.write_text(args.output.read_text(encoding="utf-8") + "".join(lines), encoding="utf-8")
    else:
        args.output.write_text("".join(lines), encoding="utf-8")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        sys.exit(error.returncode)
