// This file was generated with the assistance of an AI coding tool.
//
// tool.Element.has, get and scalars on a real IFC4 file: the one safe read
// of an attribute that a class may not have.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

const ifcopenshell = await import( 'ifcopenshell' );
const { initIfcOpenShell } = await import( '../src/runtime.js' );
const { Element } = await import( '../src/tools/pure.js' );
const runtime = await initIfcOpenShell();
if ( ! runtime.loadedPlugins().includes( 'schema:ifc4' ) ) await runtime.loadPlugin( 'schema', 'ifc4' );

const file = new ifcopenshell.File( 'IFC4' );
const wall = file.create( 'IfcWall', { GlobalId: '0WALL00000000000000000', Name: 'W1', Tag: 'A' } );
const profile = file.create( 'IfcRectangleProfileDef', { ProfileType: 'AREA', XDim: 2, YDim: 3 } );

describe( 'Element: reading an attribute', () => {

	it( 'IfcOpenShell throws for a name the class does not have', () => {

		assert.throws( () => wall.Depth );
		assert.throws( () => wall.get( 'Depth' ) );

	} );

	it( 'has() knows direct and inverse attributes', () => {

		assert.equal( Element.has( wall, 'Name' ), true );
		assert.equal( Element.has( wall, 'ContainedInStructure' ), true );
		assert.equal( Element.has( wall, 'Depth' ), false );

	} );

	it( 'get() gives the value, or undefined for a class without the attribute', () => {

		assert.equal( Element.get( wall, 'Tag' ), 'A' );
		assert.equal( Element.get( wall, 'Description' ), null );
		assert.deepEqual( [ ...Element.get( wall, 'ContainedInStructure' ) ], [] );
		assert.equal( Element.get( profile, 'XDim' ), 2 );
		assert.equal( Element.get( profile, 'Radius' ), undefined );
		assert.equal( Element.get( wall, 'Depth' ), undefined );

	} );

	it( 'scalars() gives the text, number and boolean attributes only', () => {

		assert.deepEqual( Element.scalars( wall ), { GlobalId: '0WALL00000000000000000', Name: 'W1', Tag: 'A' } );
		assert.deepEqual( Element.scalars( profile ), { ProfileType: 'AREA', XDim: 2, YDim: 3 } );

	} );

} );
