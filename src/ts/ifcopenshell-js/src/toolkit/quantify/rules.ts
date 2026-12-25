// This file was generated with the assistance of an AI coding tool.
//
// IFC4QtoBaseQuantities.json and IFC4X3QtoBaseQuantities.json of ifc5d, without the quantities that have no formula.

import type { Rules } from './quantify.js';

const LINEAR = { GrossSurfaceArea: 'gross_get_area', GrossVolume: 'gross_get_volume', GrossWeight: 'gross_get_weight', Length: 'net_get_max_xyz', NetSurfaceArea: 'net_get_area', NetVolume: 'net_get_volume', NetWeight: 'net_get_weight', OuterSurfaceArea: 'net_get_outer_surface_area' } as const;
const WALL = { GrossSideArea: 'gross_get_side_area', GrossVolume: 'gross_get_volume', GrossWeight: 'gross_get_weight', Height: 'net_get_z', Length: 'net_get_x', NetSideArea: 'net_get_side_area', NetVolume: 'net_get_volume', NetWeight: 'net_get_weight', Width: 'net_get_y' } as const;

type Queries = Rules[ 'calculators' ][ 'IfcOpenShell' ];

/** The same in both schemas. IFC4X3 gives them to the types too. */
const TYPED: Queries = {
	IfcBeam: { Qto_BeamBaseQuantities: LINEAR },
	IfcCableCarrierSegment: { Qto_CableCarrierSegmentBaseQuantities: { Length: 'net_get_segment_length' } },
	IfcCableSegment: { Qto_CableSegmentBaseQuantities: { Length: 'net_get_segment_length' } },
	IfcChimney: { Qto_ChimneyBaseQuantities: { Length: 'net_get_max_xyz' } },
	IfcColumn: { Qto_ColumnBaseQuantities: LINEAR },
	IfcCovering: { Qto_CoveringBaseQuantities: { GrossArea: 'gross_get_covering_area', NetArea: 'net_get_covering_area', Width: 'gross_get_covering_width' } },
	IfcDuctSegment: { Qto_DuctSegmentBaseQuantities: { Length: 'net_get_segment_length' } },
	IfcFooting: { Qto_FootingBaseQuantities: { GrossWeight: 'gross_get_weight', Height: 'net_get_footing_height', Length: 'net_get_footing_length', NetVolume: 'net_get_volume', NetWeight: 'net_get_weight', Width: 'net_get_footing_width' } },
	IfcMember: { Qto_MemberBaseQuantities: LINEAR },
	IfcPile: { Qto_PileBaseQuantities: { GrossWeight: 'gross_get_weight', Length: 'net_get_z', NetWeight: 'net_get_weight' } },
	IfcPipeSegment: { Qto_PipeSegmentBaseQuantities: { GrossWeight: 'gross_get_weight', Length: 'net_get_segment_length', NetWeight: 'net_get_weight' } },
	IfcPlate: { Qto_PlateBaseQuantities: { GrossArea: 'gross_get_max_side_area', GrossVolume: 'gross_get_volume', GrossWeight: 'gross_get_weight', NetArea: 'net_get_max_side_area', NetVolume: 'net_get_volume', NetWeight: 'net_get_weight', Width: 'net_get_min_xyz' } },
	IfcRoof: { Qto_RoofBaseQuantities: { GrossArea: 'gross_get_top_area', NetArea: 'net_get_top_area' } },
	IfcSlab: { Qto_SlabBaseQuantities: { Depth: 'net_get_z', GrossArea: 'gross_get_footprint_area', GrossVolume: 'gross_get_volume', GrossWeight: 'gross_get_weight', Length: 'net_get_x', NetArea: 'net_get_footprint_area', NetVolume: 'net_get_volume', NetWeight: 'net_get_weight', Perimeter: 'net_get_footprint_perimeter', Width: 'net_get_y' } },
	IfcSpace: { Qto_SpaceBaseQuantities: { GrossCeilingArea: 'gross_get_top_area', GrossFloorArea: 'gross_get_footprint_area', GrossPerimeter: 'gross_get_footprint_perimeter', GrossVolume: 'gross_get_volume', Height: 'net_get_z', NetCeilingArea: 'net_get_top_area', NetFloorArea: 'net_get_footprint_area', NetVolume: 'net_get_volume' } },
	IfcStairFlight: { Qto_StairFlightBaseQuantities: { Length: 'net_get_max_xy', NetVolume: 'net_get_volume' } },
	IfcWindow: { Qto_WindowBaseQuantities: { Area: 'net_get_max_side_area', Height: 'net_get_z', Width: 'net_get_x' } },
};
const OPENING: Queries = {
	IfcOpeningElement: { Qto_OpeningElementBaseQuantities: { Area: 'gross_get_opening_area', Depth: 'gross_get_opening_depth', Height: 'gross_get_opening_height', Volume: 'gross_get_volume', Width: 'gross_get_opening_width' } },
};

/** The base quantities of IFC4 that IfcOpenShell can calculate. */
export const IFC4QtoBaseQuantities: Rules = {
	name: 'IFC4 Base Quantities - IfcOpenShell',
	calculators: { IfcOpenShell: {
		...TYPED,
		...OPENING,
		IfcWall: { Qto_WallBaseQuantities: { ...WALL, GrossFootprintArea: 'gross_get_footprint_area', NetFootprintArea: 'net_get_footprint_area' } },
	} },
};

/** The base quantities of IFC4X3 that IfcOpenShell can calculate, of elements and of types. */
export const IFC4X3QtoBaseQuantities: Rules = {
	name: 'IFC4X3 Base Quantities - IfcOpenShell',
	calculators: { IfcOpenShell: {
		...Object.fromEntries( Object.entries( TYPED ).map( ( [ ifcClass, qtos ] ) => [ `${ ifcClass } + ${ ifcClass }Type`, qtos ] ) ),
		...OPENING,
		'IfcWall + IfcWallType': { Qto_WallBaseQuantities: { ...WALL, GrossFootPrintArea: 'gross_get_footprint_area', NetFootPrintArea: 'net_get_footprint_area' } },
		IfcEarthworksCut: { Qto_EarthworksCutBaseQuantities: { Depth: 'net_get_z', Length: 'net_get_x', UndisturbedVolume: 'net_get_volume', Width: 'net_get_y' } },
		IfcEarthworksFill: { Qto_EarthworksFillBaseQuantities: { CompactedVolume: 'net_get_volume', Depth: 'net_get_z', Length: 'net_get_x', Width: 'net_get_y' } },
		IfcReinforcedSoil: { Qto_ReinforcedSoilBaseQuantities: { Area: 'net_get_footprint_area', Depth: 'net_get_z', Length: 'net_get_x', Volume: 'net_get_volume', Width: 'net_get_y' } },
	} },
};
