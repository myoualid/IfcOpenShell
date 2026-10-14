/**
 * Decode IFC STEP encoded strings.
 * Handles:
 * - \X2\XXXX\X0\ - Unicode hex encoding (e.g., \X2\00E4\X0\ -> a with umlaut)
 * - \X4\XXXXXXXX\X0\ - Unicode 4-byte hex for chars outside BMP
 * - \X\XX\ - ISO-8859-1 hex encoding (NOT code-page dependent: this is always
 *   the ISO 10646 row-0 value, per ISO 10303-21 6.4.3)
 * - \S\X - Extended ASCII: code point of X plus 128, mapped through the
 *   currently selected \P?\ code page (default ISO 8859-1)
 * - \PA\..\PI\ - Code page selectors (A=ISO 8859-1 .. I=ISO 8859-9); tracked
 *   for subsequent \S\ escapes, then the directive itself is dropped. Any
 *   other letter is dropped without changing the active page.
 * - \\ - one literal backslash (ISO 10303-21 doubles the reverse solidus)
 *
 * The \\ pair is collapsed AFTER the directive arms: a directive immediately
 * followed by an escaped backslash ends in three backslashes
 * (`\X2\00FC\X0\` + `\\`), so collapsing pairs in a pre-pass would eat the
 * directive's own terminator and leave an unterminated `\X2\`.
 *
 * This handles only backslash escapes. The '' doubled-quote escape is collapsed
 * by the STEP tokenizer's consumers (they strip surrounding quotes and
 * un-double), so decoding must not touch quotes or it would double-collapse.
 */
export declare function decodeIfcString(str: string): string;
/**
 * Encode a Unicode string to IFC STEP directive escapes.
 *
 * - Printable ASCII (32..126) is kept as-is, with ONE exception: the reverse
 *   solidus (`\`, U+005C) is printable ASCII but goes out as `\X\5C`, because
 *   a raw `\` in the output is what a reader takes for the start of a
 *   directive or of a `\\` pair.
 * - 8-bit values are encoded as \X\HH.
 * - BMP values are encoded as \X2\HHHH\X0\.
 * - Non-BMP values are encoded as \X4\HHHHHHHH\X0\.
 *
 * This is directive encoding only — it does NOT double the apostrophe (`'`,
 * code point 39 is printable ASCII and passes through unchanged). Its output
 * is therefore **not** safe to place directly inside a STEP single-quoted
 * string literal: an undoubled `'` terminates the literal early and produces
 * a file no conformant reader parses as intended (e.g. a name like
 * `O'Brien`). A caller writing into a literal must double `'` itself, or use
 * `escapeStepString` from `@ifc-lite/data`, which handles the full
 * literal-context contract: doubling `'` and `\`, and encoding control
 * characters and non-ASCII as directives —
 * per ISO 10303-21 6.3.3.4. The two functions do not produce the same output
 * for the same input; do not assume they agree. Sweeping U+0000..U+02FF, they
 * disagree on exactly two of the 95 printable ASCII characters: the
 * apostrophe (U+0027; doubled there, passed through here) and the reverse
 * solidus (U+005C; doubled there, `\X\5C` here). They also disagree on all 32
 * C0 controls AND on DEL (U+007F) -- `\X2\00HH\X0\` there, `\X\HH` here --
 * and on all
 * 128 of U+0080..U+00FF (`\X2\HHHH\X0\` there, `\X\HH` here). That is 163
 * disagreements in all. Above U+00FF they agree on all 512.
 *
 * Kept for round-trip use with {@link decodeIfcString}, within the scope the
 * two functions actually cover: `decodeIfcString(encodeIfcString(s)) === s`
 * for every `s` built from Unicode SCALAR values. That is not the same as
 * every JS string. A JS string can also hold an unpaired surrogate
 * (U+D800..U+DFFF), which is not a scalar value; this encoder writes it as a
 * `\X2\` directive, and {@link decodeIfcString} decodes every lone surrogate
 * to U+FFFD to stay in parity with the Rust decoder's
 * `String::from_utf16_lossy`. Those 2048 code units are the only inputs that
 * do not come back unchanged.
 *
 * Within that scope the guarantee is independent of apostrophe handling,
 * because doubling is a literal-context requirement, not an encoding one.
 * See https://github.com/LTplus-AG/ifc-lite/issues/3445.
 */
export declare function encodeIfcString(str: string): string;
//# sourceMappingURL=ifc-string.d.ts.map