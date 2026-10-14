/** Reported when `package.json` can't be read — deliberately not a plausible
 * version number, so a bug report never carries a fabricated one. */
export declare const UNKNOWN_VERSION = "0.0.0-unknown";
/**
 * Read `version` from the package manifest at `pkgPath`.
 *
 * A failure here is a broken install (missing/unreadable/corrupt
 * `package.json`), not a normal condition. Report it on stderr and return a
 * value that reads as unknown rather than a plausible number a bug report
 * would then carry.
 *
 * Both consumers have already paid for the alternative. The CLI used to fall
 * back to a hard-coded `'0.4.0'`, which by 0.22.0 meant `--version`
 * confidently reported a version the binary had not been for eighteen
 * releases. `@ifc-lite/mcp` shipped `VERSION = '0.1.0'` as a literal and was
 * still announcing it over the wire at 0.19.0 (#5540).
 */
export declare function readPackageVersion(pkgPath: string): string;
//# sourceMappingURL=package-version.d.ts.map