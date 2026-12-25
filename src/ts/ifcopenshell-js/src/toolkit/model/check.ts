// This file was generated with the assistance of an AI coding tool.

import type { EntityInstance } from '../../core.js';
import { asString } from '../shared/values.js';

/** Stops an element that would get a type of another kind. @internal */
export function checkClass( type: EntityInstance, classes: string[] ): void {

	if ( ! classes.includes( type.isA() ) ) throw new Error( `${ asString( type.get( 'Name' ) ) } is a ${ type.isA() }, not a ${ classes.join( ' or ' ) }` );

}
