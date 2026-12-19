import dayjs from 'dayjs';
import { Activity, Eye, Layers, ScanEye, Ruler, Glasses, type LucideIcon } from 'lucide-react';

export type TestTabKey = 'pachymetry' | 'fundoscopy' | 'perimetry' | 'oct' | 'vision';
export type EyeFilter = 'both' | 'od' | 'os';
export type PeriodFilter = 'month' | 'three_months' | 'year' | 'all';
export type StatusFilter = 'all' | 'approved' | 'pending_review' | 'rejected' | 'reupload_requested';

export interface TestTabConfig {
  key: TestTabKey;
  label: string;
  title: string;
  subtitle: string;
  dbValues: string[];
  icon: LucideIcon;
  /** Numeric tests are charted; the rest are report galleries. */
  numeric?: { unit: string; normalMin: number; normalMax: number; label: string; /** Physically possible range; values outside are almost certainly typos. */ plausibleMin: number; plausibleMax: number };
}

export const TEST_TABS: TestTabConfig[] = [
  {
    key: 'pachymetry', label: 'Pachymetry', title: 'Pachymetry · Corneal Thickness', subtitle: 'Central corneal thickness trend',
    dbValues: ['Pachymetry Test', 'Corneal Thickness'], icon: Ruler,
    numeric: { unit: 'µm', normalMin: 500, normalMax: 560, label: 'Thickness', plausibleMin: 300, plausibleMax: 800 },
  },
  { key: 'fundoscopy', label: 'Fundoscopy', title: 'Fundoscopy · Fundus Photography', subtitle: 'Retina & optic disc reports', dbValues: ['Fundus Photography'], icon: ScanEye },
  { key: 'perimetry', label: 'Perimetry', title: 'Perimetry · Visual Field', subtitle: 'Visual field test reports', dbValues: ['Visual Field Test'], icon: Eye },
  { key: 'oct', label: 'OCT', title: 'OCT · Optical Coherence Tomography', subtitle: 'Retinal layer scans', dbValues: ['OCT Scan', 'OCT / Optical Coherence Tomography'], icon: Layers },
  { key: 'vision', label: 'Visual Acuity', title: 'Visual Acuity · Vision Test', subtitle: 'Visual acuity reports', dbValues: ['Visual Acuity'], icon: Glasses },
];

export const TEST_TAB_FALLBACK_ICON = Activity;

export interface TestFile { url: string; type?: string; name?: string; size?: number }

export interface TestEntry {
  id: string;
  testType: string;
  date: string; // YYYY-MM-DD calendar day
  sortTime: number;
  eye: 'Left' | 'Right' | 'Both' | null;
  status: Exclude<StatusFilter, 'all'>;
  files: TestFile[];
  description?: string;
  doctorNotes?: string;
  cctOD: number | null;
  cctOS: number | null;
  /** True when the readings were not stored as numbers and were read out of the patient's note. */
  readingsFromNote?: boolean;
}

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const dayOf = (v: unknown): string | null => {
  if (!v) return null;
  const s = v instanceof Date ? v.toISOString() : String(v);
  const day = s.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && dayjs(day).isValid() ? day : null;
};

const CCT_TYPES = ['Corneal Thickness', 'Pachymetry Test'];

/** Older submissions kept the value only in the description, e.g. "Corneal Thickness: OS: 555 µm". */
export function readingsFromDescription(description: unknown): { od: number | null; os: number | null } {
  const text = typeof description === 'string' ? description : '';
  const pick = (eye: 'OD' | 'OS') => {
    const m = text.match(new RegExp(`\\b${eye}\\b\\s*[:=\\-]?\\s*(\\d+(?:[.,]\\d+)?)`, 'i'));
    return m ? num(m[1].replace(',', '.')) : null;
  };
  return { od: pick('OD'), os: pick('OS') };
}

export function filesOf(item: any): TestFile[] {
  if (Array.isArray(item.attachments) && item.attachments.length) {
    return item.attachments.filter((a: any) => a?.url).map((a: any) => ({ url: a.url, type: a.type, name: a.name, size: a.size }));
  }
  return item.fileUrl ? [{ url: item.fileUrl, type: item.fileType, size: item.fileSize }] : [];
}

export const isImageFile = (f: TestFile) => f.type?.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic)(\?|$)/i.test(f.url);
export const isPdfFile = (f: TestFile) => f.type === 'application/pdf' || /\.pdf(\?|$)/i.test(f.url);

/** Merges submitted tests (any status) with approved records into one deduplicated list. */
export function getTestEntries(records: any[], tests: any[], dbValues: string[]): TestEntry[] {
  const byId = new Map<string, TestEntry>();

  const add = (item: any, index: number, fromRecord: boolean) => {
    if (!dbValues.includes(item.testType)) return;
    const date = dayOf(item.testDate) || dayOf(item.createdAt);
    if (!date) return;
    const id = String(item.medicalTestId || item._id || `unidentified-${index}`);
    const previous = byId.get(id);
    const files = filesOf(item);
    const created = item.createdAt ? new Date(item.createdAt).getTime() : dayjs(date).valueOf();
    const status = fromRecord ? 'approved' : (item.status || 'approved');
    let cctOD = num(item.cctOD) ?? previous?.cctOD ?? null;
    let cctOS = num(item.cctOS) ?? previous?.cctOS ?? null;
    let readingsFromNote = previous?.readingsFromNote ?? false;
    if (CCT_TYPES.includes(item.testType) && cctOD === null && cctOS === null) {
      const parsed = readingsFromDescription(item.description);
      if (parsed.od !== null || parsed.os !== null) { cctOD = parsed.od; cctOS = parsed.os; readingsFromNote = true; }
    }
    byId.set(id, {
      id,
      testType: item.testType,
      date,
      sortTime: previous?.sortTime ?? created,
      eye: ['Left', 'Right', 'Both'].includes(item.eye) ? item.eye : previous?.eye ?? null,
      status,
      // The test keeps every attachment; a record only mirrors the first file.
      files: previous && previous.files.length > files.length ? previous.files : files,
      description: item.description || previous?.description,
      doctorNotes: item.doctorNotes || previous?.doctorNotes,
      cctOD,
      cctOS,
      readingsFromNote,
    });
  };

  tests.forEach((t, i) => add(t, i, false));
  records.forEach((r, i) => add(r, i, true));
  return [...byId.values()];
}

export function filterEntries(
  entries: TestEntry[],
  f: { eye: EyeFilter; period: PeriodFilter; status: StatusFilter; sort: 'newest' | 'oldest' },
  now = dayjs(),
): TestEntry[] {
  const days = f.period === 'month' ? 30 : f.period === 'three_months' ? 90 : f.period === 'year' ? 365 : null;
  const from = days ? now.startOf('day').subtract(days - 1, 'day').format('YYYY-MM-DD') : null;
  const result = entries.filter((e) => {
    if (from && e.date < from) return false;
    if (f.status !== 'all' && e.status !== f.status) return false;
    if (f.eye === 'od' && e.eye === 'Left') return false;
    if (f.eye === 'os' && e.eye === 'Right') return false;
    return true;
  });
  const dir = f.sort === 'newest' ? -1 : 1;
  return result.sort((a, b) => dir * (a.date.localeCompare(b.date) || a.sortTime - b.sortTime));
}

export const STATUS_META: Record<Exclude<StatusFilter, 'all'>, { label: string; cls: string }> = {
  approved: { label: 'Approved', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30' },
  pending_review: { label: 'Pending review', cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30' },
  rejected: { label: 'Rejected', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30' },
  reupload_requested: { label: 'Re-upload requested', cls: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/30' },
};
