// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later
//
// Helpers that only a WASM_THREADS build compiles. The JS glue looks for
// their exports and falls back to the single-threaded paths without them.
//
//   ifcopenshell_wasm_dlopen_async   loads a plugin with emscripten_dlopen, so
//                                    every worker thread instantiates it too
//                                    (Module.loadDynamicLibrary does not).
//   ifcopenshell_wasm_open_*         parses an IFC file on a worker thread. The
//                                    file lives in the shared heap, so once the
//                                    job is done the main thread uses it
//                                    synchronously, like any other file.
//                                    It reads the path the glue wrote to the
//                                    virtual file system, as openBytes does:
//                                    the one read is proxied to the main
//                                    thread, and the parse is the same code.

#include "ifcopenshell_api_internal.hpp"

#include <atomic>
#include <cstdint>
#include <dlfcn.h>
#include <emscripten/emscripten.h>
#include <exception>
#include <string>
#include <thread>

// PLUGINS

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

// OPEN

namespace {

enum open_state : int { OPEN_RUNNING = 0, OPEN_DONE = 1, OPEN_FAILED = 2 };

struct open_job {
    std::atomic<int> state{OPEN_RUNNING};
    std::string path;
    bool readonly;
    ifcopenshell_file_t* result = nullptr;
    std::string error;
};

void run_open(open_job* job) {
    try {
        auto file = ifcparse::bindings::open(job->path, job->readonly);
        job->result = new ifcopenshell_file_t{file.release(), true};
        job->state.store(OPEN_DONE);
    } catch (const std::exception& error) {
        job->error = error.what();
        job->state.store(OPEN_FAILED);
    } catch (...) {
        job->error = "Failed to open IFC file";
        job->state.store(OPEN_FAILED);
    }
}

} // namespace

// Opens `path` as ifcopenshell_parse_open does. Returns the job; poll its state.
extern "C" EMSCRIPTEN_KEEPALIVE open_job* ifcopenshell_wasm_open_start(const char* path, bool readonly) {
    auto* job = new open_job{};
    job->path = path;
    job->readonly = readonly;
    std::thread(run_open, job).detach();
    return job;
}

// 0 while parsing, 1 when the file is ready, 2 when it failed.
extern "C" EMSCRIPTEN_KEEPALIVE int ifcopenshell_wasm_open_state(open_job* job) {
    return job->state.load();
}

// The file handle once the state is 1; the caller owns it.
extern "C" EMSCRIPTEN_KEEPALIVE ifcopenshell_file_t* ifcopenshell_wasm_open_take(open_job* job) {
    auto* result = job->result;
    job->result = nullptr;
    return result;
}

extern "C" EMSCRIPTEN_KEEPALIVE const char* ifcopenshell_wasm_open_error(open_job* job) {
    return job->error.c_str();
}

// Frees a finished job. A running one cannot be freed: its thread still uses it.
extern "C" EMSCRIPTEN_KEEPALIVE void ifcopenshell_wasm_open_free(open_job* job) {
    if (job->state.load() == OPEN_RUNNING) return;
    if (job->result) ifcopenshell_file_destroy(job->result);
    delete job;
}
