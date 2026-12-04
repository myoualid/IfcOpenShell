// This file was generated with the assistance of an AI coding tool.
//
// A small zip reader and writer for project bundles. It reads STORE (0) and
// DEFLATE (8) entries and writes STORE. ZIP64 is refused, not read with
// wrong offsets. The browser's DecompressionStream inflates.

const SIG_EOCD = 0x06054b50;
const SIG_CENTRAL_HEADER = 0x02014b50;
const SIG_LOCAL_HEADER = 0x04034b50;

const EOCD_MIN_SIZE = 22;
// the record and a comment of at most 65535 bytes
const EOCD_MAX_SIZE = EOCD_MIN_SIZE + 0xffff;

export interface ZipEntry {
	name: string;
	/** 0 store, 8 deflate */
	compressionMethod: number;
	compressedSize: number;
	uncompressedSize: number;
	localHeaderOffset: number;
}

/** A file to write in a zip, or read from one. */
export interface ZipFile {
	name: string;
	data: Uint8Array;
}

const viewOf = ( bytes: Uint8Array ): DataView => new DataView( bytes.buffer, bytes.byteOffset, bytes.byteLength );

function findEocdOffset( view: DataView ): number {

	const start = Math.max( 0, view.byteLength - EOCD_MAX_SIZE );
	for ( let i = view.byteLength - EOCD_MIN_SIZE; i >= start; i -- ) {

		if ( view.getUint32( i, true ) === SIG_EOCD ) return i;

	}

	throw new Error( 'ZIP: not a zip, or truncated (no end of central directory)' );

}

/** The entries of the central directory, in order. */
export function listZipEntries( bytes: Uint8Array ): ZipEntry[] {

	const view = viewOf( bytes );
	const eocd = findEocdOffset( view );
	const totalEntries = view.getUint16( eocd + 10, true );
	const cdSize = view.getUint32( eocd + 12, true );
	const cdOffset = view.getUint32( eocd + 16, true );
	if ( cdOffset === 0xffffffff || cdSize === 0xffffffff || totalEntries === 0xffff ) {

		throw new Error( 'ZIP64 archives are not supported' );

	}

	const decoder = new TextDecoder();
	const entries: ZipEntry[] = [];
	const cdEnd = cdOffset + cdSize;
	let p = cdOffset;
	for ( let i = 0; i < totalEntries && p < cdEnd; i ++ ) {

		if ( view.getUint32( p, true ) !== SIG_CENTRAL_HEADER ) throw new Error( `ZIP: bad central header at offset ${ p }` );
		const compressionMethod = view.getUint16( p + 10, true );
		const compressedSize = view.getUint32( p + 20, true );
		const uncompressedSize = view.getUint32( p + 24, true );
		const nameLen = view.getUint16( p + 28, true );
		const extraLen = view.getUint16( p + 30, true );
		const commentLen = view.getUint16( p + 32, true );
		const localHeaderOffset = view.getUint32( p + 42, true );
		if ( compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localHeaderOffset === 0xffffffff ) {

			throw new Error( 'ZIP64 extended fields are not supported' );

		}

		const name = decoder.decode( bytes.subarray( p + 46, p + 46 + nameLen ) );
		entries.push( { name, compressionMethod, compressedSize, uncompressedSize, localHeaderOffset } );
		p += 46 + nameLen + extraLen + commentLen;

	}

	return entries;

}

async function inflateRaw( deflated: Uint8Array ): Promise<Uint8Array> {

	const stream = new Blob( [ deflated as BlobPart ] ).stream().pipeThrough( new DecompressionStream( 'deflate-raw' ) );
	return new Uint8Array( await new Response( stream ).arrayBuffer() );

}

/** The bytes of one entry. */
export async function readZipEntry( bytes: Uint8Array, entry: ZipEntry ): Promise<Uint8Array> {

	const view = viewOf( bytes );
	const h = entry.localHeaderOffset;
	if ( view.getUint32( h, true ) !== SIG_LOCAL_HEADER ) throw new Error( `ZIP: bad local header for "${ entry.name }" at ${ h }` );
	const dataStart = h + 30 + view.getUint16( h + 26, true ) + view.getUint16( h + 28, true );
	const data = bytes.subarray( dataStart, dataStart + entry.compressedSize );
	if ( entry.compressionMethod === 0 ) return data.slice();
	if ( entry.compressionMethod === 8 ) return inflateRaw( data );
	throw new Error( `ZIP: compression method ${ entry.compressionMethod } of "${ entry.name }" is not supported (only STORE and DEFLATE)` );

}

function crc32( data: Uint8Array ): number {

	let crc = 0xffffffff;
	for ( const byte of data ) {

		crc ^= byte;
		for ( let bit = 0; bit < 8; bit ++ ) crc = ( crc >>> 1 ) ^ ( 0xedb88320 & - ( crc & 1 ) );

	}

	return ( crc ^ 0xffffffff ) >>> 0;

}

/** A zip of the files, not compressed. */
export function writeStoredZip( files: ZipFile[] ): Uint8Array {

	const encoder = new TextEncoder();
	const locals: Uint8Array[] = [];
	const centrals: Uint8Array[] = [];
	let localOffset = 0;
	for ( const file of files ) {

		const name = encoder.encode( file.name );
		const data = file.data;
		const crc = crc32( data );

		const local = new Uint8Array( 30 + name.byteLength + data.byteLength );
		const lv = new DataView( local.buffer );
		lv.setUint32( 0, SIG_LOCAL_HEADER, true );
		lv.setUint16( 4, 20, true );
		lv.setUint32( 14, crc, true );
		lv.setUint32( 18, data.byteLength, true );
		lv.setUint32( 22, data.byteLength, true );
		lv.setUint16( 26, name.byteLength, true );
		local.set( name, 30 );
		local.set( data, 30 + name.byteLength );
		locals.push( local );

		const central = new Uint8Array( 46 + name.byteLength );
		const cv = new DataView( central.buffer );
		cv.setUint32( 0, SIG_CENTRAL_HEADER, true );
		cv.setUint16( 4, 20, true );
		cv.setUint16( 6, 20, true );
		cv.setUint32( 16, crc, true );
		cv.setUint32( 20, data.byteLength, true );
		cv.setUint32( 24, data.byteLength, true );
		cv.setUint16( 28, name.byteLength, true );
		cv.setUint32( 42, localOffset, true );
		central.set( name, 46 );
		centrals.push( central );
		localOffset += local.byteLength;

	}

	const centralSize = centrals.reduce( ( sum, part ) => sum + part.byteLength, 0 );
	const eocd = new Uint8Array( EOCD_MIN_SIZE );
	const ev = new DataView( eocd.buffer );
	ev.setUint32( 0, SIG_EOCD, true );
	ev.setUint16( 8, files.length, true );
	ev.setUint16( 10, files.length, true );
	ev.setUint32( 12, centralSize, true );
	ev.setUint32( 16, localOffset, true );

	const out = new Uint8Array( localOffset + centralSize + eocd.byteLength );
	let cursor = 0;
	for ( const part of [ ...locals, ...centrals, eocd ] ) {

		out.set( part, cursor );
		cursor += part.byteLength;

	}

	return out;

}
