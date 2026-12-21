// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Only a WASM_THREADS build compiles this. The JS glue looks for the export
// and uses Module.loadDynamicLibrary without it.
//
//   ifcopenshell_wasm_dlopen_async   loads a plugin with emscripten_dlopen, so
//                                    that every worker thread loads it too.
//                                    A library that Module.loadDynamicLibrary
//                                    loads exists only on the main thread, and
//                                    a call into it from a thread traps.

#include <cstdint>
#include <dlfcn.h>
#include <emscripten/emscripten.h>

// Settles the promise the glue keeps under `token`.
EM_JS(void, ifcopenshell_wasm_dlopen_settle, (int token, int ok, const char* message), {
    const pending = Module.__ifcopenshellDlopen && Module.__ifcopenshellDlopen.get(token);
    if (!pending) return;
    Module.__ifcopenshellDlopen.delete(token);
    if (ok) pending.resolve();
    else pending.reject(new Error(message ? UTF8ToString(message) : 'dlopen failed'));
});

namespace {

void dlopen_succeeded(void* user_data, void*) {
    ifcopenshell_wasm_dlopen_settle(static_cast<int>(reinterpret_cast<intptr_t>(user_data)), 1, nullptr);
}

void dlopen_failed(void* user_data) {
    ifcopenshell_wasm_dlopen_settle(static_cast<int>(reinterpret_cast<intptr_t>(user_data)), 0, dlerror());
}

} // namespace

extern "C" EMSCRIPTEN_KEEPALIVE void ifcopenshell_wasm_dlopen_async(const char* path, int token) {
    emscripten_dlopen(path, RTLD_NOW | RTLD_GLOBAL, reinterpret_cast<void*>(static_cast<intptr_t>(token)), dlopen_succeeded, dlopen_failed);
}
