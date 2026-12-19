import { readingsFromDescription, type TestEntry } from '@/lib/testEntries';

export interface ApiPatientUser { name?: string; email?: string; phone?: string; avatarUrl?: string }
export interface ApiTest {
  _id: string;
  testType?: string;
  eye?: string;
  status: TestEntry['status'];
  createdAt?: string;
  testDate?: string;
  reviewedAt?: string;
  description?: string;
  doctorNotes?: string;
  iopOD?: number | null;
  iopOS?: number | null;
  cctOD?: number | null;
  cctOS?: number | null;
  fileUrl?: string;
  fileType?: string;
  fileSize?: number;
  attachments?: { url: string; type?: string; name?: string; size?: number }[];
  patientId?: { _id?: string; user?: ApiPatientUser; userId?: ApiPatientUser | string } | null;
}

export const CCT_TYPES = ['Corneal Thickness', 'Pachymetry Test'];
export const CCT_RANGE = { min: 300, max: 800, normalMin: 500, normalMax: 560 };

export const patientOf = (t: ApiTest): ApiPatientUser & { id?: string } => {
  const ref = t.patientId;
  const user = (ref && (ref.user || (typeof ref.userId === 'object' ? ref.userId : undefined))) || {};
  return { ...user, id: ref?._id };
};

/** Numeric readings of a test, falling back to the patient's note for older submissions. */
export function readingsOf(t: ApiTest) {
  let cctOD = t.cctOD ?? null;
  let cctOS = t.cctOS ?? null;
  let fromNote = false;
  if (CCT_TYPES.includes(t.testType ?? '') && cctOD === null && cctOS === null) {
    const parsed = readingsFromDescription(t.description);
    if (parsed.od !== null || parsed.os !== null) { cctOD = parsed.od; cctOS = parsed.os; fromNote = true; }
  }
  return { iopOD: t.iopOD ?? null, iopOS: t.iopOS ?? null, cctOD, cctOS, fromNote };
}

export const isCctOutOfRange = (v: number | null) => v !== null && (v < CCT_RANGE.min || v > CCT_RANGE.max);

export function cctTone(v: number | null): { label: string; cls: string } | null {
  if (v === null) return null;
  if (isCctOutOfRange(v)) return { label: 'Check value', cls: 'text-rose-600 bg-rose-50 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30' };
  if (v >= CCT_RANGE.normalMin && v <= CCT_RANGE.normalMax) return { label: 'Normal', cls: 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30' };
  return { label: v < CCT_RANGE.normalMin ? 'Thin' : 'Thick', cls: 'text-amber-600 bg-amber-50 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30' };
}
