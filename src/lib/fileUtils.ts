import type { UploadedPolicy } from '@/types';

export const ACCEPTED_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
];

export const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

export function isAcceptedFile(file: File): boolean {
  return ACCEPTED_TYPES.includes(file.type);
}

/** Read a File into the base64 payload Gemini expects (no data: prefix). */
export function fileToUploadedPolicy(file: File): Promise<UploadedPolicy> {
  return new Promise((resolve, reject) => {
    if (!isAcceptedFile(file)) {
      reject(new Error('Please upload a PDF or an image (PNG/JPG/WEBP).'));
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      reject(new Error('File is larger than 15 MB. Please upload a smaller file.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve({
        fileName: file.name,
        mimeType: file.type,
        base64Data: base64,
        sizeBytes: file.size,
      });
    };
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.readAsDataURL(file);
  });
}

export function humanFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
