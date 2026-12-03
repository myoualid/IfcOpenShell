// This file was generated with the assistance of an AI coding tool.

// The base of a session tool, and its binding to one session. The session makes a subclass of each tool for
// itself (bindTool), so `static bonsai` is that session and two sessions on
// one page share nothing.
//
// A session tool keeps the state that a panel shows in bonsai.state, never in
// a field. It can keep a resource of the outside (the viewer adapter, a
// worker) in a static field of its bound class: that is what destroy()
// releases.

export class SessionTool {

	static bonsai = null;

}

// A tool of one session: `static bonsai` is that session.
export function bindTool( bonsai, ToolClass ) {

	return class extends ToolClass {

		static bonsai = bonsai;

	};

}

// Adds the tool of a plugin to bonsai.tool. A name is given once.
export function addTool( bonsai, name, ToolClass ) {

	if ( ! /^[A-Z][A-Za-z0-9]*$/.test( name ) ) throw new Error( `tool "${ name }" is not a PascalCase name` );
	if ( Object.hasOwn( bonsai.tool, name ) ) throw new Error( `tool "${ name }" is registered twice` );
	bonsai.tool[ name ] = bindTool( bonsai, ToolClass );

}
