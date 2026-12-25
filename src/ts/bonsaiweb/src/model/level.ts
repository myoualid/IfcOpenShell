// This file was generated with the assistance of an AI coding tool.

import type { File } from 'ifcopenshell/core';
import { listStoreys } from 'ifcopenshell/toolkit/placement';

/** The elevation of a storey in metres, or 0 when it is gone. */
export const elevationOf = ( file: File, guid: string ): number => listStoreys( file ).find( ( storey ) => storey.guid === guid )?.elevation ?? 0;
