# This file was generated with the assistance of an AI coding tool.
#
# Post-link fix for a WASM_THREADS build (emscripten 5.0.7). With EXPORT_ALL,
# pthreads and ALLOW_MEMORY_GROWTH, the growable-heap pass also rewrites the
# library exports at the top of the module factory:
#
#     Module["HEAP8"] = (growMemViews(), HEAP8);
#
# A pthread worker runs the factory before it receives the shared memory, so
# growMemViews() reads an undefined wasmMemory and the worker dies. Those
# exports are redundant: updateMemoryViews() assigns Module.HEAPxx itself.
#
#   cmake -DFILE=<ifcopenshell_wasm.mjs> -P wasm_threads_fixup.cmake

file(READ "${FILE}" content)
# -Oz writes the JS without the spaces.
string(REGEX REPLACE "Module\\[\"(HEAP[A-Z0-9]+)\"\\] ?= ?\\(growMemViews\\(\\), ?HEAP[A-Z0-9]+\\)" "Module[\"\\1\"]=\\1" fixed "${content}")
if(fixed STREQUAL content)
    message(FATAL_ERROR "${FILE}: no growMemViews() export to fix. The workers of a WASM_THREADS build would not start.")
endif()
file(WRITE "${FILE}" "${fixed}")
