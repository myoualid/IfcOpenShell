// This file was generated with the assistance of an AI coding tool.
//
// Bonsai Web Zero: a viewer. It opens an .ifcview, an .ifcfed, or the
// geometry of an .ifc. The page requests no file of ifcopenshell for an
// .ifcview; for an .ifc, the worker makes the geometry and no live file
// opens. Its ribbon is the small ribbon of a viewer.

import { bootApp, viewerRibbon } from '../../shared/src/boot.js';

await bootApp( document.body, { title: 'Bonsai Web Zero', ribbon: viewerRibbon() } );
