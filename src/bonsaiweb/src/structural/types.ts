// This file was generated with the assistance of an AI coding tool.
//
// The structural analysis model of an IFC file as plain data: what
// readStructural() gives. Each item has the GlobalId of its IFC entity.
// Lengths and points are in metres, in the coordinates of the IFC world.
// Forces and moments are in the units of the file (StructuralModel.units).

import type { Vec3 } from '../context/types.js';

/**
 * The six degrees of freedom of a support, in the order of IFC: three
 * translations, then three rotations. true holds the node, false frees it, a
 * number is a spring stiffness in the units of the file.
 */
export type Fixity = [ Dof, Dof, Dof, Dof, Dof, Dof ];

/** One degree of freedom of a support. */
export type Dof = boolean | number;

/** A node: an IfcStructuralPointConnection. */
export interface StructuralNode {
	id: string;
	name: string;
	/** where it is, in metres */
	at: Vec3;
	/** its support (IfcBoundaryNodeCondition), or null when it is free */
	support: { name: string, fixity: Fixity } | null;
}

/** A member: an IfcStructuralCurveMember, or an IfcStructuralSurfaceMember. */
export interface StructuralMember {
	id: string;
	name: string;
	kind: 'curve' | 'surface';
	/** its PredefinedType: RIGID_JOINED_MEMBER, SHELL… */
	type: string;
	/** the line of a curve member (two or more points), or the outline of a surface member, in metres */
	points: Vec3[];
	/** the length of a curve member, or the area of a surface member, in metres */
	size: number;
	/** the GlobalIds of its nodes */
	nodes: string[];
	/** the name of its profile, or the thickness of a surface member, as text */
	section: string;
	material: string;
	/** the GlobalIds of the building elements that it stands for (IfcRelAssignsToProduct) */
	elements: string[];
	/** the Axis of a curve member: the direction of its local z axis, or null when the file gives none */
	axis: Vec3 | null;
	/** what the analysis needs of the profile of a curve member, or null when the file has no profile that Bonsai Web knows */
	sectionProperties: SectionProperties | null;
	/** what the analysis needs of the material, or null when the file gives no Young's modulus */
	materialProperties: MaterialProperties | null;
	/** the moment hinges of a curve member at its start and at its end: a PIN_JOINED_MEMBER, or a connection that frees the rotations */
	releases: [ boolean, boolean ];
}

/**
 * The properties of a profile, from its dimensions, in metres. The depth is
 * along the local z axis of the member, the width along its local y axis.
 */
export interface SectionProperties {
	/** IfcIShapeProfileDef, IfcRectangleHollowProfileDef… */
	shape: string;
	depth: number;
	width: number;
	/** the area, in m² */
	area: number;
	/** the second moments of area about the local y and z axes, and the torsion constant, in m⁴ */
	iy: number;
	iz: number;
	j: number;
	/** the elastic section moduli about the local y and z axes, in m³ */
	wy: number;
	wz: number;
	/** the plastic section moduli about the local y and z axes, in m³ */
	plasticY: number;
	plasticZ: number;
	/** the outline, for a paint area, in metres */
	perimeter: number;
}

/** The properties of a material in the force unit of the file and metres: a modulus in force/m², a weight in force/m³. */
export interface MaterialProperties {
	youngModulus: number;
	shearModulus: number;
	/** the weight of one cubic metre (the mass density times g), or 0 */
	weight: number;
	/** the yield stress (Pset_MaterialSteel), or 0 */
	yieldStress: number;
}

/** A load case or a load group: an IfcStructuralLoadGroup. */
export interface LoadCase {
	id: string;
	name: string;
	/** LOAD_CASE, LOAD_GROUP… */
	type: string;
	/** PERMANENT_G, VARIABLE_Q… */
	actionType: string;
	/** DEAD_LOAD_G, WIND_W… */
	actionSource: string;
	/** the factors of the self weight of the members, along X, Y and Z (SelfWeightCoefficients), or null */
	selfWeight: Vec3 | null;
}

/** A load combination: the factor of each load case. */
export interface LoadCombination {
	id: string;
	name: string;
	/** the GlobalId of each load case, and its factor */
	factors: Record<string, number>;
	/** ULS, SLS… (Purpose), or '' */
	purpose: string;
}

/** The values of a load or of a result: IFC attribute names (ForceZ, LinearForceZ, MomentY, DisplacementZ…) and their numbers. */
export type LoadValues = Record<string, number>;

/** The kinds of load that addLoad() makes. */
export type LoadKind = 'point' | 'line' | 'area';

/** A load on a node or a member: an IfcStructuralAction. */
export interface StructuralLoad {
	id: string;
	name: string;
	/** a point load (on a node or a curve), a line load (on a curve), or an area load (on a surface) */
	kind: LoadKind;
	/** the GlobalId of the node or member it acts on, or '' */
	on: string;
	/** the GlobalIds of the load cases it is in */
	cases: string[];
	/** in the axes of the world (GLOBAL_COORDS), or of the member */
	global: boolean;
	/** the IFC class of the load: IfcStructuralLoadSingleForce, IfcStructuralLoadLinearForce… */
	loadClass: string;
	/** the values; for a load that changes along a member, the values at its first point */
	values: LoadValues;
}

/** The results of one load case on one node or member: an IfcStructuralReaction. */
export interface StructuralReaction {
	id: string;
	name: string;
	/** the GlobalId of the node or member, or '' */
	on: string;
	/** 'force' for forces and moments, 'displacement' for displacements and rotations */
	kind: 'force' | 'displacement';
	global: boolean;
	/** the places along a member, in metres from its start; empty for a node */
	at: number[];
	/** the values at each place: one for a node */
	values: LoadValues[];
	/** in an envelope: for each place, the GlobalId of the combination that gives each value */
	from?: Array<Record<string, string>>;
}

/** The results of a load case or a combination: an IfcStructuralResultGroup. */
export interface StructuralResult {
	id: string;
	name: string;
	/** the GlobalId of the load case or combination, or '' */
	for: string;
	/** FIRST_ORDER_THEORY, SECOND_ORDER_THEORY… */
	theory: string;
	reactions: StructuralReaction[];
}

/** An analysis model: an IfcStructuralAnalysisModel and all it has. */
export interface StructuralModel {
	id: string;
	name: string;
	/** LOADING_3D, IN_PLANE_LOADING_2D… */
	type: string;
	nodes: StructuralNode[];
	members: StructuralMember[];
	/** the load cases and load groups that load the model */
	cases: LoadCase[];
	combinations: LoadCombination[];
	loads: StructuralLoad[];
	results: StructuralResult[];
	/** the symbols of the force and length units of the file, for its loads and results: 'N' and 'm', 'lbf' and 'in'… */
	units: { force: string, length: string };
}
