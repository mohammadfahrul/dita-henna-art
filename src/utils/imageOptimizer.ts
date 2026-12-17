/**
 * Standalone Client-Side Image Compression & Optimization Utility
 * - Multi-pass adaptive compression targeting <= 300 KB
 * - WebP primary output with Safari/iOS Canvas PNG bug guard
 * - Pure JPEG preservation for .jpg/.jpeg & forceJpeg mode
 * - Lazy-loaded HEIC/HEIF conversion (iPhone camera support)
 * - EXIF orientation support via createImageBitmap + HTMLImageElement fallback
 * - GPU-accelerated Canvas 2D (desynchronized: true) + strict memory leak guard
 */

export interface OptimizeImageOptions {
  /** Force output format to pure JPEG (image/jpeg) regardless of input */
  forceJpeg?: boolean;
  /** Target maximum file size in bytes (default: 300 * 1024 = 300 KB) */
  maxBytes?: number;
}

interface CompressionPass {
  maxEdge: number;
  quality: number;
}

const DEFAULT_MAX_BYTES = 300 * 1024; // 300 KB

const ADAPTIVE_PASSES: readonly CompressionPass[] = [
  { maxEdge: 1280, quality: 0.75 },
  { maxEdge: 1080, quality: 0.65 },
  { maxEdge: 900, quality: 0.55 },
  { maxEdge: 750, quality: 0.45 },
  { maxEdge: 640, quality: 0.38 },
  { maxEdge: 540, quality: 0.32 },
  { maxEdge: 480, quality: 0.28 },
];

type DecodedImageSource =
  | { kind: 'bitmap'; source: ImageBitmap; width: number; height: number }
  | { kind: 'element'; source: HTMLImageElement; width: number; height: number };

function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] ?? '' : '';
}

function replaceFileExtension(filename: string, newExt: 'webp' | 'jpg'): string {
  const lastDot = filename.lastIndexOf('.');
  const baseName = lastDot > 0 ? filename.slice(0, lastDot) : filename;
  return `${baseName}.${newExt}`;
}

function isHeicOrHeif(file: File): boolean {
  const ext = getFileExtension(file.name);
  const type = file.type.toLowerCase();
  return (
    ext === 'heic' ||
    ext === 'heif' ||
    type === 'image/heic' ||
    type === 'image/heif' ||
    type === 'image/heic-sequence' ||
    type === 'image/heif-sequence'
  );
}

function isJpegFile(file: File): boolean {
  const ext = getFileExtension(file.name);
  const type = file.type.toLowerCase();
  return ext === 'jpg' || ext === 'jpeg' || type === 'image/jpeg';
}

function isWebpFile(file: File): boolean {
  const ext = getFileExtension(file.name);
  const type = file.type.toLowerCase();
  return ext === 'webp' || type === 'image/webp';
}

/**
 * Lazy-load `heic2any` only when a HEIC/HEIF file is encountered.
 */
async function convertHeicToJpegBlob(file: File): Promise<Blob> {
  const heicPkg = 'heic2any';
  const mod: any = await import(/* @vite-ignore */ heicPkg);
  const heic2any = mod.default ?? mod;
  const converted = await heic2any({
    blob: file,
    toType: 'image/jpeg',
    quality: 0.9,
  });
  return Array.isArray(converted) ? converted[0] : converted;
}

/**
 * Decode image off-main-thread with EXIF orientation support via createImageBitmap,
 * falling back to HTMLImageElement if unsupported.
 */
async function decodeImage(blob: Blob): Promise<DecodedImageSource> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob, {
        imageOrientation: 'from-image',
      } as ImageBitmapOptions);
      return {
        kind: 'bitmap',
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
      };
    } catch {
      // Fallback for browsers that reject ImageBitmapOptions or certain blobs
      try {
        const bitmap = await createImageBitmap(blob);
        return {
          kind: 'bitmap',
          source: bitmap,
          width: bitmap.width,
          height: bitmap.height,
        };
      } catch {
        // Proceed to HTMLImageElement fallback
      }
    }
  }

  return new Promise<DecodedImageSource>((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({
        kind: 'element',
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal mendekode gambar. Pastikan berkas tidak rusak.'));
    };
    img.src = url;
  });
}

function releaseDecodedImage(decoded: DecodedImageSource): void {
  if (decoded.kind === 'bitmap' && typeof decoded.source.close === 'function') {
    decoded.source.close();
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Render scaled image onto GPU-accelerated Canvas 2D and encode to WebP/JPEG.
 * Guards against Safari/iOS silent PNG fallback and cleans up canvas RAM immediately.
 */
async function renderPassToBlob(
  decoded: DecodedImageSource,
  maxEdge: number,
  quality: number,
  targetMime: 'image/webp' | 'image/jpeg'
): Promise<{ blob: Blob; mimeType: 'image/webp' | 'image/jpeg' }> {
  let targetWidth = decoded.width;
  let targetHeight = decoded.height;

  if (targetWidth > maxEdge || targetHeight > maxEdge) {
    if (targetWidth >= targetHeight) {
      targetHeight = Math.max(1, Math.round((targetHeight * maxEdge) / targetWidth));
      targetWidth = maxEdge;
    } else {
      targetWidth = Math.max(1, Math.round((targetWidth * maxEdge) / targetHeight));
      targetHeight = maxEdge;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  try {
    const ctx =
      canvas.getContext('2d', { alpha: false, desynchronized: true }) ||
      canvas.getContext('2d', { alpha: false }) ||
      canvas.getContext('2d');

    if (!ctx) {
      throw new Error('Canvas 2D context tidak tersedia.');
    }

    // Fill solid white background so transparent PNG/WebP never turns black
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(decoded.source, 0, 0, targetWidth, targetHeight);

    let usedMime: 'image/webp' | 'image/jpeg' = targetMime;
    let blob = await canvasToBlob(canvas, usedMime, quality);

    // Safari/iOS Canvas bug guard: if WebP was requested but browser returned PNG or null,
    // immediately re-encode as pure JPEG.
    if (!blob || blob.type === 'image/png' || (usedMime === 'image/webp' && blob.type !== 'image/webp')) {
      usedMime = 'image/jpeg';
      blob = await canvasToBlob(canvas, 'image/jpeg', quality);
    }

    if (!blob || blob.type === 'image/png') {
      throw new Error('Browser gagal mengekspor gambar ke format terkompresi.');
    }

    return { blob, mimeType: usedMime };
  } finally {
    // Memory Leak Guard: free GPU/RAM canvas buffer immediately
    canvas.width = 0;
    canvas.height = 0;
  }
}

/**
 * Compress and optimize a single image File to <= maxBytes (default 300 KB).
 */
export async function optimizeImage(
  file: File,
  options?: OptimizeImageOptions
): Promise<File> {
  const maxBytes = options?.maxBytes ?? DEFAULT_MAX_BYTES;
  const forceJpeg = options?.forceJpeg ?? false;
  const keepJpeg = forceJpeg || isJpegFile(file);

  // Bypass: if already <= maxBytes and already JPEG/WebP (respecting forceJpeg / .jpg rule)
  if (file.size <= maxBytes) {
    if (keepJpeg && isJpegFile(file)) {
      return file;
    }
    if (!keepJpeg && (isWebpFile(file) || isJpegFile(file))) {
      return file;
    }
  }

  // Convert iPhone HEIC/HEIF lazily before decoding
  const sourceBlob: Blob = isHeicOrHeif(file)
    ? await convertHeicToJpegBlob(file)
    : file;

  const decoded = await decodeImage(sourceBlob);
  const preferredMime: 'image/webp' | 'image/jpeg' = keepJpeg ? 'image/jpeg' : 'image/webp';

  try {
    let bestResult: { blob: Blob; mimeType: 'image/webp' | 'image/jpeg' } | null = null;

    for (const pass of ADAPTIVE_PASSES) {
      const result = await renderPassToBlob(
        decoded,
        pass.maxEdge,
        pass.quality,
        preferredMime
      );
      bestResult = result;

      if (result.blob.size <= maxBytes) {
        break;
      }
    }

    if (!bestResult) {
      return file;
    }

    const outExt = bestResult.mimeType === 'image/webp' ? 'webp' : 'jpg';
    const outName = replaceFileExtension(file.name, outExt);

    return new File([bestResult.blob], outName, {
      type: bestResult.mimeType,
      lastModified: Date.now(),
    });
  } finally {
    releaseDecodedImage(decoded);
  }
}

/**
 * Optimize multiple image files sequentially to keep mobile RAM usage low.
 */
export async function optimizeImages(
  files: File[],
  options?: OptimizeImageOptions
): Promise<File[]> {
  const results: File[] = [];
  for (const file of files) {
    results.push(await optimizeImage(file, options));
  }
  return results;
}

/**
 * Extract image File objects from a paste event's Clipboard DataTransfer.
 */
export function extractImageFilesFromClipboard(
  clipboardData: DataTransfer | null
): File[] {
  if (!clipboardData) return [];

  const extracted: File[] = [];

  if (clipboardData.items && clipboardData.items.length > 0) {
    for (let i = 0; i < clipboardData.items.length; i++) {
      const item = clipboardData.items[i];
      if (item && item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) extracted.push(file);
      }
    }
  }

  if (extracted.length === 0 && clipboardData.files && clipboardData.files.length > 0) {
    for (let i = 0; i < clipboardData.files.length; i++) {
      const file = clipboardData.files[i];
      if (file && file.type.startsWith('image/')) {
        extracted.push(file);
      }
    }
  }

  return extracted;
}
