import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeScaledDimensions,
  FileUploadError,
  formatFileSize,
  formatFileUploadError,
  isAcceptedImageFile,
  isAcceptedPdfFile,
  isHeicImageFile,
  normalizePdfDataUrl,
} from './imageUpload';

const enOnly = (en: string, _bn: string) => en;

test('isAcceptedImageFile handles standard MIME types and empty mobile MIME types', () => {
  assert.equal(isAcceptedImageFile({ type: 'image/jpeg', name: 'photo.jpg' }), true);
  assert.equal(isAcceptedImageFile({ type: 'image/webp', name: 'pic' }), true);
  assert.equal(isAcceptedImageFile({ type: '', name: 'IMG_2026.JPG' }), true);
  assert.equal(isAcceptedImageFile({ type: '', name: '1000045231' }), true);
  assert.equal(isAcceptedImageFile({ type: 'application/octet-stream', name: 'avatar.png' }), true);
  assert.equal(isAcceptedImageFile({ type: 'application/pdf', name: 'doc.pdf' }), false);
  assert.equal(isAcceptedImageFile({ type: '', name: 'backup.json' }), false);
});

test('isHeicImageFile flags HEIC/HEIF assets cleanly', () => {
  assert.equal(isHeicImageFile({ type: 'image/heic', name: 'photo.heic' }), true);
  assert.equal(isHeicImageFile({ type: '', name: 'Camera.HEIF' }), true);
  assert.equal(isHeicImageFile({ type: 'image/jpeg', name: 'Camera.jpg' }), false);
});

test('isAcceptedPdfFile accepts PDF MIME and .pdf extension fallback', () => {
  assert.equal(isAcceptedPdfFile({ type: 'application/pdf', name: 'notice.pdf' }), true);
  assert.equal(isAcceptedPdfFile({ type: '', name: 'CIRCULAR.PDF' }), true);
  assert.equal(isAcceptedPdfFile({ type: 'application/octet-stream', name: 'report.pdf' }), true);
  assert.equal(isAcceptedPdfFile({ type: 'image/png', name: 'photo.png' }), false);
});

test('computeScaledDimensions caps both width and extreme screenshot heights proportionally', () => {
  assert.deepEqual(computeScaledDimensions(4000, 3000, 1280, 2816), {
    width: 1280,
    height: 960,
  });
  // Tall mobile scrolling screenshot 1080x6000 at 480 max width should scale by height cap too
  assert.deepEqual(computeScaledDimensions(1080, 6000, 480, 1056), {
    width: 190,
    height: 1056,
  });
  // Avatar scaling smaller than 480 remains proportional
  assert.deepEqual(computeScaledDimensions(2000, 2000, 240, 528), {
    width: 240,
    height: 240,
  });
});

test('normalizePdfDataUrl ensures application/pdf MIME prefix', () => {
  assert.equal(
    normalizePdfDataUrl('data:application/octet-stream;base64,JVBERi0xLjQ='),
    'data:application/pdf;base64,JVBERi0xLjQ='
  );
  assert.equal(
    normalizePdfDataUrl('data:;base64,JVBERi0xLjQ='),
    'data:application/pdf;base64,JVBERi0xLjQ='
  );
  assert.equal(
    normalizePdfDataUrl('data:application/pdf;base64,JVBERi0xLjQ='),
    'data:application/pdf;base64,JVBERi0xLjQ='
  );
});

test('formatFileSize formats bytes, KB, and MB clearly', () => {
  assert.equal(formatFileSize(500), '500 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(500 * 1024), '500.0 KB');
  assert.equal(formatFileSize(1.5 * 1024 * 1024), '1.50 MB');
});

test('formatFileUploadError surfaces specific error causes for upload and Firestore failures', () => {
  const pdfErr = new FileUploadError('pdf_too_large', 'too big', {
    selectedSize: '1.20 MB',
    limitSize: '500.0 KB',
  });
  assert.match(formatFileUploadError(pdfErr, enOnly, 'fallback', 'fallback'), /1\.20 MB/);

  const permErr = new Error('FirebaseError: Missing or insufficient permissions.');
  assert.match(formatFileUploadError(permErr, enOnly, 'fallback', 'fallback'), /permissions/i);

  const genericErr = new Error('unexpected');
  assert.equal(formatFileUploadError(genericErr, enOnly, 'fallback', 'bn'), 'fallback');
});
