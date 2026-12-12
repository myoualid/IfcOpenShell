// This file was generated with the assistance of an AI coding tool.
//
// PDF files that the page writes itself, with no library: each page is one
// JPEG that fills it. An SVG string becomes a JPEG on a canvas. A PDF is
// saved with the save dialog of the browser, else as a download.
//
//   const image = await svgToJpeg( svg, 2.5 );
//   await savePdf( jpegPdf( image, { title } ), 'Cash flow.pdf' );

/** A JPEG image: its bytes and its size in pixels. */
export interface JpegImage {
	bytes: Uint8Array;
	width: number;
	height: number;
}

/** The page size (points, A3 landscape by default) and the title of a PDF. */
export interface PdfOptions {
	pageWidth?: number;
	pageHeight?: number;
	title?: string;
	/** the creation date written in the file; now when not given */
	created?: Date;
}

/** An SVG string drawn on a canvas, as JPEG bytes. */
export async function svgToJpeg( svgText: string, scale = 2 ): Promise<JpegImage> {

	const url = URL.createObjectURL( new Blob( [ svgText ], { type: 'image/svg+xml' } ) );
	try {

		const img = new Image();
		img.src = url;
		await img.decode();
		const canvas = document.createElement( 'canvas' );
		canvas.width = Math.round( img.width * scale );
		canvas.height = Math.round( img.height * scale );
		const g = canvas.getContext( '2d' );
		if ( ! g ) throw new Error( 'No 2D canvas' );
		g.fillStyle = '#ffffff';
		g.fillRect( 0, 0, canvas.width, canvas.height );
		g.drawImage( img, 0, 0, canvas.width, canvas.height );
		const blob = await new Promise<Blob | null>( ( resolve ) => canvas.toBlob( resolve, 'image/jpeg', 0.92 ) );
		if ( ! blob ) throw new Error( 'The canvas gave no JPEG' );
		return { bytes: new Uint8Array( await blob.arrayBuffer() ), width: canvas.width, height: canvas.height };

	} finally {

		URL.revokeObjectURL( url );

	}

}

/** A one-page PDF with a JPEG that fills the page (PDF 1.4, DCTDecode). */
export function jpegPdf( image: JpegImage, options: PdfOptions = {} ): Blob {

	return jpegPagesPdf( [ image ], options );

}

/** A PDF with one JPEG page for each image, each filling its page (PDF 1.4, DCTDecode). */
export function jpegPagesPdf( images: JpegImage[], { pageWidth = 1190.55, pageHeight = 841.89, title = '', created = new Date() }: PdfOptions = {} ): Blob {

	const enc = new TextEncoder();
	const chunks: Uint8Array<ArrayBuffer>[] = [];
	const offsets: number[] = [];
	let size = 0;
	const push = ( part: string | Uint8Array ): void => {

		const b = typeof part === 'string' ? enc.encode( part ) : new Uint8Array( part );
		chunks.push( b );
		size += b.length;

	};

	const object = ( n: number, body: string | ( string | Uint8Array )[] ): void => {

		offsets[ n ] = size;
		push( `${ n } 0 obj\n` );
		for ( const part of [ body ].flat() ) push( part );
		push( '\nendobj\n' );

	};

	const pdfText = ( s: string ): string => `(${ s.replace( /[\\()]/g, ( c ) => `\\${ c }` ).replace( /[^\x20-\x7e]/g, '' ) })`;
	const content = `q ${ pageWidth } 0 0 ${ pageHeight } 0 0 cm /Im0 Do Q`;
	// objects: 1 catalog, 2 pages, 3 info, then 3 for each page (page, image, content)
	const pageObj = ( i: number ): number => 4 + 3 * i;
	push( '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n' );
	object( 1, '<< /Type /Catalog /Pages 2 0 R >>' );
	object( 2, `<< /Type /Pages /Kids [${ images.map( ( _, i ) => `${ pageObj( i ) } 0 R` ).join( ' ' ) }] /Count ${ images.length } >>` );
	object( 3, `<< /Title ${ pdfText( title ) } /Producer (Construction Protocol review) /CreationDate (D:${ created.toISOString().replace( /[-:T]/g, '' ).slice( 0, 14 ) }) >>` );
	images.forEach( ( { bytes, width, height }, i ) => {

		const n = pageObj( i );
		object( n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ pageWidth } ${ pageHeight }] /Resources << /XObject << /Im0 ${ n + 1 } 0 R >> >> /Contents ${ n + 2 } 0 R >>` );
		object( n + 1, [ `<< /Type /XObject /Subtype /Image /Width ${ width } /Height ${ height } /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${ bytes.length } >>\nstream\n`, bytes, '\nendstream' ] );
		object( n + 2, `<< /Length ${ content.length } >>\nstream\n${ content }\nendstream` );

	} );
	const count = pageObj( images.length );
	const xref = size;
	push( `xref\n0 ${ count }\n0000000000 65535 f \n${ offsets.slice( 1, count ).map( ( o ) => `${ String( o ).padStart( 10, '0' ) } 00000 n \n` ).join( '' ) }` );
	push( `trailer\n<< /Size ${ count } /Root 1 0 R /Info 3 0 R >>\nstartxref\n${ xref }\n%%EOF\n` );
	return new Blob( chunks, { type: 'application/pdf' } );

}

// The save dialog of the browsers that have one (not in the DOM types of TypeScript).
interface SaveFileHandle {
	name: string;
	createWritable(): Promise<{ write( data: Blob ): Promise<void>, close(): Promise<void> }>;
}

interface SavePickerWindow {
	showSaveFilePicker?: ( options: { suggestedName: string, types: { description: string, accept: Record<string, string[]> }[] } ) => Promise<SaveFileHandle>;
}

/** Writes a PDF blob: a save dialog where the browser has one, else a download. Returns the file name or null. */
export async function savePdf( pdf: Blob, fileName: string ): Promise<string | null> {

	const picker = window as unknown as SavePickerWindow;
	if ( picker.showSaveFilePicker ) {

		try {

			const handle = await picker.showSaveFilePicker( { suggestedName: fileName, types: [ { description: 'PDF', accept: { 'application/pdf': [ '.pdf' ] } } ] } );
			const stream = await handle.createWritable();
			await stream.write( pdf );
			await stream.close();
			return handle.name;

		} catch ( error ) {

			if ( typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError' ) return null;
			console.warn( '[cash flow] save dialog not available, download instead', error );

		}

	}

	const a = Object.assign( document.createElement( 'a' ), { href: URL.createObjectURL( pdf ), download: fileName } );
	document.body.append( a );
	a.click();
	a.remove();
	setTimeout( () => URL.revokeObjectURL( a.href ), 10000 );
	return fileName;

}
