# IfcViewer Documentation

Sphinx-based documentation for the IfcViewer (desktop + web) and the
shared `IfcViewerCore`.

## Prerequisites

- Python 3.9+
- `pip` (and ideally a virtualenv)

## Install

```shell
# From this directory (src/ifcviewer/docs):
python -m venv .venv
# Windows:
.\.venv\Scripts\activate
# macOS / Linux:
source .venv/bin/activate

pip install -r requirements.txt
```

The requirements file pulls in:

| Package           | Why                                                   |
|-------------------|-------------------------------------------------------|
| `sphinx`          | The documentation generator.                          |
| `furo`            | Clean dark/light theme used by `conf.py`.             |
| `sphinx-design`   | Language-switchable tab panels (`.. tab-set::`).      |
| `sphinx-copybutton` | Copy-to-clipboard button on code blocks.            |
| `sphinx-autobuild`| Optional. Needed only for `make livehtml` (live reload). |

If `furo`, `sphinx-design`, or `sphinx-copybutton` are missing,
`conf.py` falls back gracefully — the build still succeeds but tabs
render as plain code blocks and the theme reverts to Alabaster.

## Build the HTML

```shell
# POSIX (make available):
make html

# Windows PowerShell (no make):
sphinx-build -b html . _build/html
```

Output lands in `_build/html/`. Open `_build/html/index.html` in a
browser.

## Live reload (optional)

```shell
make livehtml
# or:
sphinx-autobuild . _build/html
```

Opens a local server (default <http://127.0.0.1:8000>) that rebuilds
and reloads on every save.

## Clean

```shell
make clean
# or:
rm -rf _build
```

## Source layout

```
docs/
├── README.md                  # this file
├── conf.py                    # Sphinx configuration
├── Makefile                   # `make html`, `make clean`, `make livehtml`
├── requirements.txt           # pip dependencies
├── index.rst                  # top-level TOC
├── overview.rst               # Ch.1
├── architecture.rst           # Ch.2
├── getting-started.rst        # Ch.3
├── api-web.rst                # Ch.4
├── api-cpp.rst                # Ch.5
├── federation.rst             # Ch.6
├── caching.rst                # Ch.7
├── sidecar-format.rst         # Ch.8
├── build.rst                  # Ch.9
├── testing.rst                # Ch.10
├── tutorials/                 # Ch.11 — step-by-step guides
│   ├── index.rst
│   ├── 01-first-model.rst
│   ├── 02-selection-events.rst
│   ├── 03-color-and-visibility.rst
│   ├── 04-federation-two-models.rst
│   ├── 05-opfs-caching.rst
│   └── 06-embed-dashboard.rst
└── _static/
    └── custom.css             # tiny tweaks for the tab labels
```

## Writing docs

- Chapters are reStructuredText (`.rst`).
- Multi-language code examples use `sphinx-design` tabs:

  ```rst
  .. tab-set::

     .. tab-item:: JavaScript (Web)
        :sync: js

        .. code-block:: javascript

           const viewer = await IfcViewer.create({ canvas });

     .. tab-item:: C++ (Desktop)
        :sync: cpp

        .. code-block:: cpp

           Federation fed;
  ```

  The `:sync:` key keeps every tab-set on a page in step — click
  "JavaScript" once and every example switches.

- Cross-references between chapters use `:doc:` (e.g.
  ``:doc:`federation` ``) or `:ref:` for section labels.
- When adding a new chapter, link it from `index.rst`'s `toctree`.

## Troubleshooting

- **"Theme furo not found"** — install it (`pip install furo`) or
  accept the Alabaster fallback.
- **`sphinx-build` not on PATH** — activate the venv, or run via
  `python -m sphinx -b html . _build/html`.
- **Tabs render as plain blocks** — `sphinx-design` is not installed;
  `pip install sphinx-design`.
