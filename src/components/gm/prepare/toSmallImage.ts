/** Every state update carries the picture to all phones, so it has to stay tiny. */
const MAX_LENGTH = 1800;
const ATTEMPTS = [
  { width: 320, quality: 0.7 },
  { width: 260, quality: 0.55 },
  { width: 200, quality: 0.45 },
  { width: 160, quality: 0.35 },
];

export async function toSmallImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    for (const { width, quality } of ATTEMPTS) {
      const scale = Math.min(1, width / Math.max(1, bitmap.width));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL('image/webp', quality);
      if (url.length <= MAX_LENGTH) return url;
    }
  } finally {
    bitmap.close();
  }
  throw new Error('รูปนี้ใหญ่เกินไป ใส่เป็นลิงก์รูปแทนได้');
}
