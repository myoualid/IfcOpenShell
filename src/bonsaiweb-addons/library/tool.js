// This file was generated with the assistance of an AI coding tool.
//
// bonsai.tool.Library: the library editor of the session (Library.js). The
// tool makes it on the first call and keeps it; the library.* operations act
// on it.

import { Library } from './Library.js';

export class LibraryTool {

	// The Library of the session: its documents, its state and its commands.
	static library() {

		this.instance ??= new Library( this.bonsai );
		return this.instance;

	}

}
