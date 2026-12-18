# This file was generated with the assistance of an AI coding tool.
"""Read the bundle outputs and logs of one package and write its rows of the summary.

Usage: report.py <app dir> <label> <out.json>
"""
import gzip
import json
import re
import sys
from pathlib import Path

NODE_PATTERNS = {
    "node: imports": r"""["'`]node:[a-z_/]+["'`]""",
    "module": r"""import\(\s*["'`]module["'`]\s*\)|from\s*["'`]module["'`]|require\(\s*["'`]module["'`]\s*\)""",
    "worker_threads": r"worker_threads",
    "process.versions.node": r"process\.versions\.node|process\.versions\?\.node",
    "createRequire": r"createRequire",
    "__vite-browser-external": r"__vite-browser-external",
}
WARNING_LINE = re.compile(r"(externalized for browser compatibility|node:|worker_threads|\"module\"|'module'|built into node|Could not resolve|warning|error)", re.I)


def sizes(paths):
    data = b"".join(p.read_bytes() for p in paths)
    return len(data), len(gzip.compress(data, 9))


def scan(files):
    text = "".join(p.read_text("utf-8", "replace") for p in files)
    return {name: len(re.findall(pattern, text)) for name, pattern in NODE_PATTERNS.items()}


def log_lines(path: Path):
    if not path.is_file():
        return []
    lines = [re.sub(r"\x1b\[[0-9;]*m", "", l).strip() for l in path.read_text("utf-8", "replace").splitlines()]
    return [l for l in lines if l and WARNING_LINE.search(l)][:25]


def main():
    app, label, out = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
    rows = []
    for bundler in ("vite", "esbuild"):
        dist = app / f"dist-{bundler}"
        status = (app / f"{bundler}.status").read_text().strip() if (app / f"{bundler}.status").is_file() else "missing"
        js = sorted(dist.rglob("*.js")) if dist.is_dir() else []
        row = {"package": label, "bundler": bundler, "build": "ok" if status == "0" else f"failed ({status})",
               "log": log_lines(app / f"{bundler}.log")}
        if js:
            glue = [p for p in js if p.name.startswith("glue")]
            if bundler == "esbuild" and (app / "meta.json").is_file():
                meta = json.loads((app / "meta.json").read_text())
                glue_bytes = 0
                for output in meta["outputs"].values():
                    for name, info in output.get("inputs", {}).items():
                        if re.search(r"ifcopenshell_wasm(\.node)?\.mjs$", name):
                            glue_bytes += info["bytesInOutput"]
                row["glue_raw"] = glue_bytes
                row["glue_gzip"] = None
            elif glue:
                row["glue_raw"], row["glue_gzip"] = sizes(glue)
            row["js_raw"], row["js_gzip"] = sizes(js)
            row["node_code"] = scan(js)
        browser = app / f"{bundler}.browser.json"
        row["browser"] = json.loads(browser.read_text().strip().splitlines()[-1]) if browser.is_file() and browser.read_text().strip() else None
        rows.append(row)
    out.write_text(json.dumps(rows, indent=1))


if __name__ == "__main__":
    main()
