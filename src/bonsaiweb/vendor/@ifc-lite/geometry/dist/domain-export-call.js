/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/. */
import { createLogger } from '../../data/dist/index.js';
const log = createLogger('Geometry');
/** Shared initialization/error boundary for canonical domain exports. */
export function runDomainExport(api, operation, content, run, onError) {
    if (!api)
        throw new Error('IFC-Lite not initialized. Call init() first.');
    try {
        return run(api);
    }
    catch (error) {
        log.error(`Failed to ${operation}`, error, { operation, data: { contentLength: content.length } });
        onError(error);
        throw error;
    }
}
//# sourceMappingURL=domain-export-call.js.map