// This file was generated with the assistance of an AI coding tool.
//
// The types of remote.js, for the tests (tests/app/remote.test.ts).

export function contentUrl( input: string, base?: string ): string;
export function sharedSrc( search?: string ): string;
export function fileNameFromUrl( href: string ): string;
export function isHtmlBody( bytes: Uint8Array ): boolean;
export function isZipBody( bytes: Uint8Array ): boolean;
export function fetchSharedFile( raw: string, base?: string ): Promise<File>;
