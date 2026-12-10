#!/usr/bin/env python
# This file was generated with the assistance of an AI coding tool.
# SPDX-License-Identifier: LGPL-3.0-or-later
"""A small native WASM build for local iteration, on Linux, macOS or Windows.

build-all.py builds every kernel and dependency for a release. This builds
IfcParse, the schemas asked for and the Manifold kernel, with Boost and Eigen
as headers, and keeps everything between runs:

    <cache>/emsdk                       the pinned emsdk (nix/sources.lock.json)
    <cache>/src/<dep>-<version>         dependency sources
    <cache>/install/<dep>-<key>         dependency installs, one per flag set
    <cache>/build/ifcopenshell-<variant> the IfcOpenShell build tree (incremental)
    <cache>/venv                        Python with the `clang` bindings

A dependency is built once per version and flag set (its key); IfcOpenShell is
configured once per variant and rebuilt incrementally after that.

    python nix/build-wasm-local.py --threads
    python nix/build-wasm-local.py --threads --schemas "2x3;4" --reconfigure

The C API is regenerated with libclang, which is found next to the `clang++`
on PATH (or the one --llvm-bin points at); it must be LLVM 21, to match the
`clang==21.1.7` bindings.

Environment:
    IFCOPENSHELL_WASM_CACHE   the cache directory (default: build/wasm-local)
"""

from __future__ import annotations

import argparse
import hashlib
import os
import shutil
import subprocess
import sys
import tarfile
import urllib.request
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
sys.path.append(str(REPO))
from nix import core  # noqa: E402

BOOST_VERSION = "1.86.0"
EIGEN_VERSION = "3.4.0"
MANIFOLD_VERSION = "3.2.1"
WINDOWS = os.name == "nt"


def log(message: str) -> None:
    print(f"[wasm-local] {message}", flush=True)


def run(command: list[str], env: dict[str, str], cwd: Path | None = None) -> None:
    log(" ".join(command))
    # emcmake and emcc are .bat files on Windows, which need a shell.
    subprocess.run(command, env=env, cwd=cwd, check=True, shell=WINDOWS)


def download(url: str, target: Path) -> Path:
    if target.exists():
        return target
    target.parent.mkdir(parents=True, exist_ok=True)
    log(f"downloading {url}")
    partial = target.with_suffix(target.suffix + ".part")
    urllib.request.urlretrieve(url, partial)
    partial.rename(target)
    return target


def extract(archive: Path, into: Path, folder: str) -> Path:
    """Extracts `archive` once; `folder` is the directory it holds."""
    result = into / folder
    if result.exists():
        return result
    log(f"extracting {archive.name}")
    with tarfile.open(archive) as tar:
        tar.extractall(into, filter="data")
    return result


def boost_headers(cache: Path) -> Path:
    name = f"boost-{BOOST_VERSION}"
    archive = download(
        f"https://github.com/boostorg/boost/releases/download/boost-{BOOST_VERSION}/{name}-b2-nodocs.tar.gz",
        cache / "downloads" / f"{name}-b2-nodocs.tar.gz",
    )
    return extract(archive, cache / "src", name)


def eigen_headers(cache: Path) -> Path:
    name = f"eigen-{EIGEN_VERSION}"
    archive = download(
        f"https://gitlab.com/libeigen/eigen/-/archive/{EIGEN_VERSION}/{name}.tar.gz",
        cache / "downloads" / f"{name}.tar.gz",
    )
    return extract(archive, cache / "src", name)


def flags_key(flags: str) -> str:
    return hashlib.sha1(flags.encode()).hexdigest()[:8]


def manifold(cache: Path, env: dict[str, str], flags: str) -> Path:
    install = cache / "install" / f"manifold-{MANIFOLD_VERSION}-{flags_key(flags)}"
    stamp = install / ".built"
    if stamp.exists():
        log(f"manifold: cached at {install}")
        return install

    source = cache / "src" / f"manifold-{MANIFOLD_VERSION}"
    if not source.exists():
        run(["git", "clone", "--depth", "1", "--branch", f"v{MANIFOLD_VERSION}",
             "https://github.com/elalish/manifold.git", str(source)], env)
        run(["git", "apply", str(REPO / "nix" / "patches" / "manifold" / "install-metadata-for-emscripten.patch")], env, cwd=source)

    build = cache / "build" / install.name
    shutil.rmtree(build, ignore_errors=True)
    run(["emcmake", "cmake", "-G", "Ninja", "-S", str(source), "-B", str(build),
         "-DCMAKE_BUILD_TYPE=Release", f"-DCMAKE_INSTALL_PREFIX={install}",
         f"-DCMAKE_C_FLAGS={flags}", f"-DCMAKE_CXX_FLAGS={flags}",
         "-DBUILD_SHARED_LIBS=OFF", "-DMANIFOLD_PAR=OFF", "-DMANIFOLD_CROSS_SECTION=OFF",
         "-DMANIFOLD_PYBIND=OFF", "-DMANIFOLD_JSBIND=OFF", "-DMANIFOLD_CBIND=OFF",
         "-DMANIFOLD_TEST=OFF", "-DMANIFOLD_EXPORT=OFF", "-DMANIFOLD_DOWNLOADS=OFF"], env)
    run(["cmake", "--build", str(build), "--target", "install"], env)
    stamp.write_text(flags)
    return install


def bindgen_python(cache: Path) -> Path:
    """A venv in the cache with the `clang` bindings the C API generator needs.

    The build tree records this interpreter, so it has to outlive the run (a
    `uv run --with` interpreter does not)."""
    venv = cache / "venv"
    python = venv / ("Scripts/python.exe" if WINDOWS else "bin/python")
    if python.exists():
        return python
    log("creating the C API generator venv")
    subprocess.run([sys.executable, "-m", "venv", str(venv)], check=True)
    pip = [str(python), "-m", "pip", "install", "clang==21.1.7"]
    # A machine whose TLS is intercepted needs the system store (pip >= 24.2).
    if WINDOWS:
        pip.append("--use-feature=truststore")
    subprocess.run(pip, check=True)
    return python


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--threads", action="store_true", help="build with pthreads (WASM_THREADS)")
    parser.add_argument("--schemas", default="4", help="SCHEMA_VERSIONS, e.g. '2x3;4' (default: 4)")
    parser.add_argument("--no-geometry", action="store_true", help="IfcParse only, no kernel")
    parser.add_argument("--reconfigure", action="store_true", help="configure IfcOpenShell again")
    parser.add_argument("--optimization", default="-O1", help="IFCOPENSHELL_WASM_LINK_OPTIMIZATION (default: -O1)")
    parser.add_argument("--llvm-bin", type=Path, help="a directory with clang++ and libclang for the C API generator")
    args = parser.parse_args()

    cache = Path(os.environ.get("IFCOPENSHELL_WASM_CACHE", REPO / "build" / "wasm-local")).resolve()
    cache.mkdir(parents=True, exist_ok=True)
    log(f"cache: {cache}")

    emsdk = cache / "emsdk"
    core.bootstrap_emsdk(core.load_lockfile(), emsdk)
    env = core.emsdk_env(emsdk)
    if args.llvm_bin:
        env["PATH"] = os.pathsep.join([str(args.llvm_bin), env["PATH"]])

    flags = "-fwasm-exceptions -sSUPPORT_LONGJMP=wasm" + (" -pthread" if args.threads else "")
    # The emscripten toolchain reads these; IfcOpenShell adds -pthread itself.
    env["CFLAGS"] = env["CXXFLAGS"] = flags

    boost = boost_headers(cache)
    prefix = [boost]
    geometry_args = []
    if not args.no_geometry:
        eigen = eigen_headers(cache)
        prefix += [eigen, manifold(cache, env, flags)]
        # EIGEN_DIR for find_package, Eigen3_INCLUDE_DIR for the C API generator.
        geometry_args += [f"-DEIGEN_DIR={eigen}", f"-DEigen3_INCLUDE_DIR={eigen}"]

    python = bindgen_python(cache)

    variant = ("threads" if args.threads else "single") + ("-parse" if args.no_geometry else "")
    build = cache / "build" / f"ifcopenshell-{variant}-triid"
    if args.reconfigure or not (build / "CMakeCache.txt").exists():
        run(["emcmake", "cmake", "-G", "Ninja", "-S", str(REPO / "cmake"), "-B", str(build),
             "-DCMAKE_BUILD_TYPE=Release",
             "-DWASM_BUILD=ON", f"-DWASM_THREADS={'ON' if args.threads else 'OFF'}",
             f"-DIFCOPENSHELL_WASM_LINK_OPTIMIZATION={args.optimization}",
             "-DBUILD_IFCAPI=ON", "-DBUILD_IFCPYTHON=OFF", f"-DPYTHON_EXECUTABLE={python}", *geometry_args,
             f"-DBUILD_IFCGEOM={'OFF' if args.no_geometry else 'ON'}",
             "-DBUILD_CONVERT=OFF", "-DBUILD_GEOMSERVER=OFF", "-DBUILD_BONSAIVIEWER=OFF", "-DBUILD_EXAMPLES=OFF",
             "-DWITH_OPENCASCADE=OFF", "-DWITH_CGAL=OFF", f"-DWITH_MANIFOLD={'OFF' if args.no_geometry else 'ON'}",
             "-DCOLLADA_SUPPORT=OFF", "-DGLTF_SUPPORT=OFF", "-DUSE_MMAP=OFF", "-DBoost_NO_BOOST_CMAKE=ON",
             f"-DSCHEMA_VERSIONS={args.schemas}",
             f"-DCMAKE_FIND_ROOT_PATH={';'.join(str(path) for path in prefix)}", "-DCMAKE_PREFIX_PATH=//",
             f"-DBOOST_ROOT={boost}"], env)
    run(["cmake", "--build", str(build), "--target", "ifcopenshell_wasm", "ifcopenshell_wasm_node"], env)

    log(f"built: {build / 'ifcwrap' / 'wasm'}")
    log("stage it with: IFCOPENSHELL_WASM_DIR=<that> npm run stage (src/ts/ifcopenshell-wasm)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
