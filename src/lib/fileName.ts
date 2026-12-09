/**
 * Older chat attachments were stored with UTF-8 names decoded as latin1
 * ("logo ÙÙØ±.pdf"). Re-decode them for display; names that are already fine pass through.
 */
export function fixFileName(name?: string | null): string {
  const raw = String(name ?? '');
  if (!/[\u0080-ÿ]/.test(raw) || /[^\u0000-ÿ]/.test(raw)) return raw;
  try {
    return decodeURIComponent(Array.from(raw, (c) => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join(''));
  } catch {
    return raw;
  }
}

export type FileKind = 'pdf' | 'word' | 'excel' | 'image' | 'video' | 'audio' | 'other';

export function fileKind(name?: string | null, mime?: string | null, type?: string | null): FileKind {
  const ext = String(name ?? '').split('.').pop()?.toLowerCase() ?? '';
  const m = String(mime ?? '').toLowerCase();
  if (type === 'audio' || m.startsWith('audio/')) return 'audio';
  if (type === 'video' || m.startsWith('video/')) return 'video';
  if (m === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (['doc', 'docx'].includes(ext) || m.includes('word')) return 'word';
  if (['xls', 'xlsx', 'csv'].includes(ext) || m.includes('sheet') || m.includes('excel')) return 'excel';
  if (type === 'image' || m.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic'].includes(ext)) return 'image';
  return 'other';
}

export const KIND_LABEL: Record<FileKind, string> = {
  pdf: 'PDF', word: 'DOC', excel: 'XLS', image: 'IMG', video: 'VIDEO', audio: 'AUDIO', other: 'FILE',
};

export function formatFileSize(bytes?: number | null): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
