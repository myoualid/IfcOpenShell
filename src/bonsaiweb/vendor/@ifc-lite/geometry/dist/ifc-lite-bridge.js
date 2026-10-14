/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
/**
 * IFC-Lite bridge - initializes and manages IFC-Lite WASM for geometry processing
 * Replaces web-ifc-bridge.ts with native IFC-Lite implementation (1.9x faster)
 */
import { createLogger } from '../../data/dist/index.js';
import { runDomainExport } from './domain-export-call.js';
import * as energyExport from './energy-export-bridge.js';
import { getStartedSharedWasmModule } from './wasm-shared-module.js';
import { isWasmRuntimeTrap, notifyWasmRuntimeUnrecoverable, wasmRuntimeUnrecoverableError, } from './wasm-runtime-trap.js';
import { initWasmWithRetry } from './wasm-init-retry.js';
import init, { IfcAPI, } from '../../wasm/pkg/ifc-lite.js';
const log = createLogger('Geometry');
export class IfcLiteBridge {
    ifcApi = null;
    initialized = false;
    /**
     * When true, the WASM mesh emitters drop `IfcBuildingElementPart`
     * meshes whose parent wall is sliceable (Revit-style multilayer
     * walls). Layer colour info is preserved on the parent solid. The
     * flag is forwarded to the underlying IfcAPI on `init` and on every
     * `setMergeLayers` call; consumers can still read it back via the
     * getter for telemetry / UI badges.
     */
    mergeLayers = false;
    /**
     * Per-entity geometry-hash tolerance in metres, or `null` when
     * fingerprinting is off (the default â€” zero overhead). When set, the
     * WASM mesh pass emits an RTC-invariant `geometryHashValues` array used
     * by the model-diff / compare feature (issue #924). Cached here and
     * forwarded to the IfcAPI on `init` + every `setComputeGeometryHashes`
     * call, mirroring the `mergeLayers` replay pattern.
     */
    geometryHashTolerance = null;
    /**
     * Tessellation detail level (issue #976), or `null` for the engine
     * default (`'medium'`, byte-for-byte identical to the pre-quality
     * pipeline). Cached here and forwarded to the IfcAPI on `init` + every
     * `setTessellationQuality` call, mirroring the `mergeLayers` replay
     * pattern.
     */
    tessellationQuality = null;
    /**
     * Tier-independent small-cut skip (#1286). When true, the WASM mesh pass drops
     * tiny `IfcBooleanResult` detail cuts (steel copes/notches) WITHOUT lowering
     * the tessellation tier, so curves keep full density. Cached here and forwarded
     * to the IfcAPI on `init` + every `setSkipSmallCuts` call, mirroring the
     * `mergeLayers` replay pattern. Default false â‡’ every cut runs.
     */
    skipSmallCuts = false;
    isWasmRuntimeError(error) {
        return isWasmRuntimeTrap(error);
    }
    /** After a runtime trap, drop this bridge's potentially wedged IfcAPI and
     * its per-load caches behind mutexes (#1898). The caller still gets the
     * original error; a later init() builds a fresh handle. Do not latch a
     * realm-wide failure: that previously bricked unrelated consumers even
     * while their already-initialized bridges continued working. */
    recordWasmRuntimeTrap() {
        this.disposeBestEffort();
    }
    /**
     * Free the WASM handle if one exists, best-effort, then drop the JS-side
     * reference either way. `free()` runs Rust code â€” if the runtime just
     * trapped (or is what's trapping), `free()` itself can throw or trap
     * again, so any failure here is logged (never rethrown) and we fall back
     * to just nulling the reference via `reset()`. This never throws: callers
     * rely on that so a secondary `free()` failure can never replace/mask
     * whatever error the caller is already unwinding with.
     */
    disposeBestEffort() {
        try {
            this.dispose();
        }
        catch (error) {
            // `free()` runs Rust code. If the allocator is what trapped, freeing can
            // trap again â€” drop the reference anyway. A secondary failure here must
            // never replace the original error on its way to the caller, so it's
            // reported the same way every other catch site in this file reports a
            // recovered failure: `log.error`. The logger call itself is guarded â€”
            // a throwing logger would defeat the entire point of this method,
            // which callers rely on to never throw.
            try {
                log.error('Secondary failure while disposing WASM handle', error, {
                    operation: 'disposeBestEffort',
                });
            }
            catch {
                // A logger that throws must not escape this best-effort path either.
            }
            this.reset();
        }
    }
    /**
     * Initialize IFC-Lite WASM
     * The WASM binary is automatically resolved from the same location as the JS module
     */
    async init() {
        if (this.initialized)
            return;
        try {
            // Initialize WASM module. In the browser/worker, wasm-bindgen resolves the
            // .wasm URL from import.meta.url and fetch()es it. Node's fetch() cannot load
            // file:// URLs, so when running under Node we read the bytes ourselves and
            // pass them to init(). Strictly Node-gated â€” the browser path is untouched.
            // (Node-only modules are imported via variable + `@vite-ignore` so the browser
            // bundler never tries to resolve them, matching the xmldom gating in @ifc-lite/ids.)
            // Browser-first package: no @types/node, so reach `process` via globalThis
            // and keep the Node-only modules untyped (`any`) behind the runtime guard.
            const proc = globalThis.process;
            const isNode = !!proc?.versions?.node && typeof window === 'undefined';
            let wasmInitArg;
            if (isNode) {
                const moduleSpecifier = 'node:module';
                const fsSpecifier = 'node:fs/promises';
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const nodeModule = await import(/* @vite-ignore */ moduleSpecifier);
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const nodeFs = await import(/* @vite-ignore */ fsSpecifier);
                const requireFromHere = nodeModule.createRequire(import.meta.url);
                const wasmPath = requireFromHere.resolve('@ifc-lite/wasm/ifc-lite_bg.wasm');
                wasmInitArg = (await nodeFs.readFile(wasmPath));
            }
            // Reuse the shared compiled module when some other consumer (an idle
            // prewarm, or the N-worker pool on an earlier load) already fetched this
            // binary â€” passing the `WebAssembly.Module` skips the network entirely and
            // skips a redundant compile of the same ~3.9 MB. `getStartedSharedWasmModule`
            // never *starts* a compile, so when nothing else did, this path is exactly
            // what it was before: wasm-bindgen fetches from import.meta.url itself.
            // Node is excluded â€” it hands over bytes it read off disk.
            const sharedModule = wasmInitArg ? null : await (getStartedSharedWasmModule() ?? null);
            // Browser: init() with no arg fetches from import.meta.url. Node: pass the
            // bytes via the modern object form ({ module_or_path }) to avoid the
            // deprecated positional-bytes signature.
            //
            // Wrapped in `initWasmWithRetry` (issue #1903) so one blip on the ~1.3 MB
            // (brotli) engine download no longer kills the whole load. This was the
            // only self-fetching `init()` in the app WITHOUT the retry both workers
            // already use, and it is the one a first-time visitor hits first â€” a
            // returning visitor has the binary in the immutable `/assets/*` cache.
            // `isTransientWasmLoadError` gates the retry, so a corrupt/invalid module
            // still fails fast; the shared-module and Node paths pass a prebuilt
            // `Module`/bytes and cannot be transient, so they never retry.
            const initArg = wasmInitArg ?? sharedModule ?? undefined;
            await initWasmWithRetry(() => init(initArg ? { module_or_path: initArg } : undefined), { label: 'ifc-lite-bridge' });
            // The WASM bundle has no in-WASM thread pool; rayon `par_iter()`
            // (e.g. FacetedBrep preprocessing) runs sequentially on the main
            // thread. Cross-worker parallelism is provided at a higher level by
            // the N-worker pool in `geometry-parallel.ts`.
            log.debug('Geometry processing: single-threaded WASM (N-worker pool handles parallelism)');
            this.ifcApi = new IfcAPI();
            // Re-apply the cached merge-layers flag so callers can call
            // `setMergeLayers(true)` BEFORE `init()` and still get the
            // expected behaviour on the freshly-constructed IfcAPI.
            this.applyMergeLayers();
            // Same replay contract for the geometry-hash toggle.
            this.applyComputeGeometryHashes();
            // â€¦and for the tessellation-quality level (issue #976).
            this.applyTessellationQuality();
            // â€¦and for the tier-independent small-cut skip (issue #1286).
            this.applySkipSmallCuts();
            this.initialized = true;
            log.info('WASM geometry engine initialized');
        }
        catch (error) {
            log.error('Failed to initialize WASM geometry engine', error, {
                operation: 'init',
            });
            // `init()` can throw after `this.ifcApi = new IfcAPI()` (line ~189) â€”
            // any of the four `apply*` replay calls below it can throw or trap.
            // A handle built here and then abandoned on this catch path must be
            // freed, not just have its reference dropped, or it leaks for the
            // life of the document (it's a `null` handle no `dispose()` can ever
            // reach again). Best-effort: freeing itself can re-trap (see
            // `disposeBestEffort`), and either way this never throws, so it can't
            // mask the real error below â€” including on the fatal
            // `isWasmRuntimeError` branch, where the written recovery contract in
            // `wasm-runtime-trap.ts` is the same "drop (and free) the handle,
            // propagate the trap unchanged" rule every other call site already
            // follows via `recordWasmRuntimeTrap`.
            this.disposeBestEffort();
            if (this.isWasmRuntimeError(error)) {
                // The one genuinely unrecoverable case: the engine trapped while
                // standing itself up. Any `IfcAPI` handle that did exist was just
                // best-effort freed above; either way this realm has no working
                // engine to fall back on. Report it as such â€” freshly constructed so
                // the stack is this throw site, carrying the trap as `cause` â€” and
                // tell the host, which offers the user a reload. The verdict is
                // advisory, not a latch: a later `init()` still tries, so no
                // unrelated consumer is disabled by it. (#1898)
                const fatal = wasmRuntimeUnrecoverableError(error, 'init');
                notifyWasmRuntimeUnrecoverable(fatal);
                throw fatal;
            }
            throw error;
        }
    }
    /**
     * Reset the JS wrapper state.
     * This does not reload wasm-bindgen's module singleton after a fatal WASM panic.
     */
    reset() {
        this.initialized = false;
        this.ifcApi = null;
    }
    /**
     * Free the underlying WASM `IfcAPI` handle deterministically (AGENTS.md
     * "Free every WASM handle deterministically"). `clearPrePassCache` only
     * drops the per-load caches held *inside* the handle; the handle itself
     * (and everything still cached on it â€” see the poisoned-mutex recovery
     * note in `IfcAPI`) is only released here, via wasm-bindgen's generated
     * `free()`, when the whole bridge is being torn down.
     *
     * Idempotent and safe to call more than once, before `init()`, or after
     * a fatal WASM runtime error already nulled the handle: a missing handle
     * is a no-op. The reference is nulled immediately after freeing (via
     * `reset()`), so a repeat call can never double-free the same
     * wasm-bindgen pointer.
     */
    dispose() {
        this.ifcApi?.free();
        this.reset();
    }
    /**
     * `using bridge = new IfcLiteBridge()` support (TS 5.2+ / ES2022 target):
     * frees the WASM handle deterministically at scope exit.
     */
    [Symbol.dispose]() {
        this.dispose();
    }
    /**
     * Parse IFC content and return symbolic representations (Plan, Annotation, FootPrint)
     * These are pre-authored 2D curves for architectural drawings
     */
    parseSymbolicRepresentations(content, frame) {
        if (!this.ifcApi) {
            throw new Error('IFC-Lite not initialized. Call init() first.');
        }
        try {
            const api = this.ifcApi;
            const collection = frame === undefined
                ? api.parseSymbolicRepresentations(content)
                : api.parseSymbolicRepresentationsInFrame(content, { ...frame });
            log.debug(`Parsed ${collection.totalCount} symbolic items (${collection.polylineCount} polylines, ${collection.circleCount} circles)`, { operation: 'parseSymbolicRepresentations' });
            return collection;
        }
        catch (error) {
            log.error('Failed to parse symbolic representations', error, {
                operation: 'parseSymbolicRepresentations',
                data: { contentLength: content.length },
            });
            if (this.isWasmRuntimeError(error)) {
                this.recordWasmRuntimeTrap();
            }
            throw error;
        }
    }
    /**
     * Parse IfcAlignment directrix curves into a flat Float32Array of 3D
     * line-list vertices `[x0,y0,z0, x1,y1,z1, â€¦]` in renderer Y-up world space
     * (RTC-subtracted, metres). Feed straight to `renderer.setLineOverlay('alignment', â€¦)`.
     * Empty when the file has no alignments.
     */
    parseAlignmentLines(content, frame) {
        if (!this.ifcApi) {
            throw new Error('IFC-Lite not initialized. Call init() first.');
        }
        try {
            const api = this.ifcApi;
            const vertices = frame === undefined
                ? api.parseAlignmentLines(content)
                : api.parseAlignmentLinesInFrame(content, { ...frame });
            log.debug(`Parsed ${vertices.length / 3} alignment line vertices`, { operation: 'parseAlignmentLines' });
            return vertices;
        }
        catch (error) {
            log.error('Failed to parse alignment lines', error, {
                operation: 'parseAlignmentLines',
                data: { contentLength: content.length },
            });
            if (this.isWasmRuntimeError(error)) {
                this.recordWasmRuntimeTrap();
            }
            throw error;
        }
    }
    /**
     * Parse `IfcGrid` / `IfcGridAxis` into a flat Float32Array of 3D line-list
     * vertices `[x0,y0,z0, x1,y1,z1, â€¦]` (one segment per axis) in renderer Y-up
     * world space (RTC-subtracted, metres) â€” the same frame the streamed meshes
     * render in, so grids overlay the model by construction (issue #945). Feed to
     * `setLineOverlay('grid', â€¦)`, NOT `'annotation'` (it expands bounds, #967).
     * Empty when the file has no grids.
     */
    parseGridLines(content, frame) {
        if (!this.ifcApi) {
            throw new Error('IFC-Lite not initialized. Call init() first.');
        }
        try {
            const api = this.ifcApi;
            const vertices = frame === undefined
                ? api.parseGridLines(content)
                : api.parseGridLinesInFrame(content, { ...frame });
            log.debug(`Parsed ${vertices.length / 3} grid line vertices`, { operation: 'parseGridLines' });
            return vertices;
        }
        catch (error) {
            log.error('Failed to parse grid lines', error, {
                operation: 'parseGridLines',
                data: { contentLength: content.length },
            });
            if (this.isWasmRuntimeError(error)) {
                this.recordWasmRuntimeTrap();
            }
            throw error;
        }
    }
    /**
     * Parse `IfcGrid` / `IfcGridAxis` into structured per-axis data
     * (`{ gridId, axisId, tag, start, end }`) in renderer Y-up world space
     * (RTC-subtracted, metres). Use this when you also need the axis tags to
     * render grid bubbles / labels. See issue #945.
     */
    parseGridAxes(content, frame) {
        if (!this.ifcApi) {
            throw new Error('IFC-Lite not initialized. Call init() first.');
        }
        try {
            const api = this.ifcApi;
            const collection = frame === undefined
                ? api.parseGridAxes(content)
                : api.parseGridAxesInFrame(content, { ...frame });
            log.debug(`Parsed ${collection.length} grid axes`, { operation: 'parseGridAxes' });
            return collection;
        }
        catch (error) {
            log.error('Failed to parse grid axes', error, {
                operation: 'parseGridAxes',
                data: { contentLength: content.length },
            });
            if (this.isWasmRuntimeError(error)) {
                this.recordWasmRuntimeTrap();
            }
            throw error;
        }
    }
    /**
     * Extract raw profile polygons from all IfcExtrudedAreaSolid building elements.
     *
     * Returns profile outlines + placement transforms for clean 2D projection
     * without the tessellation artifacts that EdgeExtractor produces.
     *
     * @param content    Raw IFC file text.
     * @param modelIndex Federation model index (use 0 for single-model files).
     */
    extractProfiles(content, modelIndex = 0) {
        if (!this.ifcApi) {
            throw new Error('IFC-Lite not initialized. Call init() first.');
        }
        try {
            const collection = this.ifcApi.extractProfiles(content, modelIndex);
            log.debug(`Extracted ${collection.length} profiles`, { operation: 'extractProfiles' });
            return collection;
        }
        catch (error) {
            log.error('Failed to extract profiles', error, {
                operation: 'extractProfiles',
                data: { contentLength: content.length },
            });
            if (this.isWasmRuntimeError(error)) {
                this.recordWasmRuntimeTrap();
            }
            throw error;
        }
    }
    /** Exact authored swept-disk definitions and measurements in IFC world metres. */
    extractSweptDiskDescriptions(content, ids) {
        return this.runExport('extractSweptDiskDescriptions', content, (api) => api.extractSweptDiskDescriptions(content, ids));
    }
    /** Exact authored extrusion sources and their world-space product occurrences. */
    extractExtrusionDefinitions(content, ids) {
        return this.runExport('extractExtrusionDefinitions', content, (api) => api.extrusionDefinitions(content, ids));
    }
    /**
     * Export the render geometry in `content` as a Wavefront OBJ string.
     * `isolated`: `undefined` â‡’ no filter; empty `Uint32Array` â‡’ active but matching nothing.
     */
    exportObj(content, includeNormals = true, hidden = new Uint32Array(), isolated = undefined) {
        return this.runExport('exportObj', content, (api) => api.exportObj(content, includeNormals, hidden, isolated));
    }
    /**
     * Run geometry extraction on the raw IFC `content` (`Uint8Array`) and return ONLY
     * its typed CSG / opening diagnostics (the `GeometryDiagnostics` contract), or
     * `undefined` when nothing diagnostic-worthy happened. The produced meshes are
     * dropped. Takes bytes (not a string) so there is no input-size cap.
     */
    diagnoseGeometry(content) {
        if (!this.ifcApi) {
            throw new Error('IFC-Lite not initialized. Call init() first.');
        }
        try {
            const diag = this.ifcApi.diagnoseGeometry(content);
            return diag ?? undefined;
        }
        catch (error) {
            log.error('Failed to diagnose geometry', error, { operation: 'diagnoseGeometry' });
            if (this.isWasmRuntimeError(error)) {
                this.recordWasmRuntimeTrap();
            }
            throw error;
        }
    }
    /**
     * Export the render geometry in `content` as a binary glTF (GLB). `emissive`
     * self-illuminates each material for renderers without ambient/IBL (#1427).
     * `isolated`: `undefined` â‡’ no filter; empty `Uint32Array` â‡’ active but
     * matching nothing, i.e. hide every mesh â€” don't collapse the two (#4328).
     */
    exportGlb(content, includeMetadata = false, hidden = new Uint32Array(), isolated = undefined, hiddenTypesCsv = '', lit = true, emissive = false) {
        return this.runExport('exportGlb', content, (api) => api.exportGlb(content, includeMetadata, hidden, isolated, hiddenTypesCsv, lit, emissive));
    }
    /**
     * Export tabular CSV. `mode` âˆˆ {`'entities'`, `'properties'`, `'quantities'`};
     * empty `delimiter` â‡’ `,`; `includeProperties` adds flattened `Pset_Prop` columns.
     */
    exportCsv(content, mode = 'entities', delimiter = ',', includeProperties = false) {
        return this.runExport('exportCsv', content, (api) => api.exportCsv(content, mode, delimiter, includeProperties));
    }
    /** Export structured JSON (array of entity objects with typed property values). */
    exportJson(content, pretty = false, includeProperties = true, includeQuantities = true) {
        return this.runExport('exportJson', content, (api) => api.exportJson(content, pretty, includeProperties, includeQuantities));
    }
    /** Plan coordinate compatibility patches; all domain math remains in Rust. */
    planMapConversionNormalization(content) {
        return this.runExport('planMapConversionNormalization', content, api => api.planMapConversionNormalization(content));
    }
    /**
     * Re-serialize the model in `content` to a STEP/IFC string (P1: base
     * re-serialization + reference-closed subset). Empty `schema` preserves the source;
     * `included` distinguishes no filter (`undefined`) from an active empty filter (#4659).
     */
    exportStep(content, schema = '', included = undefined, mutationsJson = '') {
        return this.runExport('exportStep', content, (api) => api.exportStep(content, schema, included, mutationsJson));
    }
    /** Merge several IFC models into one STEP/IFC string (flat bytes + per-model lengths). */
    exportMerged(concatenated, lengths, schema = '') {
        if (!this.ifcApi) {
            throw new Error('IFC-Lite not initialized. Call init() first.');
        }
        try {
            return this.ifcApi.exportMerged(concatenated, lengths, schema);
        }
        catch (error) {
            log.error('Failed to exportMerged', error, { operation: 'exportMerged' });
            if (this.isWasmRuntimeError(error)) {
                this.recordWasmRuntimeTrap();
            }
            throw error;
        }
    }
    /** Export IFC5/IFCX (USD-style node graph). */
    exportIfcx(content, onlyKnownProperties = true, pretty = false) {
        return this.runExport('exportIfcx', content, (api) => api.exportIfcx(content, onlyKnownProperties, pretty));
    }
    /** Export OpenUSD (`.usda` ASCII) â€” a real Z-up USD stage (geometry-backed). */
    exportUsd(content) {
        return this.runExport('exportUsd', content, (api) => api.exportUsd(content));
    }
    /**
     * Export JSON-LD (`@graph` of `ifc:` nodes). Empty `context` â‡’ buildingSMART IFC4 OWL.
     * `included` distinguishes no filter (`undefined`) from an active empty filter and
     * otherwise applies an express-id allowlist like the OBJ/glTF/STEP exporters (#4659).
     */
    exportJsonld(content, context = '', includeProperties = true, includeQuantities = false, pretty = false, included = undefined) {
        return this.runExport('exportJsonld', content, (api) => api.exportJsonld(content, context, includeProperties, includeQuantities, pretty, included));
    }
    /**
     * Assemble a GLB from already-produced meshes (flattened parallel arrays) â€” no
     * re-meshing. Used by the viewer, which already holds the meshes on the GPU.
     */
    exportGlbFromMeshes(positions, normals, indices, vertexCounts, indexCounts, colors, origins, expressIds, includeMetadata, lit = true, emissive = false) {
        if (!this.ifcApi) {
            throw new Error('IFC-Lite not initialized. Call init() first.');
        }
        try {
            return this.ifcApi.exportGlbFromMeshes(positions, normals, indices, vertexCounts, indexCounts, colors, origins, expressIds, includeMetadata, lit, emissive);
        }
        catch (error) {
            log.error('Failed to exportGlbFromMeshes', error, { operation: 'exportGlbFromMeshes' });
            if (this.isWasmRuntimeError(error)) {
                this.recordWasmRuntimeTrap();
            }
            throw error;
        }
    }
    /**
     * Demesher: simplify already-produced element meshes (flattened parallel
     * arrays, one record per MeshData entry) at per-element levels 1-5. Returns
     * the wasm `SimplifiedMeshes` result object (render meshes in the boundary
     * Y-up convention + IFC-local file-unit geometry per element).
     */
    simplifyMeshes(expressIds, levels, positions, normals, indices, vertexCounts, indexCounts, origins, localToWorld, localToWorldPresent, rtcX, rtcY, rtcZ, unitScale, yUp) {
        if (!this.ifcApi) {
            throw new Error('IFC-Lite not initialized. Call init() first.');
        }
        try {
            return this.ifcApi.simplifyMeshes(expressIds, levels, positions, normals, indices, vertexCounts, indexCounts, origins, localToWorld, localToWorldPresent, rtcX, rtcY, rtcZ, unitScale, yUp);
        }
        catch (error) {
            log.error('Failed to simplifyMeshes', error, { operation: 'simplifyMeshes' });
            if (this.isWasmRuntimeError(error)) {
                this.recordWasmRuntimeTrap();
            }
            throw error;
        }
    }
    /**
     * Build a Google-Earth-ready KMZ directly from already-produced meshes (flattened
     * parallel arrays). The model is embedded as COLLADA (`model.dae`) â€” the only
     * `<Model>` format Google Earth loads â€” with emission-lit, double-sided materials
     * (#1427). `xAxisAbscissa`/`xAxisOrdinate` are the `IfcMapConversion` grid-north
     * components (pass `undefined` for heading 0). `altitudeMode` selects the KML
     * vertical placement (`'clampToGround'` default rests on the terrain and ignores
     * `altitude`; `'absolute'` places the origin at `altitude` metres MSL).
     */
    exportKmzFromMeshes(positions, normals, indices, vertexCounts, indexCounts, colors, origins, latitude, longitude, altitude, xAxisAbscissa, xAxisOrdinate, name, altitudeMode) {
        if (!this.ifcApi) {
            throw new Error('IFC-Lite not initialized. Call init() first.');
        }
        try {
            return this.ifcApi.exportKmzFromMeshes(positions, normals, indices, vertexCounts, indexCounts, colors, origins, latitude, longitude, altitude, xAxisAbscissa, xAxisOrdinate, name, altitudeMode);
        }
        catch (error) {
            log.error('Failed to exportKmzFromMeshes', error, { operation: 'exportKmzFromMeshes' });
            if (this.isWasmRuntimeError(error)) {
                this.recordWasmRuntimeTrap();
            }
            throw error;
        }
    }
    /** HBJSON (Honeybee) export; see `energy-export-bridge.ts` for the contract. */
    exportHbjson(content, name) {
        return this.runExport('exportHbjson', content, (api) => energyExport.callExportHbjson(api, content, name));
    }
    /** Like {@link exportHbjson}; also returns `HbjsonStats` coverage counts (see `energy-export-bridge.ts`). */
    exportHbjsonWithStats(content, name) {
        return this.runExport('exportHbjsonWithStats', content, (api) => energyExport.callExportHbjsonWithStats(api, content, name));
    }
    /** DFJSON (Dragonfly) export; see `energy-export-bridge.ts` for the contract. */
    exportDfjson(content, name) {
        return this.runExport('exportDfjson', content, (api) => energyExport.callExportDfjson(api, content, name));
    }
    /**
     * Shared wrapper for the domain-format exporters: init guard + structured error
     * logging + fatal-wasm-error marking, mirroring the other bridge entry points.
     */
    runExport(op, content, run) {
        return runDomainExport(this.ifcApi, op, content, run, error => {
            if (this.isWasmRuntimeError(error))
                this.recordWasmRuntimeTrap();
        });
    }
    /**
     * Get IFC-Lite API instance
     */
    getApi() {
        if (!this.ifcApi) {
            throw new Error('IFC-Lite not initialized. Call init() first.');
        }
        return this.ifcApi;
    }
    /**
     * Check if initialized
     */
    isInitialized() {
        return this.initialized;
    }
    /**
     * Get version
     */
    getVersion() {
        return this.ifcApi?.version ?? 'unknown';
    }
    /**
     * Enable / disable Revit-style multilayer-wall merging (issue #540).
     * Safe to call before `init()` â€” the value is cached and re-applied
     * on the freshly-constructed IfcAPI.
     */
    setMergeLayers(enabled) {
        this.mergeLayers = enabled;
        if (!this.ifcApi)
            return; // init() will apply on the new IfcAPI
        this.applyMergeLayers();
    }
    /** Read back the merge-layers flag for UI surfaces. */
    getMergeLayers() {
        return this.mergeLayers;
    }
    /**
     * Forward the cached `mergeLayers` flag to the underlying IfcAPI.
     * Until the Rust agent regenerates the WASM `.d.ts` to add this
     * method, we route through a narrow typed wrapper so the codebase
     * doesn't need `as any` / `@ts-ignore`. If the method is missing
     * (older WASM build), we log and continue â€” the safe default.
     */
    applyMergeLayers() {
        if (!this.ifcApi)
            return;
        const api = this.ifcApi;
        if (typeof api.setMergeLayers !== 'function') {
            log.warn('setMergeLayers not present on WASM API â€” flag tracked but suppression is a no-op until WASM is rebuilt', {
                operation: 'setMergeLayers',
                data: { requested: this.mergeLayers },
            });
            return;
        }
        api.setMergeLayers(this.mergeLayers);
        log.debug(`mergeLayers=${this.mergeLayers}`, { operation: 'setMergeLayers' });
    }
    /**
     * Enable / disable per-entity geometry fingerprinting (issue #924).
     * Pass a positive tolerance in metres to enable; `null` disables.
     * Safe to call before `init()` â€” the value is cached and re-applied on
     * the freshly-constructed IfcAPI.
     */
    setComputeGeometryHashes(tolerance) {
        this.geometryHashTolerance = tolerance != null && tolerance > 0 ? tolerance : null;
        if (!this.ifcApi)
            return; // init() will apply on the new IfcAPI
        this.applyComputeGeometryHashes();
    }
    /** Read back the active geometry-hash tolerance (null = disabled). */
    getComputeGeometryHashes() {
        return this.geometryHashTolerance;
    }
    /**
     * Forward the cached geometry-hash tolerance to the underlying IfcAPI.
     * Guards against an older WASM build that predates the binding (the
     * artifact is rebuilt in CI) so the flag degrades to a no-op rather
     * than throwing â€” same defensive shape as `applyMergeLayers`.
     */
    applyComputeGeometryHashes() {
        if (!this.ifcApi)
            return;
        const api = this.ifcApi;
        if (typeof api.setComputeGeometryHashes !== 'function') {
            if (this.geometryHashTolerance != null) {
                log.warn('setComputeGeometryHashes not present on WASM API â€” geometry diff hashes unavailable until WASM is rebuilt', {
                    operation: 'setComputeGeometryHashes',
                    data: { requested: this.geometryHashTolerance },
                });
            }
            return;
        }
        api.setComputeGeometryHashes(this.geometryHashTolerance);
        log.debug(`computeGeometryHashes=${this.geometryHashTolerance ?? 'off'}`, {
            operation: 'setComputeGeometryHashes',
        });
    }
    /**
     * Select the tessellation detail level for curved geometry (issue #976).
     * `null` restores the engine default (`'medium'` â€” output identical to the
     * pre-quality pipeline). Safe to call before `init()` â€” the value is cached
     * and re-applied on the freshly-constructed IfcAPI. Applies to meshes
     * produced AFTER the call; already-emitted geometry is not regenerated.
     */
    setTessellationQuality(level) {
        this.tessellationQuality = level;
        if (!this.ifcApi)
            return; // init() will apply on the new IfcAPI
        this.applyTessellationQuality();
    }
    /** Read back the active tessellation quality (null = engine default). */
    getTessellationQuality() {
        return this.tessellationQuality;
    }
    /**
     * Forward the cached tessellation quality to the underlying IfcAPI.
     * Guards against an older WASM build that predates the binding so the
     * level degrades to a no-op (default density) rather than throwing â€”
     * same defensive shape as `applyMergeLayers`.
     */
    applyTessellationQuality() {
        if (!this.ifcApi)
            return;
        const api = this.ifcApi;
        if (typeof api.setTessellationQuality !== 'function') {
            if (this.tessellationQuality != null) {
                log.warn('setTessellationQuality not present on WASM API â€” level ignored until WASM is rebuilt', {
                    operation: 'setTessellationQuality',
                    data: { requested: this.tessellationQuality },
                });
            }
            return;
        }
        api.setTessellationQuality(this.tessellationQuality);
        log.debug(`tessellationQuality=${this.tessellationQuality ?? 'default'}`, {
            operation: 'setTessellationQuality',
        });
    }
    /**
     * Toggle the tier-independent small-cut skip (issue #1286). Safe to call
     * before `init()` â€” the value is cached and re-applied on the freshly
     * constructed IfcAPI. Applies to meshes produced AFTER the call.
     */
    setSkipSmallCuts(on) {
        this.skipSmallCuts = on;
        if (!this.ifcApi)
            return; // init() will apply on the new IfcAPI
        this.applySkipSmallCuts();
    }
    /** Read back the active small-cut skip flag. */
    getSkipSmallCuts() {
        return this.skipSmallCuts;
    }
    /**
     * Forward the cached small-cut skip flag to the underlying IfcAPI. Guards
     * against an older WASM build that predates the binding so the flag degrades
     * to a no-op (every cut runs) rather than throwing â€” same defensive shape as
     * `applyTessellationQuality`.
     */
    applySkipSmallCuts() {
        if (!this.ifcApi)
            return;
        const api = this.ifcApi;
        if (typeof api.setSkipSmallCuts !== 'function') {
            if (this.skipSmallCuts) {
                log.warn('setSkipSmallCuts not present on WASM API â€” flag ignored until WASM is rebuilt', {
                    operation: 'setSkipSmallCuts',
                    data: { requested: this.skipSmallCuts },
                });
            }
            return;
        }
        api.setSkipSmallCuts(this.skipSmallCuts);
        log.debug(`skipSmallCuts=${this.skipSmallCuts}`, { operation: 'setSkipSmallCuts' });
    }
}
//# sourceMappingURL=ifc-lite-bridge.js.map