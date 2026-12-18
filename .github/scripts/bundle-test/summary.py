# This file was generated with the assistance of an AI coding tool.
"""Write the job summary from the JSON rows of each package: summary.py <rows.json>..."""
import json
import sys


def kb(n):
    return "" if n is None else f"{n / 1024:.1f}"


rows = [row for path in sys.argv[1:] for row in json.load(open(path))]
lines = [
    "## Browser bundle of the wasm glue: two glue files vs one",
    "",
    "Staged packages of runs 50203368014 (two glue files, commit ae1eb254b0) and 50203412969 "
    "(one glue file, commit cffe5f1010); no wasm rebuild. The page imports `@ifcopenshell/wasm`, "
    "loads the ifc4 schema plugin and opens a small IFC4 file in headless Chromium.",
    "",
    "| package | bundler | build | glue KB raw | glue KB gzip | all JS KB raw | all JS KB gzip | Node code left in the output | Chromium |",
    "|---|---|---|---:|---:|---:|---:|---|---|",
]
for r in rows:
    node = ", ".join(f"{k} ×{v}" for k, v in (r.get("node_code") or {}).items() if v) or ("none" if r.get("node_code") is not None else "")
    b = r.get("browser")
    if b and b.get("result"):
        res = b["result"]
        chrome = f"ok: {res['entities']} entities, plugins {', '.join(res['plugins']) if isinstance(res['plugins'], list) else res['plugins']}"
    elif b:
        chrome = f"error: {b.get('error', '')[:200]}"
    else:
        chrome = "not run"
    lines.append(
        f"| {r['package']} | {r['bundler']} | {r['build']} | {kb(r.get('glue_raw'))} | {kb(r.get('glue_gzip'))} "
        f"| {kb(r.get('js_raw'))} | {kb(r.get('js_gzip'))} | {node} | {chrome.replace('|', '/')} |"
    )
lines += ["", "esbuild gives the glue bytes from its metafile (bytes in output); its gzip is in the all-JS column.", ""]
for r in rows:
    lines.append(f"<details><summary>{r['package']}, {r['bundler']}: build log lines about Node, warnings and errors ({len(r['log'])})</summary>")
    lines.append("")
    lines.append("```")
    lines += r["log"] or ["(none)"]
    lines.append("```")
    b = r.get("browser")
    if b and b.get("console"):
        lines.append("Browser console warnings and errors:")
        lines.append("```")
        lines += b["console"]
        lines.append("```")
    lines += ["", "</details>", ""]
print("\n".join(lines))
