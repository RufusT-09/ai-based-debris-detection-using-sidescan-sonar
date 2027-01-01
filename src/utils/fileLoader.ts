import { SonarAnalysisResult } from '../types/sonar';

export interface DiscoveredFile {
  file: File;
  relativePath: string;
}

const SUPPORTED_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.tif',
  '.tiff',
]);

const SUPPORTED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/tiff',
]);

export function isSupportedSonarFile(file: File): boolean {
  if (file.name.startsWith('.') || file.name.startsWith('__MACOSX')) {
    return false;
  }
  const lower = file.name.toLowerCase();
  const dotIdx = lower.lastIndexOf('.');
  const ext = dotIdx >= 0 ? lower.slice(dotIdx) : '';
  return SUPPORTED_EXTENSIONS.has(ext) || SUPPORTED_MIME_TYPES.has(file.type.toLowerCase());
}

export function inferMimeType(file: File): string {
  if (file.type && SUPPORTED_MIME_TYPES.has(file.type.toLowerCase())) {
    return file.type.toLowerCase() === 'image/jpg' ? 'image/jpeg' : file.type.toLowerCase();
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.tif') || lower.endsWith('.tiff')) return 'image/tiff';
  return 'image/jpeg';
}

/**
 * Computes peak man-made confidence for ranking images in bulk folders.
 * Uses the highest score among overall_man_made_confidence and detections
 * classified as "Man-Made".
 */
export function computePeakManMadeConfidence(result: SonarAnalysisResult): number {
  const manMadeScores = result.detections
    .filter((d) => {
      const effective =
        d.human_review === 'Confirmed Man-Made'
          ? 'Man-Made'
          : d.human_review === 'Confirmed Natural'
          ? 'Natural'
          : d.human_review === 'Uncertain'
          ? 'Unknown'
          : d.classification;
      return effective === 'Man-Made';
    })
    .map((d) => d.man_made_confidence);

  return Math.max(
    0,
    Math.min(100, Math.round(Math.max(result.overall_man_made_confidence || 0, ...manMadeScores)))
  );
}

/**
 * Reads a dropped DataTransfer recursively, preserving relative folder paths.
 * Falls back to dataTransfer.files when webkitGetAsEntry is unavailable.
 */
export async function extractFilesFromDataTransfer(
  dataTransfer: DataTransfer
): Promise<DiscoveredFile[]> {
  const results: DiscoveredFile[] = [];

  const readEntry = async (entry: any, prefix: string): Promise<void> => {
    if (!entry) return;
    if (entry.isFile) {
      await new Promise<void>((resolve) => {
        entry.file(
          (file: File) => {
            const relativePath = prefix ? `${prefix}/${file.name}` : file.name;
            results.push({ file, relativePath });
            resolve();
          },
          () => resolve()
        );
      });
    } else if (entry.isDirectory) {
      const dirReader = entry.createReader();
      const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
      // readEntries may return chunks of <= 100 entries, so loop until empty
      let entries: any[] = [];
      do {
        entries = await new Promise<any[]>((resolve) => {
          dirReader.readEntries(
            (batch: any[]) => resolve(batch || []),
            () => resolve([])
          );
        });
        for (const child of entries) {
          await readEntry(child, nextPrefix);
        }
      } while (entries.length > 0);
    }
  };

  const items = Array.from(dataTransfer.items || []);
  const entries = items
    .map((item) => (typeof item.webkitGetAsEntry === 'function' ? item.webkitGetAsEntry() : null))
    .filter(Boolean);

  if (entries.length > 0) {
    for (const entry of entries) {
      await readEntry(entry, '');
    }
    return results;
  }

  // Fallback: flat file list
  return Array.from(dataTransfer.files || []).map((file) => ({
    file,
    relativePath: (file as any).webkitRelativePath || file.name,
  }));
}

/**
 * Converts a File object to a base64 Data URL and reads dimensions.
 * Downscales images exceeding maxDimension to accelerate bulk Gemini inference.
 * Falls back cleanly if the browser cannot decode the image format (e.g. TIFF).
 */
export async function readImageFileAsDataUrl(
  file: File,
  maxDimension = 1600
): Promise<{
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
}> {
  const mimeType = inferMimeType(file);

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error(`Failed to read file "${file.name}".`));
    reader.readAsDataURL(file);
  });

  // Skip canvas resizing for TIFF since most browsers don't decode TIFF natively
  if (mimeType === 'image/tiff') {
    return {
      dataUrl: rawDataUrl,
      mimeType,
      width: 0,
      height: 0,
    };
  }

  try {
    const decoded = await new Promise<{
      dataUrl: string;
      mimeType: string;
      width: number;
      height: number;
    }>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const naturalW = img.naturalWidth || img.width;
        const naturalH = img.naturalHeight || img.height;

        if (!naturalW || !naturalH) {
          resolve({ dataUrl: rawDataUrl, mimeType, width: 0, height: 0 });
          return;
        }

        // Only re-encode if larger than maxDimension or > 1.5MB for fast bulk transfer
        const needsResize = naturalW > maxDimension || naturalH > maxDimension;
        const needsCompress = file.size > 1.5 * 1024 * 1024;

        if (!needsResize && !needsCompress) {
          resolve({ dataUrl: rawDataUrl, mimeType, width: naturalW, height: naturalH });
          return;
        }

        const scale = needsResize ? Math.min(maxDimension / naturalW, maxDimension / naturalH) : 1;
        const targetW = Math.max(1, Math.round(naturalW * scale));
        const targetH = Math.max(1, Math.round(naturalH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ dataUrl: rawDataUrl, mimeType, width: naturalW, height: naturalH });
          return;
        }
        ctx.drawImage(img, 0, 0, targetW, targetH);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.88);
        resolve({
          dataUrl: compressedUrl,
          mimeType: 'image/jpeg',
          width: naturalW,
          height: naturalH,
        });
      };
      img.onerror = () => reject(new Error('Browser could not decode image dimensions'));
      img.src = rawDataUrl;
    });

    return decoded;
  } catch {
    return {
      dataUrl: rawDataUrl,
      mimeType,
      width: 0,
      height: 0,
    };
  }
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
