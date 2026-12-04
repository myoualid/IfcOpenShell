// This file was generated with the assistance of an AI coding tool.

// A tool and its binding to one session. A tool is a class of static
// methods. The session makes a subclass of each tool for itself (bindTool),
// so `static bonsai` is that session and two sessions on one page share
// nothing. A method that takes all it works on does not read it.
//
// A tool keeps the state that a panel shows in bonsai.state, never in a
// field. It can keep a resource of the outside (the viewer adapter, a
// worker) in a static field of its bound class: that is what destroy()
// releases.

export class Tool {

	static bonsai = null;

}

// A tool of one session: `static bonsai` is that session.
export function bindTool( bonsai, ToolClass ) {

	return class extends ToolClass {

		static bonsai = bonsai;

	};

}

// bonsai.tool: each tool of the list, bound to the session.
export function bindTools( bonsai, tools ) {

	return Object.fromEntries( Object.entries( tools ).map( ( [ name, ToolClass ] ) => [ name, bindTool( bonsai, ToolClass ) ] ) );

}

// Adds the tool of a plugin to bonsai.tool. A name is given once.
export function addTool( bonsai, name, ToolClass ) {

	if ( ! /^[A-Z][A-Za-z0-9]*$/.test( name ) ) throw new Error( `tool "${ name }" is not a PascalCase name` );
	if ( Object.hasOwn( bonsai.tool, name ) ) throw new Error( `tool "${ name }" is registered twice` );
	bonsai.tool[ name ] = bindTool( bonsai, ToolClass );

}
