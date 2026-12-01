import * as path from 'path';
import type { Language } from '../types';
import { CodeGraphPackageVersion } from '../mcp/version';
import { getEraProfile, isEraCharaCsv, isEraOntologyCsv } from './profile';

/**
 * Lightweight Era path, limit, decoding and build-identity helpers.
 *
 * Imported on read-only CLI/MCP hot paths (`file-limits`, `answer-freshness`,
 * `upgrade`), so this module never pulls in the ERB/CSV extractors, resolvers
 * or the bundled 118 KB engine JSON unless an Era path is actually encountered.
 */

/** True for an install stamped `<version>-era` or `<version>-era.<sha>` by `scripts/era/deploy.ps1`. */
export function isEraBuild(version: string = CodeGraphPackageVersion): boolean {
  return /-era(?:\.|$)/.test(version);
}

/** Paths supplied by indexing are relative; absolute callers must supply root. */
function relativeSource(filePath: string, rootDir?: string): string {
  return (rootDir && path.isAbsolute(filePath) ? path.relative(rootDir, filePath) : filePath)
    .replace(/\\/g, '/');
}

/** Fast prefix gate (`ERB/` or `CSV/`) before touching engine profile metadata. */
export function mayBeEraSourceFile(filePath: string, rootDir?: string): boolean {
  return /^(?:erb|csv)\//i.test(relativeSource(filePath, rootDir));
}

export function isEraScriptFile(filePath: string, rootDir?: string): boolean {
  return /^erb\/.*\.(?:erb|erh)$/i.test(relativeSource(filePath, rootDir));
}

export function isEraSourceFile(filePath: string, rootDir?: string): boolean {
  const relative = relativeSource(filePath, rootDir);
  if (isEraScriptFile(relative)) return true;
  if (!/^csv\//i.test(relative)) return false;
  return isEraCharaCsv(relative) || isEraOntologyCsv(relative);
}

export function detectEraLanguage(filePath: string, source?: string, rootDir?: string): Language | undefined {
  const relative = relativeSource(filePath, rootDir);
  if (/^csv\//i.test(relative) && (isEraCharaCsv(relative) || isEraOntologyCsv(relative))) {
    return 'eracsv';
  }
  if (!isEraScriptFile(relative)) return undefined;
  if (source !== undefined) {
    const head = source.slice(0, 32768);
    const marked = /^[ \t]*(?:@[^\s(;]|\$[^\s;]|#(?:DIM|DIMS|FUNCTION|FUNCTIONS|LOCALSIZE|LOCALSSIZE|INCLUDE|PRI|LATER|SINGLE|ONLY)\b)/m.test(head);
    if (!marked && head.includes('<%')) return undefined;
  }
  return 'erabasic';
}

export function isEraLanguage(language: Language): boolean {
  return language === 'erabasic' || language === 'eracsv';
}

/** Only scripts loaded from the game's top-level ERB tree get the larger limit. */
export function eraSourceSizeLimit(filePath: string): number | undefined {
  return isEraScriptFile(filePath) ? 16 * 1024 * 1024 : undefined;
}

/** Emuera EncodingHandler: strict UTF-8, then strict CP932; a UTF-8 BOM commits to UTF-8. */
export function decodeEraSourceBytes(bytes: Buffer, filePath: string): string {
  if (!isEraSourceFile(filePath)) return bytes.toString('utf8');
  const { primary, fallback } = getEraProfile().profile.encoding;
  const decoder = new TextDecoder(primary, { fatal: true });
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return decoder.decode(bytes);
  // StreamReader also recognizes UTF-16 BOMs before validating UTF-8.
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le', { fatal: true }).decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be', { fatal: true }).decode(bytes);
  try {
    return decoder.decode(bytes);
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    return new TextDecoder(fallback, { fatal: true }).decode(bytes);
  }
}
