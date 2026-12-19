import dayjs from 'dayjs';
import { fixFileName } from '@/lib/fileName';
import { isPdfFile, type TestEntry, type TestFile } from '@/lib/testEntries';

/** "Today", "Yesterday", "5 days ago" … for a YYYY-MM-DD / ISO date. */
export function relativeDay(date: string): string {
  const days = dayjs().startOf('day').diff(dayjs(date).startOf('day'), 'day');
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  if (days < 730) return `${Math.round(days / 30)} months ago`;
  return `${Math.round(days / 365)} years ago`;
}

type Eye = TestEntry['eye'] | string | undefined;

export const eyeLabel = (eye: Eye) => (eye === 'Right' ? 'OD · Right' : eye === 'Left' ? 'OS · Left' : eye === 'Both' ? 'Both eyes' : 'Eye n/a');

export const eyeTone = (eye: Eye) => (eye === 'Right' ? 'bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/20'
  : eye === 'Left' ? 'bg-purple-50 text-purple-700 border-purple-100 dark:bg-purple-500/10 dark:text-purple-300 dark:border-purple-500/20'
    : 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700');

export function fileTitle(file: TestFile, index: number): string {
  if (file.name) return fixFileName(file.name);
  return isPdfFile(file) ? `Report ${index + 1}.pdf` : `Image ${index + 1}`;
}

/** Intraocular pressure bands (mmHg). */
export function iopTone(v: number | null | undefined): { label: string; cls: string } | null {
  if (v === null || v === undefined) return null;
  if (v < 10) return { label: 'Low', cls: 'text-amber-600 bg-amber-50 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30' };
  if (v <= 21) return { label: 'Normal', cls: 'text-emerald-600 bg-emerald-50 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30' };
  return { label: 'High', cls: 'text-rose-600 bg-rose-50 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30' };
}
