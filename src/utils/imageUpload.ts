import { optimizeImage } from '@/utils/imageOptimizer';
import { supabase, isSupabaseConfigured } from '@/services/supabase';

export const MAX_IMAGE_BYTES = 300 * 1024; // 300 KB

const SUPPORTED_IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;

export function isSupportedImageFile(file: File): boolean {
  return file.type.startsWith('image/') || SUPPORTED_IMAGE_EXT_RE.test(file.name);
}

export interface ProcessedImageResult {
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
  wasCompressed: boolean;
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (!result) {
        reject(new Error('Data gambar kosong.'));
        return;
      }
      resolve(result);
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Convert Data URL to File/Blob for Supabase Storage upload
 */
export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

/**
 * Upload data:image/... URL to Supabase Storage (same flow as Galeri Portofolio)
 * and return its public URL, falling back to the original data URL if unavailable.
 */
export async function resolveStorageImageUrl(
  imageUrl: string,
  prefix = 'portfolio',
  bucketName = 'portfolio'
): Promise<string> {
  if (!isSupabaseConfigured || !imageUrl.startsWith('data:')) {
    return imageUrl;
  }

  try {
    const blob = await dataUrlToBlob(imageUrl);
    const ext = blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg';
    const filePath = `${prefix}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(bucketName)
      .upload(filePath, blob, {
        contentType: blob.type || 'image/jpeg',
        cacheControl: '31536000',
        upsert: false,
      });

    if (!uploadError) {
      const { data: urlData } = supabase.storage.from(bucketName).getPublicUrl(filePath);
      if (urlData?.publicUrl) {
        return urlData.publicUrl;
      }
    } else {
      console.warn('Supabase storage upload warning (fallback ke dataUrl):', uploadError.message);
    }
  } catch (err) {
    console.warn('Supabase storage conversion warning:', err);
  }

  return imageUrl;
}

/**
 * Process an uploaded image file with a strict 300 KB threshold:
 * - If file.size <= 300 KB: skip automatic conversion/compression and keep original file.
 * - If file.size > 300 KB: automatically compress/convert down to <= 300 KB.
 */
export async function processImageFileWithStats(
  file: File,
  options?: { maxBytes?: number; forceJpeg?: boolean }
): Promise<ProcessedImageResult> {
  const maxBytes = options?.maxBytes ?? MAX_IMAGE_BYTES;

  // Rule: If file is already <= 300 KB, stop/skip automatic conversion
  if (file.size <= maxBytes) {
    const dataUrl = await readBlobAsDataUrl(file);
    return {
      dataUrl,
      originalBytes: file.size,
      compressedBytes: file.size,
      wasCompressed: false,
    };
  }

  // File > 300 KB -> run adaptive compression targeting <= 300 KB
  const optimizedFile = await optimizeImage(file, {
    maxBytes,
    forceJpeg: options?.forceJpeg,
  });

  const dataUrl = await readBlobAsDataUrl(optimizedFile);
  return {
    dataUrl,
    originalBytes: file.size,
    compressedBytes: optimizedFile.size,
    wasCompressed: true,
  };
}

export async function processImageFile(
  file: File,
  options?: { maxBytes?: number; forceJpeg?: boolean }
): Promise<string> {
  const result = await processImageFileWithStats(file, options);
  return result.dataUrl;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
