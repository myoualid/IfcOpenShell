// This file was generated with the assistance of an AI coding tool.
//
// The plain data of drawings, annotations and sheets: what the functions of
// src/drawing read from an IFC file and take back. The IFC file keeps them
// in the form of Bonsai (EPset_Drawing, the DRAWING groups, the documents).

import type { Vec3 } from '../context/types.js';

/** The kind of view of a drawing: the value of EPset_Drawing.TargetView. */
export type TargetView = 'PLAN_VIEW' | 'SECTION_VIEW' | 'ELEVATION_VIEW';

/** A point on the plane of a drawing, in metres: x to the right, y up, from the middle of the camera. */
export interface DrawingPoint {
	x: number;
	y: number;
}

/**
 * The camera of a drawing, in metres, in the axes of the IFC world (Z up).
 * The camera is on its plane at `origin` and looks along -zAxis, into the
 * model. The drawing shows a `width` × `height` rectangle around the origin,
 * and the model to `depth` behind the plane.
 */
export interface DrawingCamera {
	origin: Vec3;
	/** the direction of x on the drawing */
	xAxis: Vec3;
	/** the normal of the plane, to the camera: the camera looks along -zAxis */
	zAxis: Vec3;
	width: number;
	height: number;
	depth: number;
}

/** A drawing of an IFC file: an IfcAnnotation of ObjectType DRAWING, as Bonsai writes it. */
export interface Drawing {
	/** the GlobalId of the IfcAnnotation */
	id: string;
	name: string;
	targetView: TargetView;
	/** the N of 1:N */
	scale: number;
	camera: DrawingCamera;
	/** EPset_Drawing.Include: a selector query of the elements that the drawing shows, or null for all */
	include: string | null;
	/** EPset_Drawing.Exclude: a selector query of the elements that the drawing does not show */
	exclude: string | null;
	/** the Location of the document reference of the drawing: the path of its SVG file */
	location: string | null;
	/** the GlobalIds of the annotations in the drawing group */
	annotations: string[];
	/** the markers of the other drawings that the drawing shows: EPset_Drawing.ShowMarkers. The default is all. */
	markers: MarkerKind[];
	/** for a part of a split drawing, the GlobalId of the whole drawing: EPset_Drawing.SplitOf. Else null. */
	splitOf: string | null;
	/** the other models that the drawing shows under or over its own lines: EPset_Drawing.References */
	references: DrawingReference[];
}

/**
 * How a drawing shows another model, such as the structure under the
 * services: as thin grey lines, grey lines with grey cuts, or its own lines
 * pale (halftone). `over` puts it over the lines of the drawing.
 */
export interface DrawingReference {
	/** the name of the file of the model, such as structure.ifc */
	model: string;
	style: ReferenceStyle;
	over: boolean;
	/** false hides it and keeps the choice */
	visible: boolean;
}

/** How a reference model shows under or over a drawing: grey lines, grey cuts, or halftone. */
export type ReferenceStyle = 'LINES' | 'FILLED' | 'HALFTONE';

/**
 * The markers that a drawing shows of the other drawings, and the storey
 * levels on a section or an elevation. SPLIT is the box of each part on a
 * split drawing, and the match lines on a part.
 */
export type MarkerKind = 'SECTION' | 'ELEVATION' | 'DETAIL' | 'STOREY' | 'SPLIT';

/** A building storey: its GlobalId, its name, and the height of its placement in world metres. */
export interface Storey {
	id: string;
	name: string;
	elevation: number;
}

/**
 * A picture for sheets, such as a snapshot of the 3D model: an IfcDocumentInformation of Scope
 * REFERENCE, as Bonsai keeps a reference on a sheet. The file of the picture is at its Location,
 * relative to the IFC file.
 */
export interface SheetImage {
	/** the Identification, such as R01 */
	id: string;
	name: string;
	/** the path of the file, such as references/Snapshot 1.png */
	location: string;
	/** the size on the paper, in millimetres */
	width: number;
	height: number;
}

/** What addDrawing() takes. */
export interface DrawingSpec {
	camera: DrawingCamera;
	name?: string;
	/** default: PLAN_VIEW when the camera looks down, else SECTION_VIEW */
	targetView?: TargetView;
	/** the N of 1:N. The default is 100. */
	scale?: number;
	include?: string | null;
	exclude?: string | null;
}

/** What editDrawing() changes. */
export type DrawingChanges = Partial<Pick<Drawing, 'name' | 'targetView' | 'scale' | 'camera' | 'include' | 'exclude' | 'markers' | 'references'>>;

/**
 * The ObjectType of an annotation, as Bonsai names it:
 *
 * - TEXT: a text at one point. A text with `product` is a label of the element.
 * - TEXT_LEADER: a leader line, and its text at the last point.
 * - DIMENSION: a chain of points; each part shows its length in millimetres.
 * - ANGLE: three points, the corner in the middle; it shows the angle in degrees.
 * - SECTION_LEVEL: a level mark at the first point of a section or an elevation, its line to the second point; it shows the height above zero.
 * - FILL_AREA: a closed line, filled; it shows its area in square metres.
 * - LINEWORK: lines.
 * - REVISION_CLOUD: a closed line, drawn as a cloud.
 * - SYMBOL: a symbol at one point; its text names it: NORTH (a north arrow) or SCALE_BAR.
 */
export type AnnotationKind = 'TEXT' | 'TEXT_LEADER' | 'DIMENSION' | 'ANGLE' | 'SECTION_LEVEL' | 'FILL_AREA' | 'LINEWORK' | 'REVISION_CLOUD' | 'SYMBOL';

/** An annotation of a drawing: an IfcAnnotation in the group of the drawing. */
export interface DrawingAnnotation {
	/** the GlobalId of the IfcAnnotation */
	id: string;
	kind: AnnotationKind;
	/** on the plane of the drawing, in metres */
	points: DrawingPoint[];
	/**
	 * the text of a TEXT or TEXT_LEADER. `{{Name}}`, `{{Tag}}` or any query of
	 * the IfcOpenShell selector shows the value of the element of `product`
	 */
	text: string | null;
	/** the GlobalId of the element that a tag names (IfcRelAssignsToProduct) */
	product: string | null;
}

/** What addAnnotation() takes. */
export interface AnnotationSpec {
	kind: AnnotationKind;
	points: DrawingPoint[];
	text?: string | null;
	product?: string | null;
}

/** A sheet: an IfcDocumentInformation of Scope SHEET, as Bonsai writes it. */
export interface Sheet {
	/** the Identification of the sheet, such as A01 */
	id: string;
	name: string;
	/** the GlobalIds of the drawings on the sheet, in their order */
	drawings: string[];
	/** the Identifications of the schedules on the sheet, in their order */
	schedules: string[];
	/** the Identifications of the pictures on the sheet, in their order */
	images: string[];
	/** the Location of the LAYOUT reference: the path of the SVG of the sheet */
	layout: string | null;
}

/** A paper size, in millimetres. */
export interface Paper {
	name: string;
	width: number;
	height: number;
}

/** Where a drawing is on a sheet: its top left corner, in millimetres from the top left of the paper. */
export interface SheetView {
	drawing: string;
	x: number;
	y: number;
}

/** A revision of a sheet: a row of the revision table over the title block. */
export interface Revision {
	/** A, B, C… */
	id: string;
	date: string;
	description: string;
}

/** The fields of the title block of a sheet. */
export interface TitleBlock {
	project: string;
	title: string;
	number: string;
	scale: string;
	date: string;
	drawnBy: string;
	/** the revisions of the sheet, oldest first. The last one shows in the title block. */
	revisions?: Revision[];
}

/**
 * A schedule: a table of the elements of one class, as Bonsai keeps it: an
 * IfcDocumentInformation of Scope SCHEDULE. Its Description has the class and
 * the columns.
 */
export interface Schedule {
	/** the Identification of the schedule, such as S01 */
	id: string;
	name: string;
	/** the IFC class of the rows, such as IfcDoor */
	ifcClass: string;
	/**
	 * the value of each column: an attribute (`Name`, `OverallWidth`), a
	 * property (`Pset_DoorCommon.FireRating`), `class`, `type` (the name of
	 * the type) or `storey`
	 */
	columns: string[];
	/** rows with the same values are one row, with a count */
	group: boolean;
}

/** What addSchedule() takes. */
export interface ScheduleSpec {
	ifcClass: string;
	name?: string;
	/** the default is Name and type */
	columns?: string[];
	/** the default is true */
	group?: boolean;
}

/** The rows of a schedule: a text for each column. With `group`, the first column is the count. */
export interface ScheduleTable {
	name: string;
	columns: string[];
	rows: string[][];
}

/** The linework of a drawing: what the IfcOpenShell SVG serializer drew, with the classes of Bonsai. */
export interface Linework {
	/** the <g> elements of the linework, in millimetres on the paper */
	svg: string;
	/** the paper size of the drawing, in millimetres */
	width: number;
	height: number;
	/** the GlobalIds of the elements that the drawing shows */
	elements: string[];
	/** the GlobalIds of the elements with a slow shape that the drawing leaves out (option slowShapes: false) */
	skipped?: string[];
}

/** A rectangle on a sheet, in millimetres from the top left of the paper. */
export interface SheetBox {
	x: number;
	y: number;
	width: number;
	height: number;
}

/** A line of a title block template: its points, and its class (frame, block, cell or thin) that sets its weight. */
export interface TitleblockLine {
	points: Array<[ number, number ]>;
	style: 'frame' | 'block' | 'cell' | 'thin';
}

/**
 * A text of a title block template. A field in braces, such as {{title}},
 * takes the value of the sheet: project, title, number, revision, scale,
 * date, drawnBy, paper.
 */
export interface TitleblockText {
	/** the start of the base line */
	x: number;
	y: number;
	text: string;
	/** the height of the letters */
	size: number;
	align?: 'start' | 'middle' | 'end';
	style?: 'label' | 'value';
}

/** A title block template as addTitleblock() takes it. All lengths are millimetres of paper, from the top left. */
export interface TitleblockSpec {
	/** the name of the template, such as A3 landscape */
	name: string;
	paper: Paper;
	/** the inside of the frame: the room for the drawings */
	frame: SheetBox;
	/** the title block: the revisions go on it */
	block: SheetBox;
	lines: TitleblockLine[];
	texts: TitleblockText[];
}

/**
 * A title block template: an IfcTypeProduct of ApplicableOccurrence IfcAnnotation/TITLEBLOCK. A
 * library file holds templates; appendTitleblock() copies one into a file.
 */
export interface Titleblock extends TitleblockSpec {
	/** the GlobalId of the type */
	id: string;
}
