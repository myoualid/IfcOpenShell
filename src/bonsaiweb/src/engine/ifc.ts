// This file was generated with the assistance of an AI coding tool.
//
// The IFC layer, loaded on first use: a page that opens no IFC file never
// downloads ifcopenshell.

import type * as ifc from '../ifc/index.js';

export type IfcLayer = typeof ifc;

export const loadIfcLayer = (): Promise<IfcLayer> => import( '../ifc/index.js' );
