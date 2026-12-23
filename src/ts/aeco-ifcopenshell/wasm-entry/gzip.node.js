// This file was generated with the assistance of an AI coding tool.
// SPDX-License-Identifier: LGPL-3.0-or-later

// Reads the gzipped wasm files in Node.

import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { unpack } from './gzip.js';

/** Reads a wasm file, from a path or a file: URL, and unpacks it. */
export async function readWasm( file ) {

	return unpack( await readFile( String( file ).startsWith( 'file:' ) ? fileURLToPath( file ) : file ) );

}
