// This file was generated with the assistance of an AI coding tool.

/**
 * Drawings and sheets: plans, sections and elevations of an IFC file as
 * semantic SVG, their annotations, and sheets. The IFC file keeps them as
 * Bonsai does, so Bonsai opens them too. The linework comes from the
 * IfcOpenShell SVG serializer. The app apps/drawings is an example page.
 *
 * Import it from `@aeco-dev/bonsaiweb`.
 *
 * @module drawing
 */

export {
	addAnnotation, addDrawing, addDrawingToSheet, addImage, addImageToSheet, addSchedule, addScheduleToSheet, addSheet, drawAnnotations, drawLinework, drawMarkers, editAnnotation, editDrawing, editSchedule, splitDrawing, fitCamera, mainAngle, drawReference, listSlowShapes,
	editSheet, listAnnotations, listDrawings, listImages, listSchedules, listSheets, listStoreys, modelBounds, propertyKeys, removeAnnotation, removeDrawing, removeDrawingFromSheet, removeImage,
	removeImageFromSheet, removeSchedule, removeScheduleFromSheet, removeSheet, scheduleTable,
} from './drawing.js';
export { cameraFromSection, detailCamera, planCamera, sectionCameraFromLine, sectionOfCamera, splitCameras } from './camera.js';
export type { PaperSize } from './camera.js';
export type { Bounds, SectionPlane } from './camera.js';
export { drawingStyle, drawingSvg } from './svg.js';
export type { DrawingStyle } from './svg.js';
export { PAPERS, placeViews, scheduleSvg, sheetSvg } from './sheet.js';
export { addTitleblock, appendTitleblock, listTitleblocks, readTitleblock, setSheetTitleblock, sheetTitleblock } from './titleblock.js';
export { standardTitleblocks } from './templates.js';
export type { SheetDrawing } from './sheet.js';
export type {
	AnnotationKind, AnnotationSpec, DrawingReference, ReferenceStyle, MarkerKind, SheetImage, Storey, Drawing, DrawingAnnotation, DrawingCamera, DrawingChanges, DrawingPoint, DrawingSpec, Linework, Paper, Revision, Schedule, ScheduleSpec, ScheduleTable, Sheet, SheetBox, SheetView, TargetView, TitleBlock, Titleblock, TitleblockLine, TitleblockSpec, TitleblockText,
} from './types.js';
