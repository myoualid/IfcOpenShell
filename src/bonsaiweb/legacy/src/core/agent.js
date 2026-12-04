// This file was generated with the assistance of an AI coding tool.

// The operations as tools for an agent: a name, a description and a JSON
// Schema each. bonsai.ops.agentTools() and bonsai.ops.callTool() use these.

import { BonsaiError } from './errors.js';

const isRequired = ( param ) => ! param.optional && param.default === undefined;

// JSON Schema for one parameter.
function schemaOf( param ) {

	const schema = {};
	switch ( param.type ) {

		case 'number': schema.type = 'number'; break;
		case 'boolean': schema.type = 'boolean'; break;
		case 'enum': schema.type = 'string'; schema.enum = [ ...( param.options ?? [] ) ]; break;
		case 'ids': schema.type = 'array'; schema.items = { type: [ 'number', 'string' ] }; break;
		case 'array': schema.type = 'array'; if ( param.items ) schema.items = param.items; break;
		case 'object':
			schema.type = 'object';
			if ( param.properties ) schema.properties = param.properties;
			break;
		default: schema.type = 'string';

	}

	if ( param.description ) schema.description = param.description;
	if ( param.default !== undefined ) schema.default = param.default;
	return schema;

}

// MCP-style tools from the catalog (bonsai.ops.describe()): `domain_verb`,
// a description and a JSON Schema. An agent tool name cannot have a dot.
// Operations that need a File or a Blob are left out.
export function agentTools( catalog ) {

	return catalog
		.filter( ( entry ) => ! entry.params.some( ( param ) => param.type === 'file' ) )
		.map( ( entry ) => ( {
			name: entry.id.replace( '.', '_' ),
			operation: entry.id,
			description: entry.description || entry.label,
			inputSchema: {
				type: 'object',
				properties: Object.fromEntries( entry.params.map( ( param ) => [ param.name, schemaOf( param ) ] ) ),
				required: entry.params.filter( isRequired ).map( ( param ) => param.name ),
			},
		} ) );

}

// Runs a tool for an agent, which reads JSON and cannot catch: resolves
// with { ok: true, result } or { ok: false, error: { code, message } }. An
// unknown tool name is an error of the agent, not a crash.
export async function callTool( ops, name, args = {} ) {

	try {

		return { ok: true, result: await ops.run( String( name ).replace( '_', '.' ), args ) };

	} catch ( error ) {

		return { ok: false, error: BonsaiError.from( error, String( name ) ).toJSON() };

	}

}
