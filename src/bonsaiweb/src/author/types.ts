// This file was generated with the assistance of an AI coding tool.
//
// The plain data of the authoring functions: types, materials, storeys and
// elements as the functions give them. Lengths are in metres.

/** A point on the plan of a storey, in metres. */
export type Vec2 = [ number, number ];

/**
 * How a type gives the shape of its elements, as in Bonsai: a layer set
 * (walls, slabs), a profile set (columns, beams, members), or the
 * dimensions of a door or a window with a constituent set.
 */
export type TypeKind = 'layers' | 'profile' | 'opening';

/** A material: its name is its key. */
export interface MaterialInfo {
	name: string;
	category: string;
	/** red, green, blue from 0 to 1; null when the material has no colour */
	color: [ number, number, number ] | null;
	/** how many layers, profiles and constituents use it */
	uses: number;
}

/** One layer of a layer set. */
export interface LayerInfo {
	name: string;
	material: string;
	thickness: number;
}

/** One constituent of a constituent set. */
export interface ConstituentInfo {
	name: string;
	material: string;
	/** the fraction of the element, from 0 to 1, or null */
	fraction: number | null;
}

/** The parameterized profile of a profile set. */
export interface ProfileInfo {
	/** the IFC class, such as IfcIShapeProfileDef */
	ifcClass: string;
	name: string;
	/** the dimensions of the profile by attribute name, in metres */
	params: Record<string, number>;
	material: string;
}

/** The dimensions of a door or a window type. */
export interface OpeningInfo {
	width: number;
	height: number;
	/** the height of the bottom above the floor of the storey */
	sill: number;
	/** IfcDoorType OperationType, or IfcWindowType PartitioningType */
	operation: string;
}

/** A type: what the elements of the type share. */
export interface ElementType {
	guid: string;
	ifcClass: string;
	name: string;
	predefinedType: string;
	kind: TypeKind;
	/** the layers, outside first: walls and slabs */
	layers: LayerInfo[];
	/** the sum of the layer thicknesses */
	thickness: number;
	/** columns, beams and members */
	profile: ProfileInfo | null;
	/** doors and windows */
	constituents: ConstituentInfo[];
	opening: OpeningInfo | null;
	/** how many elements are of the type */
	count: number;
}

/** A building storey. */
export interface StoreyInfo {
	guid: string;
	name: string;
	elevation: number;
}

/** An element that the authoring functions made, as the inspector shows it. */
export interface AuthoredElement {
	guid: string;
	ifcClass: string;
	name: string;
	/** the GlobalId of its type, or null */
	type: string | null;
	/** the GlobalId of its storey, or null */
	storey: string | null;
	/** walls and beams: the two ends of the axis on the plan */
	start?: Vec2;
	end?: Vec2;
	/** walls and columns: the height; beams: the height of the axis above the storey */
	height?: number;
	/** slabs: the outline on the plan */
	outline?: Vec2[];
	/** columns: the point on the plan */
	at?: Vec2;
	/** doors and windows: the GlobalId of the wall and the distance from its start */
	wall?: string;
	offset?: number;
}

/**
 * What an edit changed: the element it made (or null), the elements whose
 * shape changed, and the GlobalIds of the elements it deleted. A page draws
 * the changed elements again.
 */
export interface AuthorEdit {
	guid: string | null;
	changed: string[];
	removed: string[];
}
