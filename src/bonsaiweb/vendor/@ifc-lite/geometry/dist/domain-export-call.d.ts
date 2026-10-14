import type { IfcAPI } from '@ifc-lite/wasm';
/** Shared initialization/error boundary for canonical domain exports. */
export declare function runDomainExport<T>(api: IfcAPI | null, operation: string, content: Uint8Array, run: (api: IfcAPI) => T, onError: (error: unknown) => void): T;
//# sourceMappingURL=domain-export-call.d.ts.map