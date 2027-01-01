import {
  BoundingBox,
  CoordinateFormat,
  GeoExtent,
  GeoLocation,
  GeoSource,
  SonarAnalysisResult,
} from '../types/sonar';

export interface ValidationResult<T = number> {
  valid: boolean;
  value?: T;
  error?: string;
}

export interface GeoInputValidation {
  valid: boolean;
  geo?: GeoLocation;
  errors: {
    latitude?: string;
    longitude?: string;
    depthM?: string;
    altitudeM?: string;
    recordedAt?: string;
  };
}

export interface GeoCsvRow {
  filename: string;
  geo: GeoLocation;
}

export interface GeoCsvParseResult {
  rows: GeoCsvRow[];
  errors: string[];
}

export interface GeoCsvMatchResult {
  matched: Map<string, GeoLocation>;
  matchedCount: number;
  unmatchedCount: number;
  unmatchedFilenames: string[];
  unusedCsvCount: number;
}

export const APPROXIMATE_GEO_LIMITATION =
  'Approximate coordinates are derived by linear north-up interpolation across the entered image bounds. Side-scan sonar geometry is not a simple linear mapping—slant-range distortion, layover, layback, and vessel heading/pitch changes cause substantial positional offset.';

// ---------------------------------------------------------------------------
// Parsing & Validation (pure functions, unit-testable)
// ---------------------------------------------------------------------------

/**
 * Strictly parses a numeric coordinate string. Rejects empty strings,
 * whitespace-only strings, partial matches like "12abc", NaN, and Infinity.
 */
export function parseCoordinateNumber(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : null;
  }
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  // Require strict decimal number syntax (optional sign, digits, optional decimal/exponent)
  if (!/^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(trimmed)) {
    return null;
  }
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

export function validateLatitude(raw: string | number | null | undefined): ValidationResult<number> {
  const num = parseCoordinateNumber(raw);
  if (num === null) {
    return { valid: false, error: 'Latitude is required and must be a valid decimal number.' };
  }
  if (num < -90 || num > 90) {
    return { valid: false, error: 'Latitude must be between -90 and 90 degrees.' };
  }
  return { valid: true, value: num };
}

export function validateLongitude(raw: string | number | null | undefined): ValidationResult<number> {
  const num = parseCoordinateNumber(raw);
  if (num === null) {
    return { valid: false, error: 'Longitude is required and must be a valid decimal number.' };
  }
  if (num < -180 || num > 180) {
    return { valid: false, error: 'Longitude must be between -180 and 180 degrees.' };
  }
  return { valid: true, error: undefined, value: num };
}

export function isValidGeo(geo: unknown): geo is GeoLocation {
  if (!geo || typeof geo !== 'object') return false;
  const g = geo as Partial<GeoLocation>;
  return (
    typeof g.latitude === 'number' &&
    Number.isFinite(g.latitude) &&
    g.latitude >= -90 &&
    g.latitude <= 90 &&
    typeof g.longitude === 'number' &&
    Number.isFinite(g.longitude) &&
    g.longitude >= -180 &&
    g.longitude <= 180
  );
}

export function isValidGeoExtent(extent: unknown): extent is GeoExtent {
  if (!extent || typeof extent !== 'object') return false;
  const e = extent as Partial<GeoExtent>;
  return (
    typeof e.north === 'number' &&
    typeof e.south === 'number' &&
    typeof e.east === 'number' &&
    typeof e.west === 'number' &&
    Number.isFinite(e.north) &&
    Number.isFinite(e.south) &&
    Number.isFinite(e.east) &&
    Number.isFinite(e.west) &&
    e.north >= -90 &&
    e.north <= 90 &&
    e.south >= -90 &&
    e.south <= 90 &&
    e.east >= -180 &&
    e.east <= 180 &&
    e.west >= -180 &&
    e.west <= 180 &&
    e.north > e.south &&
    e.east > e.west
  );
}

export function validateGeoInput(
  latRaw: string,
  lonRaw: string,
  options?: {
    depthRaw?: string;
    altitudeRaw?: string;
    recordedAtRaw?: string;
    source?: GeoSource;
  }
): GeoInputValidation {
  const errors: GeoInputValidation['errors'] = {};
  const latRes = validateLatitude(latRaw);
  const lonRes = validateLongitude(lonRaw);

  if (!latRes.valid) errors.latitude = latRes.error;
  if (!lonRes.valid) errors.longitude = lonRes.error;

  let depthM: number | undefined;
  if (options?.depthRaw && options.depthRaw.trim() !== '') {
    const d = parseCoordinateNumber(options.depthRaw);
    if (d === null || d < 0) {
      errors.depthM = 'Depth must be a non-negative number in meters.';
    } else {
      depthM = d;
    }
  }

  let altitudeM: number | undefined;
  if (options?.altitudeRaw && options.altitudeRaw.trim() !== '') {
    const a = parseCoordinateNumber(options.altitudeRaw);
    if (a === null) {
      errors.altitudeM = 'Altitude must be a valid number in meters.';
    } else {
      altitudeM = a;
    }
  }

  let recordedAt: string | undefined;
  if (options?.recordedAtRaw && options.recordedAtRaw.trim() !== '') {
    const parsed = new Date(options.recordedAtRaw.trim());
    if (Number.isNaN(parsed.getTime())) {
      errors.recordedAt = 'Timestamp must be a valid date/time.';
    } else {
      recordedAt = parsed.toISOString();
    }
  }

  if (
    Object.keys(errors).length > 0 ||
    latRes.value === undefined ||
    lonRes.value === undefined
  ) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: {},
    geo: {
      latitude: latRes.value,
      longitude: lonRes.value,
      ...(depthM !== undefined ? { depthM } : {}),
      ...(altitudeM !== undefined ? { altitudeM } : {}),
      ...(recordedAt !== undefined ? { recordedAt } : {}),
      source: options?.source || 'manual',
    },
  };
}

export function validateGeoExtentInput(
  northRaw: string,
  southRaw: string,
  eastRaw: string,
  westRaw: string
): ValidationResult<GeoExtent> {
  const n = validateLatitude(northRaw);
  if (!n.valid) return { valid: false, error: `North: ${n.error}` };
  const s = validateLatitude(southRaw);
  if (!s.valid) return { valid: false, error: `South: ${s.error}` };
  const e = validateLongitude(eastRaw);
  if (!e.valid) return { valid: false, error: `East: ${e.error}` };
  const w = validateLongitude(westRaw);
  if (!w.valid) return { valid: false, error: `West: ${w.error}` };

  if (n.value! <= s.value!) {
    return { valid: false, error: 'North latitude must be greater than South latitude.' };
  }
  if (e.value! <= w.value!) {
    return { valid: false, error: 'East longitude must be greater than West longitude (anti-meridian extents are not supported).' };
  }

  return {
    valid: true,
    value: { north: n.value!, south: s.value!, east: e.value!, west: w.value! },
  };
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

export function decimalToDMS(value: number, isLatitude: boolean): string {
  const abs = Math.abs(value);
  // Round in hundredths of a second so carry-over never produces 60.00" or 60'
  const totalCentiseconds = Math.round(abs * 360000);
  const degrees = Math.floor(totalCentiseconds / 360000);
  const remAfterDeg = totalCentiseconds - degrees * 360000;
  const minutes = Math.floor(remAfterDeg / 6000);
  const seconds = (remAfterDeg - minutes * 6000) / 100;
  const hemi = isLatitude ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
  return `${degrees}° ${String(minutes).padStart(2, '0')}' ${seconds.toFixed(2).padStart(5, '0')}" ${hemi}`;
}

export function formatCoordinate(
  value: number,
  isLatitude: boolean,
  format: CoordinateFormat = 'dd',
  precision = 6
): string {
  if (!Number.isFinite(value)) return '—';
  if (format === 'dms') return decimalToDMS(value, isLatitude);
  return `${value.toFixed(precision)}°`;
}

export function formatLatLon(
  coord: { latitude: number; longitude: number },
  format: CoordinateFormat = 'dd',
  precision = 5
): string {
  if (format === 'dms') {
    return `${decimalToDMS(coord.latitude, true)}, ${decimalToDMS(coord.longitude, false)}`;
  }
  return `${coord.latitude.toFixed(precision)}, ${coord.longitude.toFixed(precision)}`;
}

export function formatGeoSource(source: GeoSource): string {
  switch (source) {
    case 'exif':
      return 'EXIF GPS';
    case 'csv':
      return 'CSV Import';
    case 'batch-default':
      return 'Batch Default';
    case 'manual':
    default:
      return 'Manual';
  }
}

/**
 * Converts an ISO timestamp to the format accepted by <input type="datetime-local">
 */
export function isoToDateTimeLocal(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

// ---------------------------------------------------------------------------
// Approximate Detection Placement
// ---------------------------------------------------------------------------

/**
 * Converts a normalized detection bounding box center (0..1) into an APPROXIMATE
 * latitude/longitude using linear interpolation over `extent`.
 *
 * LIMITATION: Assumes a strictly north-up, flat, rectified image where:
 *   - normalized x runs linearly from west (0) to east (1)
 *   - normalized y runs linearly from north (0) to south (1)
 * Real side-scan sonar waterfall imagery is NOT a simple linear geographic mapping:
 * slant-range distortion across the swath, water-column nadir gaps, layover,
 * towfish layback, and vessel heading/speed changes introduce significant error.
 * Always label outputs from this function as APPROXIMATE.
 */
export function interpolateDetectionCoordinate(
  bbox: BoundingBox,
  extent: GeoExtent
): { latitude: number; longitude: number } {
  const cx = Math.max(0, Math.min(1, (bbox.x_min + bbox.x_max) / 2));
  const cy = Math.max(0, Math.min(1, (bbox.y_min + bbox.y_max) / 2));

  const longitude = extent.west + cx * (extent.east - extent.west);
  const latitude = extent.north - cy * (extent.north - extent.south);

  return { latitude, longitude };
}

// ---------------------------------------------------------------------------
// CSV Parsing & Matching for Bulk Location Import
// ---------------------------------------------------------------------------

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeFilenameKey(name: string): string {
  return name.trim().replace(/\\/g, '/').toLowerCase();
}

function getBaseFilename(pathLike: string): string {
  const normalized = normalizeFilenameKey(pathLike);
  const parts = normalized.split('/');
  return parts[parts.length - 1] || normalized;
}

export function parseGeoCsv(csvText: string): GeoCsvParseResult {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    return { rows: [], errors: ['CSV file is empty.'] };
  }

  const headerCells = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

  const findCol = (aliases: string[]) => headerCells.findIndex((h) => aliases.includes(h));

  const filenameIdx = findCol(['filename', 'file', 'imagename', 'image', 'name', 'path']);
  const latIdx = findCol(['latitude', 'lat']);
  const lonIdx = findCol(['longitude', 'lon', 'lng', 'long']);
  const depthIdx = findCol(['depth', 'depthm', 'depthmeters']);
  const altIdx = findCol(['altitude', 'altitudem', 'alt']);
  const timeIdx = findCol(['timestamp', 'recordedat', 'datetime', 'time', 'date']);

  if (filenameIdx === -1 || latIdx === -1 || lonIdx === -1) {
    return {
      rows: [],
      errors: ['CSV header must include filename, latitude, and longitude columns.'],
    };
  }

  const rows: GeoCsvRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]);
    const filename = (cells[filenameIdx] || '').trim();
    if (!filename) {
      errors.push(`Row ${i + 1}: missing filename.`);
      continue;
    }

    const validation = validateGeoInput(cells[latIdx] || '', cells[lonIdx] || '', {
      depthRaw: depthIdx !== -1 ? cells[depthIdx] : undefined,
      altitudeRaw: altIdx !== -1 ? cells[altIdx] : undefined,
      recordedAtRaw: timeIdx !== -1 ? cells[timeIdx] : undefined,
      source: 'csv',
    });

    if (!validation.valid || !validation.geo) {
      const msg = Object.values(validation.errors).filter(Boolean).join(' ');
      errors.push(`Row ${i + 1} (${filename}): ${msg}`);
      continue;
    }

    rows.push({ filename, geo: validation.geo });
  }

  return { rows, errors };
}

export function matchGeoCsvToFiles(
  rows: GeoCsvRow[],
  files: Array<{ fileName: string; relativePath?: string }>
): GeoCsvMatchResult {
  const byFullPath = new Map<string, GeoLocation>();
  const byBaseName = new Map<string, GeoLocation>();

  for (const row of rows) {
    const fullKey = normalizeFilenameKey(row.filename);
    const baseKey = getBaseFilename(row.filename);
    byFullPath.set(fullKey, row.geo);
    if (!byBaseName.has(baseKey)) {
      byBaseName.set(baseKey, row.geo);
    }
  }

  const matched = new Map<string, GeoLocation>();
  const usedKeys = new Set<string>();
  const unmatchedFilenames: string[] = [];

  for (const f of files) {
    const relKey = f.relativePath ? normalizeFilenameKey(f.relativePath) : '';
    const baseKey = getBaseFilename(f.fileName);

    let hit: GeoLocation | undefined;
    let usedKey: string | undefined;

    if (relKey && byFullPath.has(relKey)) {
      hit = byFullPath.get(relKey);
      usedKey = relKey;
    } else if (byBaseName.has(baseKey)) {
      hit = byBaseName.get(baseKey);
      usedKey = baseKey;
    }

    if (hit) {
      matched.set(f.relativePath || f.fileName, hit);
      if (usedKey) usedKeys.add(usedKey);
    } else {
      unmatchedFilenames.push(f.fileName);
    }
  }

  let unusedCsvCount = 0;
  for (const row of rows) {
    const fullKey = normalizeFilenameKey(row.filename);
    const baseKey = getBaseFilename(row.filename);
    if (!usedKeys.has(fullKey) && !usedKeys.has(baseKey)) {
      unusedCsvCount++;
    }
  }

  return {
    matched,
    matchedCount: matched.size,
    unmatchedCount: unmatchedFilenames.length,
    unmatchedFilenames,
    unusedCsvCount,
  };
}

// ---------------------------------------------------------------------------
// Best-Effort EXIF GPS Extraction (JPEG APP1 & TIFF, pure DataView)
// ---------------------------------------------------------------------------

function readAscii(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length && offset + i < view.byteLength; i++) {
    const code = view.getUint8(offset + i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out;
}

function readRational(view: DataView, offset: number, littleEndian: boolean): number | null {
  if (offset + 8 > view.byteLength) return null;
  const num = view.getUint32(offset, littleEndian);
  const den = view.getUint32(offset + 4, littleEndian);
  if (den === 0) return null;
  return num / den;
}

function parseDmsTriplet(view: DataView, offset: number, littleEndian: boolean): number | null {
  const deg = readRational(view, offset, littleEndian);
  const min = readRational(view, offset + 8, littleEndian);
  const sec = readRational(view, offset + 16, littleEndian);
  if (deg === null || min === null || sec === null) return null;
  return deg + min / 60 + sec / 3600;
}

function parseExifDateTime(raw: string): string | undefined {
  // EXIF format is typically "YYYY:MM:DD HH:MM:SS"
  const m = raw.trim().match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (!m) return undefined;
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

function parseTiffExif(view: DataView, tiffStart: number): GeoLocation | null {
  if (tiffStart + 8 > view.byteLength) return null;
  const endianTag = view.getUint16(tiffStart, false);
  const littleEndian = endianTag === 0x4949;
  if (!littleEndian && endianTag !== 0x4d4d) return null;
  if (view.getUint16(tiffStart + 2, littleEndian) !== 42) return null;

  const ifd0Offset = view.getUint32(tiffStart + 4, littleEndian);
  const ifd0Start = tiffStart + ifd0Offset;
  if (ifd0Start + 2 > view.byteLength) return null;

  const entryCount = view.getUint16(ifd0Start, littleEndian);
  let gpsIfdOffset: number | null = null;
  let exifIfdOffset: number | null = null;
  let dateTimeStr: string | undefined;

  for (let i = 0; i < entryCount; i++) {
    const entryStart = ifd0Start + 2 + i * 12;
    if (entryStart + 12 > view.byteLength) break;
    const tag = view.getUint16(entryStart, littleEndian);
    const type = view.getUint16(entryStart + 2, littleEndian);
    const count = view.getUint32(entryStart + 4, littleEndian);
    if (tag === 0x8825) {
      gpsIfdOffset = view.getUint32(entryStart + 8, littleEndian);
    } else if (tag === 0x8769) {
      exifIfdOffset = view.getUint32(entryStart + 8, littleEndian);
    } else if (tag === 0x0132 && type === 2 && count > 0) {
      const strOffset = count <= 4 ? entryStart + 8 : tiffStart + view.getUint32(entryStart + 8, littleEndian);
      dateTimeStr = parseExifDateTime(readAscii(view, strOffset, count));
    }
  }

  if (gpsIfdOffset === null) return null;

  const gpsStart = tiffStart + gpsIfdOffset;
  if (gpsStart + 2 > view.byteLength) return null;

  const gpsCount = view.getUint16(gpsStart, littleEndian);
  let latRef = 'N';
  let lonRef = 'E';
  let latVal: number | null = null;
  let lonVal: number | null = null;
  let altVal: number | undefined;
  let altRef = 0;

  for (let i = 0; i < gpsCount; i++) {
    const entryStart = gpsStart + 2 + i * 12;
    if (entryStart + 12 > view.byteLength) break;
    const tag = view.getUint16(entryStart, littleEndian);
    const valueOffset = tiffStart + view.getUint32(entryStart + 8, littleEndian);

    if (tag === 0x0001) {
      latRef = readAscii(view, entryStart + 8, 2).toUpperCase() || 'N';
    } else if (tag === 0x0002) {
      latVal = parseDmsTriplet(view, valueOffset, littleEndian);
    } else if (tag === 0x0003) {
      lonRef = readAscii(view, entryStart + 8, 2).toUpperCase() || 'E';
    } else if (tag === 0x0004) {
      lonVal = parseDmsTriplet(view, valueOffset, littleEndian);
    } else if (tag === 0x0005) {
      altRef = view.getUint8(entryStart + 8);
    } else if (tag === 0x0006) {
      const alt = readRational(view, valueOffset, littleEndian);
      if (alt !== null) altVal = altRef === 1 ? -alt : alt;
    }
  }

  if (latVal === null || lonVal === null) return null;

  const latitude = latRef.startsWith('S') ? -latVal : latVal;
  const longitude = lonRef.startsWith('W') ? -lonVal : lonVal;
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null;

  // Optionally read DateTimeOriginal from ExifIFD
  if (!dateTimeStr && exifIfdOffset !== null) {
    const exStart = tiffStart + exifIfdOffset;
    if (exStart + 2 <= view.byteLength) {
      const exCount = view.getUint16(exStart, littleEndian);
      for (let i = 0; i < exCount; i++) {
        const es = exStart + 2 + i * 12;
        if (es + 12 > view.byteLength) break;
        const tag = view.getUint16(es, littleEndian);
        const type = view.getUint16(es + 2, littleEndian);
        const count = view.getUint32(es + 4, littleEndian);
        if (tag === 0x9003 && type === 2 && count > 0) {
          const strOffset = count <= 4 ? es + 8 : tiffStart + view.getUint32(es + 8, littleEndian);
          dateTimeStr = parseExifDateTime(readAscii(view, strOffset, count));
          break;
        }
      }
    }
  }

  return {
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
    ...(altVal !== undefined ? { altitudeM: Number(altVal.toFixed(2)) } : {}),
    ...(dateTimeStr ? { recordedAt: dateTimeStr } : {}),
    source: 'exif',
  };
}

export function extractExifGpsFromArrayBuffer(buffer: ArrayBuffer): GeoLocation | null {
  try {
    if (buffer.byteLength < 12) return null;
    const view = new DataView(buffer);

    // Classic TIFF header ("II*\0" or "MM\0*")
    const first2 = view.getUint16(0, false);
    if (first2 === 0x4949 || first2 === 0x4d4d) {
      return parseTiffExif(view, 0);
    }

    // JPEG SOI marker (0xFFD8)
    if (first2 !== 0xffd8) return null;

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      if (marker === 0xffda || marker === 0xffd9) break; // SOS or EOI
      if ((marker & 0xff00) !== 0xff00) break;
      const segLength = view.getUint16(offset + 2, false);
      if (segLength < 2) break;

      if (marker === 0xffe1 && segLength >= 8) {
        const exifHeader = readAscii(view, offset + 4, 6);
        if (exifHeader === 'Exif') {
          return parseTiffExif(view, offset + 10);
        }
      }
      offset += 2 + segLength;
    }
    return null;
  } catch {
    return null;
  }
}

export async function extractExifGpsFromFile(file: File): Promise<GeoLocation | null> {
  try {
    const buffer = await file.arrayBuffer();
    return extractExifGpsFromArrayBuffer(buffer);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// GeoJSON & KML Builders (pure functions, unit-testable)
// ---------------------------------------------------------------------------

export interface GeoExportOptions {
  includeApproximateDetections?: boolean;
}

export interface GeoJsonFeature {
  type: 'Feature';
  geometry: {
    type: 'Point';
    coordinates: [number, number] | [number, number, number]; // [longitude, latitude, alt?]
  };
  properties: Record<string, string | number | boolean | null>;
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  metadata: {
    generator: string;
    generatedAt: string;
    includesApproximateDetections: boolean;
    note: string;
  };
  features: GeoJsonFeature[];
}

export function buildGeoJSON(
  analyses: SonarAnalysisResult[],
  options?: GeoExportOptions
): GeoJsonFeatureCollection {
  const includeApprox = Boolean(options?.includeApproximateDetections);
  const features: GeoJsonFeature[] = [];

  for (const a of analyses) {
    if (isValidGeo(a.geo)) {
      const coords: [number, number] | [number, number, number] =
        a.geo.altitudeM !== undefined
          ? [a.geo.longitude, a.geo.latitude, a.geo.altitudeM]
          : [a.geo.longitude, a.geo.latitude];

      features.push({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: coords,
        },
        properties: {
          featureType: 'analysis',
          analysisId: a.id,
          imageName: a.image_name,
          relativePath: a.relative_path || a.image_name,
          classification: a.overall_classification,
          manMadeConfidence: a.overall_man_made_confidence,
          totalDetections: a.total_detected_objects,
          humanVerificationRequired: a.human_verification_required,
          geoSource: a.geo.source,
          depthM: a.geo.depthM ?? null,
          recordedAt: a.geo.recordedAt || a.timestamp,
          modelUsed: a.model_used,
          approximate: false,
          summary: a.image_summary,
        },
      });
    }

    if (includeApprox && isValidGeoExtent(a.geoExtent)) {
      for (const det of a.detections) {
        if (!det.bounding_box) continue;
        const pos = interpolateDetectionCoordinate(det.bounding_box, a.geoExtent);
        features.push({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: [Number(pos.longitude.toFixed(6)), Number(pos.latitude.toFixed(6))],
          },
          properties: {
            featureType: 'detection',
            analysisId: a.id,
            imageName: a.image_name,
            objectId: det.object_id,
            category: det.object_category,
            classification: det.classification,
            manMadeConfidence: det.man_made_confidence,
            humanReview: det.human_review || 'Pending',
            approximate: true,
            approximationNote: 'Linear north-up bounding box center interpolation',
            description: det.description,
          },
        });
      }
    }
  }

  return {
    type: 'FeatureCollection',
    metadata: {
      generator: 'SONAR AI',
      generatedAt: new Date().toISOString(),
      includesApproximateDetections: includeApprox,
      note: includeApprox
        ? APPROXIMATE_GEO_LIMITATION
        : 'Coordinates follow GeoJSON RFC 7946 [longitude, latitude] ordering.',
    },
    features,
  };
}

function escapeXml(value: string | number | boolean | null | undefined): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function kmlStyleIdForClassification(classification: string): string {
  const lower = classification.toLowerCase();
  if (lower.includes('man-made')) return 'sonar-manmade';
  if (lower.includes('natural')) return 'sonar-natural';
  return 'sonar-unknown';
}

export function buildKML(
  analyses: SonarAnalysisResult[],
  options?: GeoExportOptions
): string {
  const includeApprox = Boolean(options?.includeApproximateDetections);
  const placemarks: string[] = [];

  for (const a of analyses) {
    if (isValidGeo(a.geo)) {
      const alt = a.geo.altitudeM ?? 0;
      const styleId = kmlStyleIdForClassification(a.overall_classification);
      const desc = [
        `Analysis ID: ${a.id}`,
        `Classification: ${a.overall_classification}`,
        `Man-Made Confidence: ${a.overall_man_made_confidence}%`,
        `Detections: ${a.total_detected_objects}`,
        `Source: ${formatGeoSource(a.geo.source)}`,
        a.geo.depthM !== undefined ? `Depth: ${a.geo.depthM} m` : '',
        `Recorded: ${a.geo.recordedAt || a.timestamp}`,
        `Summary: ${a.image_summary}`,
      ]
        .filter(Boolean)
        .join('\n');

      placemarks.push(`    <Placemark>
      <name>${escapeXml(a.image_name)}</name>
      <description>${escapeXml(desc)}</description>
      <styleUrl>#${styleId}</styleUrl>
      <ExtendedData>
        <Data name="analysisId"><value>${escapeXml(a.id)}</value></Data>
        <Data name="classification"><value>${escapeXml(a.overall_classification)}</value></Data>
        <Data name="confidence"><value>${escapeXml(a.overall_man_made_confidence)}</value></Data>
        <Data name="geoSource"><value>${escapeXml(a.geo.source)}</value></Data>
        <Data name="approximate"><value>false</value></Data>
      </ExtendedData>
      <Point>
        <coordinates>${a.geo.longitude},${a.geo.latitude},${alt}</coordinates>
      </Point>
    </Placemark>`);
    }

    if (includeApprox && isValidGeoExtent(a.geoExtent)) {
      for (const det of a.detections) {
        if (!det.bounding_box) continue;
        const pos = interpolateDetectionCoordinate(det.bounding_box, a.geoExtent);
        const styleId = kmlStyleIdForClassification(det.classification);
        const desc = [
          `APPROXIMATE LOCATION (linear north-up interpolation)`,
          `Source Scan: ${a.image_name} (${a.id})`,
          `Target #${det.object_id}: ${det.object_category}`,
          `Classification: ${det.classification}`,
          `Man-Made Confidence: ${det.man_made_confidence}%`,
          `Human Review: ${det.human_review || 'Pending'}`,
          `Description: ${det.description}`,
        ].join('\n');

        placemarks.push(`    <Placemark>
      <name>${escapeXml(`[Approx] ${det.object_category} (${a.image_name})`)}</name>
      <description>${escapeXml(desc)}</description>
      <styleUrl>#${styleId}</styleUrl>
      <ExtendedData>
        <Data name="analysisId"><value>${escapeXml(a.id)}</value></Data>
        <Data name="objectId"><value>${escapeXml(det.object_id)}</value></Data>
        <Data name="classification"><value>${escapeXml(det.classification)}</value></Data>
        <Data name="confidence"><value>${escapeXml(det.man_made_confidence)}</value></Data>
        <Data name="approximate"><value>true</value></Data>
      </ExtendedData>
      <Point>
        <coordinates>${pos.longitude.toFixed(6)},${pos.latitude.toFixed(6)},0</coordinates>
      </Point>
    </Placemark>`);
      }
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>SONAR AI Geo-Referenced Detections</name>
    <description>${escapeXml(
      includeApprox
        ? `Includes approximate detection positions. ${APPROXIMATE_GEO_LIMITATION}`
        : 'Side-Scan Sonar analysis locations exported from SONAR AI.'
    )}</description>
    <Style id="sonar-manmade">
      <IconStyle>
        <color>ff4444ef</color>
        <scale>1.1</scale>
      </IconStyle>
    </Style>
    <Style id="sonar-natural">
      <IconStyle>
        <color>ff5ec522</color>
        <scale>1.0</scale>
      </IconStyle>
    </Style>
    <Style id="sonar-unknown">
      <IconStyle>
        <color>ff0b9ef5</color>
        <scale>1.0</scale>
      </IconStyle>
    </Style>
${placemarks.join('\n')}
  </Document>
</kml>`;
}

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAnalysesToGeoJSON(
  analyses: SonarAnalysisResult[],
  baseName = 'SONAR_AI_Locations',
  options?: GeoExportOptions
): number {
  const fc = buildGeoJSON(analyses, options);
  const safeName = baseName.replace(/[^a-zA-Z0-9_-]/g, '_');
  downloadTextFile(
    JSON.stringify(fc, null, 2),
    `${safeName}_${Date.now()}.geojson`,
    'application/geo+json;charset=utf-8;'
  );
  return fc.features.length;
}

export function exportAnalysesToKML(
  analyses: SonarAnalysisResult[],
  baseName = 'SONAR_AI_Locations',
  options?: GeoExportOptions
): number {
  const kml = buildKML(analyses, options);
  const count = (kml.match(/<Placemark>/g) || []).length;
  const safeName = baseName.replace(/[^a-zA-Z0-9_-]/g, '_');
  downloadTextFile(
    kml,
    `${safeName}_${Date.now()}.kml`,
    'application/vnd.google-earth.kml+xml;charset=utf-8;'
  );
  return count;
}

/**
 * Safely normalizes a history array read from localStorage so older records
 * without geo/geoExtent load cleanly and invalid geo objects are stripped.
 */
export function sanitizeHistoryGeoFields(rawHistory: unknown): SonarAnalysisResult[] {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .filter((item): item is SonarAnalysisResult => Boolean(item && typeof item === 'object' && 'id' in item))
    .map((item) => {
      const next: SonarAnalysisResult = { ...item };
      if (next.geo !== undefined && !isValidGeo(next.geo)) {
        delete next.geo;
      }
      if (next.geoExtent !== undefined && !isValidGeoExtent(next.geoExtent)) {
        delete next.geoExtent;
      }
      return next;
    });
}
