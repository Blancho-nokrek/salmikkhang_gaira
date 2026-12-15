export type FileUploadErrorCode =
  | 'invalid_image'
  | 'heic_unsupported'
  | 'decode_failed'
  | 'image_too_large'
  | 'invalid_pdf'
  | 'pdf_too_large'
  | 'read_failed';

export class FileUploadError extends Error {
  code: FileUploadErrorCode;
  meta?: Record<string, string>;

  constructor(code: FileUploadErrorCode, message: string, meta?: Record<string, string>) {
    super(message);
    this.name = 'FileUploadError';
    this.code = code;
    this.meta = meta;
  }
}

const IMAGE_EXTENSION_RE = /\.(jpe?g|png|webp|gif|bmp|avif|svg|ico|tiff?|heic|heif)$/i;
const HEIC_EXTENSION_RE = /\.(heic|heif)$/i;
const PDF_EXTENSION_RE = /\.pdf$/i;

export function isHeicImageFile(file: { type?: string; name?: string }): boolean {
  const mime = (file.type || '').toLowerCase();
  if (mime === 'image/heic' || mime === 'image/heif') return true;
  return HEIC_EXTENSION_RE.test(file.name || '');
}

export function isAcceptedImageFile(file: { type?: string; name?: string }): boolean {
  const mime = (file.type || '').toLowerCase();
  if (mime.startsWith('image/')) return true;
  if (!mime || mime === 'application/octet-stream') {
    const name = (file.name || '').trim();
    if (IMAGE_EXTENSION_RE.test(name)) return true;
    // Some mobile gallery pickers (Android content URIs) omit both MIME and extension
    if (name && !name.includes('.')) return true;
    return !name;
  }
  return false;
}

export function isAcceptedPdfFile(file: { type?: string; name?: string }): boolean {
  const mime = (file.type || '').toLowerCase();
  if (mime === 'application/pdf' || mime === 'application/x-pdf') return true;
  if (!mime || mime === 'application/octet-stream' || mime === 'binary/octet-stream') {
    return PDF_EXTENSION_RE.test(file.name || '');
  }
  return PDF_EXTENSION_RE.test(file.name || '');
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function computeScaledDimensions(
  srcWidth: number,
  srcHeight: number,
  maxWidth: number,
  maxHeight = Math.max(maxWidth, maxWidth * 2)
): { width: number; height: number } {
  const safeW = Math.max(1, Math.round(srcWidth));
  const safeH = Math.max(1, Math.round(srcHeight));
  const safeMaxW = Math.max(1, Math.round(maxWidth));
  const safeMaxH = Math.max(1, Math.round(maxHeight));
  const scale = Math.min(1, safeMaxW / safeW, safeMaxH / safeH);
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

export function normalizePdfDataUrl(dataUrl: string): string {
  if (dataUrl.startsWith('data:application/pdf;')) return dataUrl;
  const commaIdx = dataUrl.indexOf(',');
  if (dataUrl.startsWith('data:') && commaIdx !== -1) {
    return `data:application/pdf;base64,${dataUrl.slice(commaIdx + 1)}`;
  }
  return dataUrl;
}

function loadImageElement(file: File): Promise<{ img: HTMLImageElement; cleanup: () => void }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const canUseObjectUrl =
      typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function';

    if (canUseObjectUrl) {
      const objectUrl = URL.createObjectURL(file);
      const cleanup = () => {
        try {
          URL.revokeObjectURL(objectUrl);
        } catch {
          // Ignore revoke failures
        }
      };
      img.onload = () => resolve({ img, cleanup });
      img.onerror = () => {
        cleanup();
        if (isHeicImageFile(file)) {
          reject(
            new FileUploadError(
              'heic_unsupported',
              'HEIC/HEIF photos are not supported by this browser. Please convert to JPG or PNG.'
            )
          );
          return;
        }
        // Fallback to FileReader in case blob: URLs are blocked by environment policy
        readViaFileReader(file, resolve, reject);
      };
      img.src = objectUrl;
      return;
    }

    readViaFileReader(file, resolve, reject);
  });
}

function readViaFileReader(
  file: File,
  resolve: (val: { img: HTMLImageElement; cleanup: () => void }) => void,
  reject: (err: Error) => void
) {
  const reader = new FileReader();
  reader.onerror = () => {
    reject(new FileUploadError('read_failed', 'Could not read the selected file from device.'));
  };
  reader.onload = () => {
    const img = new Image();
    img.onload = () => resolve({ img, cleanup: () => {} });
    img.onerror = () => {
      reject(
        isHeicImageFile(file)
          ? new FileUploadError(
              'heic_unsupported',
              'HEIC/HEIF photos are not supported by this browser. Please convert to JPG or PNG.'
            )
          : new FileUploadError('decode_failed', 'Could not open this image file.')
      );
    };
    img.src = String(reader.result || '');
  };
  reader.readAsDataURL(file);
}

/**
 * Resize and compress an uploaded image in the browser so it fits safely within Firestore limits.
 * Returns a JPEG data URL.
 */
export function compressImage(file: File, maxWidth = 1280, maxChars = 350_000): Promise<string> {
  if (!isAcceptedImageFile(file)) {
    return Promise.reject(
      new FileUploadError('invalid_image', 'Please choose a valid image file (JPG, PNG, or WEBP).')
    );
  }

  return loadImageElement(file).then(({ img, cleanup }) => {
    try {
      const naturalW = img.naturalWidth || img.width;
      const naturalH = img.naturalHeight || img.height;
      if (!naturalW || !naturalH) {
        throw new FileUploadError('decode_failed', 'Could not read image dimensions.');
      }

      const minWidth = Math.min(160, Math.max(1, maxWidth));
      let targetWidth = Math.min(naturalW, maxWidth);
      let out = '';

      for (let attempt = 0; attempt < 7; attempt++) {
        const { width, height } = computeScaledDimensions(
          naturalW,
          naturalH,
          targetWidth,
          Math.max(targetWidth, Math.round(targetWidth * 2.2))
        );
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new FileUploadError('decode_failed', 'Image processing is not supported in this browser.');
        }

        // Fill white canvas background so transparent PNGs convert cleanly to JPEG
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        let quality = 0.84;
        out = canvas.toDataURL('image/jpeg', quality);
        while (out.length > maxChars && quality > 0.24) {
          quality = Math.max(0.2, quality - 0.08);
          out = canvas.toDataURL('image/jpeg', quality);
        }

        if (out.length <= maxChars || targetWidth <= minWidth) {
          break;
        }
        targetWidth = Math.max(minWidth, Math.round(targetWidth * 0.72));
      }

      if (!out || out.length > maxChars) {
        throw new FileUploadError(
          'image_too_large',
          `Image is still too large after compression (${formatFileSize(file.size)}). Please try a smaller photo.`,
          { selectedSize: formatFileSize(file.size) }
        );
      }

      return out;
    } finally {
      cleanup();
    }
  });
}

export function readPdfAsDataUrl(
  file: File,
  options?: { maxRawBytes?: number; maxDataUrlChars?: number }
): Promise<{ fileName: string; fileSize: string; dataUrl: string }> {
  const maxRawBytes = options?.maxRawBytes ?? 500 * 1024;
  const maxDataUrlChars = options?.maxDataUrlChars ?? 695_000;

  return new Promise((resolve, reject) => {
    if (!isAcceptedPdfFile(file)) {
      reject(new FileUploadError('invalid_pdf', 'Please select a valid .pdf file.'));
      return;
    }
    if (file.size > maxRawBytes) {
      reject(
        new FileUploadError(
          'pdf_too_large',
          `Selected PDF is ${formatFileSize(file.size)} — maximum allowed is ${formatFileSize(maxRawBytes)}.`,
          {
            selectedSize: formatFileSize(file.size),
            limitSize: formatFileSize(maxRawBytes),
          }
        )
      );
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      reject(new FileUploadError('read_failed', 'Could not read the selected PDF file.'));
    };
    reader.onload = (event) => {
      const raw = typeof event.target?.result === 'string' ? event.target.result : '';
      if (!raw) {
        reject(new FileUploadError('read_failed', 'Could not read the selected PDF file.'));
        return;
      }
      const normalized = normalizePdfDataUrl(raw);
      if (normalized.length > maxDataUrlChars) {
        reject(
          new FileUploadError(
            'pdf_too_large',
            `Selected PDF is ${formatFileSize(file.size)} — maximum allowed is ${formatFileSize(maxRawBytes)}.`,
            {
              selectedSize: formatFileSize(file.size),
              limitSize: formatFileSize(maxRawBytes),
            }
          )
        );
        return;
      }
      resolve({
        fileName: file.name || 'document.pdf',
        fileSize: formatFileSize(file.size),
        dataUrl: normalized,
      });
    };
    reader.readAsDataURL(file);
  });
}

export function formatFileUploadError(
  err: unknown,
  t: (en: string, bn: string) => string,
  fallbackEn: string,
  fallbackBn: string
): string {
  if (err instanceof FileUploadError) {
    switch (err.code) {
      case 'invalid_image':
        return t(
          'Please select a JPG, PNG, or WEBP image file.',
          'অনুগ্রহ করে একটি JPG, PNG বা WEBP ছবি নির্বাচন করুন।'
        );
      case 'heic_unsupported':
        return t(
          'iPhone HEIC/HEIF photos are not supported directly. Please choose a JPG or PNG image.',
          'HEIC/HEIF ফরম্যাটের ছবি সরাসরি আপলোড করা যাচ্ছে না। অনুগ্রহ করে JPG বা PNG ছবি দিন।'
        );
      case 'decode_failed':
        return t(
          'Could not open this image file. Please try another photo.',
          'ছবিটি খোলা যায়নি। অনুগ্রহ করে অন্য একটি ছবি দিয়ে চেষ্টা করুন।'
        );
      case 'image_too_large':
        return t(
          `Image is too large even after compression (${err.meta?.selectedSize || ''}). Please pick a smaller photo.`,
          `কম্প্রেশনের পরও ছবিটি অনেক বড় (${err.meta?.selectedSize || ''})। অনুগ্রহ করে তুলনামূলক ছোট ছবি দিন।`
        );
      case 'invalid_pdf':
        return t(
          'Please select a valid PDF (.pdf) file.',
          'অনুগ্রহ করে একটি সঠিক PDF (.pdf) ফাইল নির্বাচন করুন।'
        );
      case 'pdf_too_large':
        return t(
          `PDF is ${err.meta?.selectedSize || 'too large'} — max allowed is ${err.meta?.limitSize || '500 KB'} for cloud storage.`,
          `নির্বাচিত PDF ফাইলটি ${err.meta?.selectedSize || 'অনেক বড়'} — ক্লাউড স্টোরেজের জন্য সর্বোচ্চ ${err.meta?.limitSize || '৫০০ KB'} অনুমোদিত।`
        );
      case 'read_failed':
        return t(
          'Could not read the selected file from your device.',
          'ডিভাইস থেকে ফাইলটি পড়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
        );
    }
  }

  const msg = err instanceof Error ? err.message : String(err || '');
  const lower = msg.toLowerCase();
  if (lower.includes('permission') || lower.includes('missing or insufficient')) {
    return t(
      'Upload blocked by database permissions. Make sure you are signed in with an authorized Gmail.',
      'ডেটাবেস অনুমতির কারণে আপলোড হয়নি। অনুগ্রহ করে অনুমোদিত Gmail দিয়ে লগইন আছেন কিনা পরীক্ষা করুন।'
    );
  }
  if (lower.includes('resource-exhausted') || lower.includes('quota')) {
    return t(
      'Database daily quota or size limit reached. Please try again later or use a smaller file.',
      'ডেটাবেস কোটা বা সাইজ সীমা পূর্ণ হয়েছে। পরে আবার চেষ্টা করুন অথবা ছোট ফাইল দিন।'
    );
  }
  if (lower.includes('offline') || lower.includes('network') || lower.includes('unavailable')) {
    return t(
      'Cannot reach cloud database right now. Please check your internet connection.',
      'ক্লাউড ডেটাবেসে সংযোগ পাওয়া যাচ্ছে না। ইন্টারনেট সংযোগ পরীক্ষা করুন।'
    );
  }
  return t(fallbackEn, fallbackBn);
}
