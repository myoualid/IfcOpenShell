/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
/** The large per-mesh buffers, moved rather than copied across the boundary. */
export function meshTransferables(meshes) {
    const buffers = new Set();
    for (const mesh of meshes) {
        for (const view of [mesh.positions, mesh.normals, mesh.indices, mesh.uvs]) {
            if (view && view.buffer instanceof ArrayBuffer)
                buffers.add(view.buffer);
        }
    }
    return [...buffers];
}
/** The wire's buffers, moved back to the caller. */
export function styleWireTransferables(wire) {
    return [wire.styleIds, wire.styleColors, wire.materialElementIds, wire.materialColorCounts, wire.materialColors]
        .flatMap((view) => (view.buffer instanceof ArrayBuffer ? [view.buffer] : []));
}
/**
 * Run `handle` for each message strictly in order. A handler that rejects is
 * reported to `onError` and the queue moves on: chaining the next message
 * onto a rejected promise would skip every later message for the life of the
 * worker, so its callers would wait forever.
 */
export function serialQueue(handle, onError) {
    let tail = Promise.resolve();
    return (message) => {
        tail = tail.then(() => handle(message)).catch(onError);
    };
}
//# sourceMappingURL=remesh-protocol.js.map