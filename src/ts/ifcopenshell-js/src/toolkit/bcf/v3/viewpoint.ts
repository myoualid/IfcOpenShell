// This file was generated with the assistance of an AI coding tool.
//
// Viewpoints: cameras and the components they select, show or hide.
// Python equivalent: bcf.v3.visinfo and bcf.geometry.
//
// A viewpoint of an IFC element, as Python's build_viewpoint(element) makes:
//   const m = getPlacement({ placement: element.ObjectPlacement, shouldReturnSi: true });
//   viewpointFromTarget([m[0][3], m[1][3], m[2][3]], [element.GlobalId]);

import { add, cross, scale, unit, type Vec3 } from '../../shared/vectors.js';
import type { Components, PerspectiveCamera, VisualizationInfo } from './model.js';

const xyz = (v: Vec3) => ({ x: v[0], y: v[1], z: v[2] });

/** Camera position, direction and up vectors that look at `target` from `target + offset`. */
export function cameraVectorsFromTarget(
  target: Vec3,
  offset: Vec3 = [5, 5, 5],
): { position: Vec3; direction: Vec3; up: Vec3 } {
  const position = add(target, offset);
  const direction = unit(scale(offset, -1));
  const right = unit(cross([0, 0, 1], direction));
  const up = unit(cross(direction, right));
  return { position, direction, up };
}

/** A perspective camera. The defaults are those of the Python package. */
export function perspectiveCamera(
  position: Vec3,
  direction: Vec3,
  up: Vec3,
  options: { fieldOfView?: number; aspectRatio?: number } = {},
): PerspectiveCamera {
  return {
    cameraViewPoint: xyz(position),
    cameraDirection: xyz(direction),
    cameraUpVector: xyz(up),
    fieldOfView: options.fieldOfView ?? 60,
    aspectRatio: options.aspectRatio ?? 1,
  };
}

/** Components that select the given IFC GlobalIds, with all else visible. */
export function selectionComponents(guids: string[]): Components {
  return {
    selection: guids.map((ifcGuid) => ({ ifcGuid })),
    visibility: { defaultVisibility: true },
  };
}

/** A viewpoint of a new guid that looks at `target` and selects `guids`. */
export function viewpointFromTarget(target: Vec3, guids: string[]): VisualizationInfo {
  const { position, direction, up } = cameraVectorsFromTarget(target);
  return {
    guid: crypto.randomUUID(),
    components: selectionComponents(guids),
    perspectiveCamera: perspectiveCamera(position, direction, up),
  };
}

/** The IFC GlobalIds that a viewpoint selects, or undefined when it has no selection. */
export function selectedGuids(visinfo: VisualizationInfo): string[] | undefined {
  const selection = visinfo.components?.selection;
  if (!selection) return undefined;
  return selection.flatMap((c) => (c.ifcGuid ? [c.ifcGuid] : []));
}

/** Sets the selection of a viewpoint. */
export function setSelection(visinfo: VisualizationInfo, guids: string[]): void {
  visinfo.components ??= { visibility: { defaultVisibility: true } };
  visinfo.components.selection = guids.map((ifcGuid) => ({ ifcGuid }));
}

/**
 * Shows only the given elements (`VISIBLE`), or hides only them (`HIDDEN`).
 */
export function setVisibility(visinfo: VisualizationInfo, guids: string[], mode: 'VISIBLE' | 'HIDDEN'): void {
  const defaultVisibility = mode === 'HIDDEN';
  visinfo.components ??= {};
  const visibility = (visinfo.components.visibility ??= { defaultVisibility });
  visibility.defaultVisibility = defaultVisibility;
  visibility.exceptions = guids.map((ifcGuid) => ({ ifcGuid }));
}

/**
 * The visibility of a viewpoint, or undefined when it has none. With
 * `defaultVisibility` true all elements are visible except `exceptions`; with
 * false all are hidden except `exceptions`.
 */
export function elementsVisibility(
  visinfo: VisualizationInfo,
): { defaultVisibility: boolean; exceptions: string[] } | undefined {
  const visibility = visinfo.components?.visibility;
  if (!visibility) return undefined;
  return {
    defaultVisibility: visibility.defaultVisibility ?? false,
    exceptions: (visibility.exceptions ?? []).flatMap((c) => (c.ifcGuid ? [c.ifcGuid] : [])),
  };
}
