import type { IfcLiteBridge } from './ifc-lite-bridge.js';
import type { IPlatformBridge } from './platform-bridge.js';
/** Pack the existing native STEP merge request once; its byte contract is unchanged. */
export declare function exportMerged(bridge: IfcLiteBridge | null, buffers: Uint8Array[], schema: string): Uint8Array | null;
/** Native platforms explicitly refuse until they expose the canonical backend. */
export declare function planMapConversionNormalization(bridge: IfcLiteBridge | null, platform: IPlatformBridge | null, content: Uint8Array): string;
//# sourceMappingURL=map-normalization-capability.d.ts.map