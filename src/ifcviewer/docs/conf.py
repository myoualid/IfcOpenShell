"""Sphinx configuration for the IfcViewer documentation.

Covers both the desktop (Qt + wgpu-native) and web (Emscripten + WebGPU)
builds of the viewer, plus the shared IfcViewerCore underneath.
"""

project = "IfcViewer"
author = "IfcOpenShell contributors"
copyright = "IfcOpenShell contributors"
release = "0.9.0"

extensions = [
    "sphinx.ext.autosectionlabel",
    "sphinx_design",       # language tab panels (sd-tab-set)
    "sphinx_copybutton",   # copy-to-clipboard on code blocks
]

autosectionlabel_prefix_document = True

templates_path = ["_templates"]
exclude_patterns = ["_build", "Thumbs.db", ".DS_Store"]

language = "en"

html_theme = "furo"
html_static_path = ["_static"]
html_title = "IfcViewer"
html_css_files = ["custom.css"]

# ----------------------------------------------------------------------------
# Soft fallbacks so `sphinx-build` runs even without the optional dependencies.
# ----------------------------------------------------------------------------

def _drop_missing(ext):
    try:
        __import__(ext)
    except ImportError:
        if ext in extensions:
            extensions.remove(ext)

for _ext in ("sphinx_design", "sphinx_copybutton"):
    _drop_missing(_ext)

try:
    import furo  # noqa: F401
except ImportError:
    html_theme = "alabaster"
