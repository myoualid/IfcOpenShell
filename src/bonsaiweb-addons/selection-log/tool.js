// This file was generated with the assistance of an AI coding tool.
//
// bonsai.tool.SelectionLog: what other plugins read of the selection log.

export class SelectionLog {

	// The sizes of the last selections, the newest first.
	static recent() {

		return this.bonsai.plugins.context( 'selection-log' ).recent ?? [];

	}

}
