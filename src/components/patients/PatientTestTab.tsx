import { useEffect, useMemo, useState } from 'react';
import dayjs from 'dayjs';
import {
  CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  AlertCircle, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, ExternalLink,
  FileText, ImageIcon, ImageOff, Layers, Loader2, Maximize2, Plus, RefreshCw, RotateCcw, XCircle,
} from 'lucide-react';
import { useReviewTest } from '@/features/tests/hooks';
import { cn } from '@/lib/utils';
import { fixFileName } from '@/lib/fileName';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  STATUS_META, filterEntries, getTestEntries, isImageFile, isPdfFile,
  type EyeFilter, type PeriodFilter, type StatusFilter, type TestEntry, type TestFile, type TestTabConfig,
} from '@/lib/testEntries';

const OD = '#3b82f6';
const OS = '#a855f7';

const EYES: { id: EyeFilter; label: string }[] = [{ id: 'both', label: 'Both' }, { id: 'od', label: 'OD (Right)' }, { id: 'os', label: 'OS (Left)' }];
const PERIODS: { id: PeriodFilter; label: string }[] = [{ id: 'month', label: '1M' }, { id: 'three_months', label: '3M' }, { id: 'year', label: '1Y' }, { id: 'all', label: 'All' }];
const STATUSES: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'approved', label: 'Approved' }, { id: 'pending_review', label: 'Pending' },
  { id: 'reupload_requested', label: 'Re-upload' }, { id: 'rejected', label: 'Rejected' },
];

// ─── helpers ──────────────────────────────────────────────────────────

function relativeDay(date: string): string {
  const days = dayjs().startOf('day').diff(dayjs(date), 'day');
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  if (days < 730) return `${Math.round(days / 30)} months ago`;
  return `${Math.round(days / 365)} years ago`;
}

const eyeLabel = (eye: TestEntry['eye']) => (eye === 'Right' ? 'OD · Right' : eye === 'Left' ? 'OS · Left' : eye === 'Both' ? 'Both eyes' : 'Eye n/a');
const eyeTone = (eye: TestEntry['eye']) => (eye === 'Right' ? 'bg-blue-50 text-blue-700 border-blue-100 dark:bg-blue-500/10 dark:text-blue-300 dark:border-blue-500/20'
  : eye === 'Left' ? 'bg-purple-50 text-purple-700 border-purple-100 dark:bg-purple-500/10 dark:text-purple-300 dark:border-purple-500/20'
    : 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700');

const needsAttention = (e: TestEntry) => e.status === 'pending_review' || e.status === 'reupload_requested';

function fileTitle(file: TestFile, index: number): string {
  if (file.name) return fixFileName(file.name);
  return isPdfFile(file) ? `Report ${index + 1}.pdf` : `Image ${index + 1}`;
}

// ─── small building blocks ────────────────────────────────────────────

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</span>
      <div role="group" aria-label={label} className="inline-flex bg-slate-100/70 dark:bg-slate-800/60 p-1 rounded-xl border border-slate-200/70 dark:border-slate-700/60">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={value === o.id}
            onClick={() => onChange(o.id)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-[11px] font-black transition-all whitespace-nowrap cursor-pointer',
              value === o.id ? 'bg-white dark:bg-slate-900 text-primary shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function StatusPill({ status, className }: { status: TestEntry['status']; className?: string }) {
  const meta = STATUS_META[status];
  return <span className={cn('rounded-full border px-2.5 py-0.5 text-[10px] font-black whitespace-nowrap', meta.cls, className)}>{meta.label}</span>;
}

function StatTile({ icon: Icon, label, value, sub, tone }: { icon: typeof FileText; label: string; value: string | number; sub?: string; tone?: 'ok' | 'warn' | 'bad' | 'info' }) {
  const toneCls = {
    ok: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400',
    warn: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400',
    bad: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400',
    info: 'bg-primary/10 text-primary dark:text-primary-300',
  }[tone ?? 'info'];
  return (
    <div className="flex items-center gap-4 p-5">
      <div className={cn('w-11 h-11 rounded-2xl flex items-center justify-center shrink-0', toneCls)}><Icon size={20} /></div>
      <div className="min-w-0">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest truncate">{label}</p>
        <p className="mt-0.5 text-xl font-black text-slate-900 dark:text-white leading-tight truncate">{value}</p>
        {sub && <p className="text-[11px] font-semibold text-slate-400 truncate">{sub}</p>}
      </div>
    </div>
  );
}

/** Image / PDF / document preview that never shows the browser's broken-image icon. */
function Preview({ file, className, imgClassName, size = 'md' }: { file: TestFile; className?: string; imgClassName?: string; size?: 'sm' | 'md' }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const failed = failedUrl === file.url;
  const icon = size === 'sm' ? 18 : 34;

  if (isImageFile(file) && !failed) {
    return (
      <div className={cn('bg-slate-100 dark:bg-slate-800 overflow-hidden', className)}>
        <img src={file.url} alt="" loading="lazy" onError={() => setFailedUrl(file.url)} className={cn('w-full h-full object-cover', imgClassName)} />
      </div>
    );
  }
  const pdf = isPdfFile(file);
  const broken = isImageFile(file) && failed;
  return (
    <div className={cn('flex flex-col items-center justify-center gap-1.5 text-center px-2', pdf ? 'bg-rose-50/70 dark:bg-rose-500/5 text-rose-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-400', className)}>
      {broken ? <ImageOff size={icon} /> : <FileText size={icon} />}
      {size === 'md' && (
        <span className="text-[11px] font-black leading-tight">
          {broken ? 'Preview unavailable' : pdf ? 'PDF report' : 'Document'}
          {broken && <span className="block text-[10px] font-semibold opacity-80">Open it to view the file</span>}
        </span>
      )}
    </div>
  );
}

// ─── report card ──────────────────────────────────────────────────────

function ReportCard({ entry, onOpen }: { entry: TestEntry; onOpen: (fileIndex: number) => void }) {
  const first = entry.files[0];
  const imageCount = entry.files.filter(isImageFile).length;
  const pdfCount = entry.files.filter(isPdfFile).length;
  const attention = needsAttention(entry);

  return (
    <article className={cn(
      'group bg-white dark:bg-slate-900 rounded-3xl border overflow-hidden flex flex-col transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/10',
      attention ? 'border-amber-300/70 dark:border-amber-500/40' : 'border-slate-200 dark:border-slate-800',
    )}>
      <div className="relative">
        {first ? (
          <button type="button" onClick={() => onOpen(0)} aria-label="Open report" className="block w-full h-48 cursor-pointer relative">
            <Preview file={first} className="w-full h-full" imgClassName="group-hover:scale-105 transition-transform duration-500" />
            <span className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/35 transition-colors flex items-center justify-center">
              <span className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1.5 rounded-full bg-white/95 text-slate-900 text-xs font-black px-3.5 py-2 shadow-lg">
                <Maximize2 size={13} />Preview
              </span>
            </span>
          </button>
        ) : (
          <div className="h-48 flex flex-col items-center justify-center gap-1.5 bg-slate-50 dark:bg-slate-800/50 text-slate-400">
            <FileText size={30} /><span className="text-xs font-bold">No file attached</span>
          </div>
        )}
        <StatusPill status={entry.status} className="absolute top-3 left-3 shadow-sm backdrop-blur bg-white/90 dark:bg-slate-900/90" />
        {entry.files.length > 1 && (
          <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-slate-900/75 text-white text-[10px] font-black px-2.5 py-1 backdrop-blur">
            <Layers size={11} />{entry.files.length} files
          </span>
        )}
      </div>

      <div className="p-4 flex flex-col gap-3 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-black text-slate-900 dark:text-white">{dayjs(entry.date).format('MMM D, YYYY')}</p>
            <p className="text-[11px] font-semibold text-slate-400">{relativeDay(entry.date)}</p>
          </div>
          <span className={cn('rounded-full border px-2.5 py-1 text-[10px] font-black whitespace-nowrap', eyeTone(entry.eye))}>{eyeLabel(entry.eye)}</span>
        </div>

        {entry.files.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {entry.files.slice(0, 3).map((f, i) => (
              <button
                key={`${f.url}-${i}`}
                type="button"
                onClick={() => onOpen(i)}
                title={fileTitle(f, i)}
                className="inline-flex items-center gap-1.5 max-w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-2 py-1 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:border-primary/40 hover:text-primary cursor-pointer"
              >
                {isPdfFile(f) ? <FileText size={11} className="text-rose-400 shrink-0" /> : <ImageIcon size={11} className="text-blue-400 shrink-0" />}
                <span className="truncate max-w-[9rem]">{fileTitle(f, i)}</span>
              </button>
            ))}
            {entry.files.length > 3 && (
              <button type="button" onClick={() => onOpen(3)} className="rounded-lg px-2 py-1 text-[10px] font-black text-primary hover:bg-primary/10 cursor-pointer">+{entry.files.length - 3} more</button>
            )}
          </div>
        )}

        {entry.description && <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">{entry.description}</p>}

        {entry.doctorNotes && (
          <div className="rounded-2xl bg-amber-50/70 dark:bg-amber-500/5 border border-amber-100 dark:border-amber-900/40 p-3">
            <p className="text-[9px] font-black text-amber-600 uppercase tracking-widest flex items-center gap-1.5 mb-1"><ClipboardCheck size={11} />Clinical evaluation</p>
            <p className="text-xs font-semibold text-amber-900 dark:text-amber-200 line-clamp-3">{entry.doctorNotes}</p>
          </div>
        )}

        <div className="mt-auto pt-1 flex items-center justify-between text-[10px] font-bold text-slate-400">
          <span>{[imageCount ? `${imageCount} image${imageCount === 1 ? '' : 's'}` : '', pdfCount ? `${pdfCount} PDF` : ''].filter(Boolean).join(' · ') || '—'}</span>
          {entry.status === 'pending_review'
            ? <button type="button" onClick={() => onOpen(0)} className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black px-3.5 py-2 cursor-pointer shadow-sm"><ClipboardCheck size={13} />Review</button>
            : <button type="button" onClick={() => onOpen(0)} className="inline-flex items-center gap-1 text-xs font-black text-primary hover:underline cursor-pointer dark:text-primary-300">View<ChevronRight size={13} /></button>}
        </div>
      </div>
    </article>
  );
}

// ─── viewer ───────────────────────────────────────────────────────────

function Viewer({ entry, startIndex, config, onClose, onRefresh, refreshing }: {
  entry: TestEntry; startIndex: number; config: TestTabConfig; onClose: () => void; onRefresh?: () => void; refreshing?: boolean;
}) {
  const [index, setIndex] = useState(Math.min(startIndex, Math.max(entry.files.length - 1, 0)));
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const reviewMutation = useReviewTest();
  const file = entry.files[index];
  const total = entry.files.length;
  const imgFailed = !!file && failedUrl === file.url;
  const canReview = entry.status === 'pending_review';
  const review = (status: 'approved' | 'rejected' | 'reupload_requested') =>
    reviewMutation.mutate({ id: entry.id, status, doctorNotes: notes.trim() || undefined }, { onSuccess: onClose });
  const hasReadings = !!config.numeric && (entry.cctOD !== null || entry.cctOS !== null);
  const outOfRange = (v: number | null) => v !== null && !!config.numeric && (v < config.numeric.plausibleMin || v > config.numeric.plausibleMax);
  const implausible = [entry.cctOD !== null && outOfRange(entry.cctOD) ? `OD ${entry.cctOD}` : '', entry.cctOS !== null && outOfRange(entry.cctOS) ? `OS ${entry.cctOS}` : ''].filter(Boolean);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
      if (ev.key === 'ArrowRight') setIndex((i) => Math.min(total - 1, i + 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [total]);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl w-[calc(100vw-2rem)] max-h-[94vh] p-0 overflow-hidden gap-0 flex flex-col">
        <div className="px-6 py-4 pr-16 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-3 gap-y-2">
          <div className="mr-1">
            <h3 className="font-black text-slate-900 dark:text-white leading-tight">{config.label}</h3>
            <p className="text-[11px] font-semibold text-slate-400">{dayjs(entry.date).format('dddd, MMMM D, YYYY')} · {relativeDay(entry.date)}</p>
          </div>
          <StatusPill status={entry.status} />
          <span className={cn('rounded-full border px-2.5 py-0.5 text-[10px] font-black', eyeTone(entry.eye))}>{eyeLabel(entry.eye)}</span>
        </div>

        <div className={cn('relative bg-slate-100 dark:bg-black/40 flex items-center justify-center shrink-0', total === 0 ? 'h-40' : canReview ? 'h-[42vh] min-h-[260px]' : 'h-[56vh] min-h-[320px]')}>
          {!file ? <p className="text-sm font-bold text-slate-400">No file attached</p>
            : isImageFile(file) && !imgFailed ? <img src={file.url} alt={config.label} onError={() => setFailedUrl(file.url)} className="max-h-full max-w-full object-contain" />
              : isPdfFile(file) ? <iframe src={file.url} title="Report" className="w-full h-full bg-white" />
                : (
                  <div className="flex flex-col items-center gap-3 text-center px-6">
                    <div className="w-16 h-16 rounded-3xl bg-white dark:bg-slate-800 shadow flex items-center justify-center text-slate-400">{imgFailed ? <ImageOff size={28} /> : <FileText size={28} />}</div>
                    <p className="text-sm font-black text-slate-700 dark:text-slate-200">{imgFailed ? 'This preview could not be loaded' : 'This file type can’t be previewed here'}</p>
                    {imgFailed && <p className="text-xs text-slate-500 max-w-sm">The secure link may have expired. Refresh the data to get a new link, or open the file in a new tab.</p>}
                    <div className="flex gap-2">
                      {imgFailed && onRefresh && (
                        <button type="button" onClick={onRefresh} disabled={refreshing} className="inline-flex items-center gap-1.5 rounded-xl bg-primary text-white text-xs font-black px-4 py-2 disabled:opacity-60 cursor-pointer">
                          <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />Refresh link
                        </button>
                      )}
                      <a href={file.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-black px-4 py-2 text-slate-700 dark:text-slate-200"><ExternalLink size={13} />Open in new tab</a>
                    </div>
                  </div>
                )}
          {total > 1 && (
            <>
              <button type="button" aria-label="Previous file" disabled={index === 0} onClick={() => setIndex(index - 1)} className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 dark:bg-slate-900/90 shadow-lg flex items-center justify-center disabled:opacity-30 cursor-pointer"><ChevronLeft size={18} /></button>
              <button type="button" aria-label="Next file" disabled={index === total - 1} onClick={() => setIndex(index + 1)} className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/95 dark:bg-slate-900/90 shadow-lg flex items-center justify-center disabled:opacity-30 cursor-pointer"><ChevronRight size={18} /></button>
            </>
          )}
        </div>

        {total > 1 && (
          <div className="flex gap-2 overflow-x-auto px-6 py-3 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900">
            {entry.files.map((f, i) => (
              <button key={`${f.url}-${i}`} type="button" onClick={() => setIndex(i)} aria-label={`File ${i + 1}`} aria-current={i === index}
                className={cn('relative shrink-0 w-16 h-12 rounded-xl overflow-hidden border-2 cursor-pointer transition-all', i === index ? 'border-primary shadow-md' : 'border-transparent opacity-70 hover:opacity-100')}>
                <Preview file={f} size="sm" className="w-full h-full" />
              </button>
            ))}
          </div>
        )}

        <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 overflow-y-auto flex-1 min-h-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-bold text-slate-500 truncate">{file ? `${fileTitle(file, index)}${total > 1 ? ` · ${index + 1} of ${total}` : ''}` : ''}</p>
            {file && <a href={file.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-black text-primary hover:underline dark:text-primary-300"><ExternalLink size={13} />Open in new tab</a>}
          </div>
          {config.numeric && (
            hasReadings ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 px-4 py-3 text-sm font-black">
                  <span style={{ color: OD }}>OD {entry.cctOD ?? '—'}</span>
                  <span style={{ color: OS }}>OS {entry.cctOS ?? '—'}</span>
                  <span className="text-[11px] font-bold text-slate-400">{config.numeric.unit}</span>
                  {entry.readingsFromNote && <span className="ml-auto text-[10px] font-bold text-slate-400">taken from the patient’s note</span>}
                </div>
                {implausible.length > 0 && (
                  <div role="alert" className="flex gap-2.5 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-800 dark:text-rose-200">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>{implausible.join(' and ')} {config.numeric.unit} is outside the possible range ({config.numeric.plausibleMin}–{config.numeric.plausibleMax} {config.numeric.unit}) and looks like a typing mistake. Consider requesting a re-upload instead of approving it.</span>
                  </div>
                )}
              </div>
            ) : (
              <p className="rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 px-4 py-3 text-xs font-semibold text-slate-500">
                No readings were found in this submission{total === 0 ? ' and no file was attached' : ''}. You can request a re-upload from the patient.
              </p>
            )
          )}
          {entry.description && <p className="text-sm text-slate-600 dark:text-slate-300">{entry.description}</p>}
          {entry.doctorNotes && (
            <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-500/5 border border-amber-100 dark:border-amber-900/50">
              <p className="text-[9px] font-black text-amber-600 uppercase tracking-widest mb-1 flex items-center gap-1.5"><ClipboardCheck size={11} />Clinical evaluation</p>
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">{entry.doctorNotes}</p>
            </div>
          )}

          {canReview && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-widest" htmlFor="review-notes">Clinical assessment / التقييم الطبي</label>
              <textarea
                id="review-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3}
                placeholder="Notes, advice or next steps for the patient (shown to the patient)…"
                className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950/20 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs font-semibold outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 resize-none"
              />
              <div className="flex flex-wrap gap-2.5">
                <button type="button" onClick={() => review('approved')} disabled={reviewMutation.isPending} className="flex-1 min-w-[9rem] h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black shadow-md shadow-emerald-500/20 disabled:opacity-50 cursor-pointer">
                  {reviewMutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}Approve &amp; save
                </button>
                <button type="button" onClick={() => review('reupload_requested')} disabled={reviewMutation.isPending} className="flex-1 min-w-[9rem] h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-xs font-black shadow-md shadow-blue-500/20 disabled:opacity-50 cursor-pointer">
                  <RotateCcw size={15} />Request re-upload
                </button>
                <button type="button" onClick={() => review('rejected')} disabled={reviewMutation.isPending} className="flex-1 min-w-[9rem] h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-black shadow-md shadow-rose-500/20 disabled:opacity-50 cursor-pointer">
                  <XCircle size={15} />Reject
                </button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── numeric chart (pachymetry) ───────────────────────────────────────

function CctChart({ entries, eye, config }: { entries: TestEntry[]; eye: EyeFilter; config: TestTabConfig }) {
  const { normalMin, normalMax, unit, plausibleMin, plausibleMax } = config.numeric!;
  const ok = (v: number | null) => (v !== null && v >= plausibleMin && v <= plausibleMax ? v : null);
  const hidden = entries.filter((e) => (e.cctOD !== null && ok(e.cctOD) === null) || (e.cctOS !== null && ok(e.cctOS) === null)).length;
  const data = [...entries].map((e) => ({ label: dayjs(e.date).format('MMM D'), full: dayjs(e.date).format('MMMM D, YYYY'), od: ok(e.cctOD), os: ok(e.cctOS) }))
    .filter((d) => d.od !== null || d.os !== null).reverse();
  if (data.length === 0) {
    return (
      <div className="h-72 flex flex-col items-center justify-center gap-1 text-center">
        <p className="text-sm font-bold text-slate-400">No valid measurements to chart</p>
        {hidden > 0 && <p className="text-xs text-rose-500 font-semibold">{hidden} reading{hidden === 1 ? '' : 's'} outside {plausibleMin}–{plausibleMax} {unit} {hidden === 1 ? 'was' : 'were'} left out — likely a typing mistake.</p>}
      </div>
    );
  }
  const values = data.flatMap((d) => [d.od, d.os]).filter((v): v is number => v !== null);
  const min = Math.floor((Math.min(normalMin, ...values) - 30) / 10) * 10;
  const max = Math.ceil((Math.max(normalMax, ...values) + 30) / 10) * 10;
  return (
    <div className="w-full">
      <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
          <ReferenceArea y1={normalMin} y2={normalMax} fill="#10b981" fillOpacity={0.08} />
          <CartesianGrid strokeDasharray="3 4" stroke="currentColor" className="text-slate-200 dark:text-slate-800" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
          <YAxis domain={[min, max]} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
          <Tooltip labelFormatter={(_, p) => p?.[0]?.payload?.full ?? ''} formatter={(v, n) => [`${v} ${unit}`, n === 'od' ? 'OD (Right)' : 'OS (Left)']} />
          {eye !== 'os' && <Line type="monotone" dataKey="od" stroke={OD} strokeWidth={2.5} dot={{ r: 4 }} connectNulls />}
          {eye !== 'od' && <Line type="monotone" dataKey="os" stroke={OS} strokeWidth={2.5} dot={{ r: 4 }} connectNulls />}
        </LineChart>
      </ResponsiveContainer>
      </div>
      {hidden > 0 && <p className="mt-2 text-[11px] font-semibold text-rose-500">{hidden} reading{hidden === 1 ? '' : 's'} outside {plausibleMin}–{plausibleMax} {unit} {hidden === 1 ? 'was' : 'were'} left out of the chart — likely a typing mistake.</p>}
    </div>
  );
}

// ─── tab ──────────────────────────────────────────────────────────────

export function PatientTestTab({ config, records, tests, onAdd, onRefresh, refreshing }: {
  config: TestTabConfig; records: any[]; tests: any[]; onAdd?: () => void; onRefresh?: () => void; refreshing?: boolean;
}) {
  const [eye, setEye] = useState<EyeFilter>('both');
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [viewer, setViewer] = useState<{ id: string; index: number } | null>(null);

  const all = useMemo(() => getTestEntries(records, tests, config.dbValues), [records, tests, config.dbValues]);
  const entries = useMemo(() => filterEntries(all, { eye, period, status, sort }), [all, eye, period, status, sort]);
  // Counts per status for the current eye/period, so each chip tells how many reports it hides.
  const statusCounts = useMemo(() => {
    const base = filterEntries(all, { eye, period, status: 'all', sort: 'newest' });
    const counts: Record<string, number> = { all: base.length };
    base.forEach((e) => { counts[e.status] = (counts[e.status] ?? 0) + 1; });
    return counts;
  }, [all, eye, period]);

  const isDirty = eye !== 'both' || period !== 'all' || status !== 'all';
  const reset = () => { setEye('both'); setPeriod('all'); setStatus('all'); };

  const approved = entries.filter((e) => e.status === 'approved');
  const pendingReview = all.filter((e) => e.status === 'pending_review').length;
  const reupload = all.filter((e) => e.status === 'reupload_requested').length;
  const awaiting = pendingReview + reupload;
  const latest = [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.sortTime - a.sortTime)[0];

  const numeric = config.numeric;
  const latestOd = numeric ? [...entries].sort((a, b) => b.date.localeCompare(a.date)).find((e) => e.cctOD !== null)?.cctOD ?? null : null;
  const latestOs = numeric ? [...entries].sort((a, b) => b.date.localeCompare(a.date)).find((e) => e.cctOS !== null)?.cctOS ?? null : null;
  const toneFor = (v: number | null) => (v === null || !numeric ? undefined : v < numeric.normalMin ? 'warn' : v > numeric.normalMax ? 'bad' : 'ok');

  // Group reports by month for the gallery.
  const groups = useMemo(() => {
    const map = new Map<string, TestEntry[]>();
    entries.forEach((e) => map.set(e.date.slice(0, 7), [...(map.get(e.date.slice(0, 7)) ?? []), e]));
    return [...map.entries()];
  }, [entries]);

  // Look the open report up in the live data so a refreshed (re-signed) link replaces a stale one.
  const viewerEntry = viewer ? all.find((e) => e.id === viewer.id) : undefined;

  return (
    <div className="space-y-6">
      {/* Header + filters */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary dark:text-primary-300 flex items-center justify-center shrink-0"><config.icon size={24} strokeWidth={2.3} /></div>
            <div className="min-w-0">
              <h3 className="font-black text-slate-900 dark:text-white text-lg leading-tight">{config.title}</h3>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-0.5">{config.subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs font-black text-slate-600 dark:text-slate-300">{all.length} report{all.length === 1 ? '' : 's'}</span>
            {onAdd && (
              <button type="button" onClick={onAdd} className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-primary text-white text-xs font-black shadow-md shadow-primary/20 hover:opacity-95 cursor-pointer"><Plus size={15} />Add {config.label}</button>
            )}
          </div>
        </div>

        {all.length > 0 && (
          <div className="flex flex-wrap items-start gap-x-8 gap-y-4 px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/20">
            <Segmented label="Eye" value={eye} options={EYES} onChange={setEye} />
            <Segmented label="Period" value={period} options={PERIODS} onChange={setPeriod} />
            <div className="flex flex-col gap-1.5">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Status</span>
              <div role="group" aria-label="Status" className="inline-flex flex-wrap gap-1.5">
                {STATUSES.map((s) => {
                  const count = statusCounts[s.id] ?? 0;
                  const active = status === s.id;
                  return (
                    <button key={s.id} type="button" aria-pressed={active} onClick={() => setStatus(s.id)}
                      className={cn('inline-flex items-center gap-1.5 h-[38px] px-3 rounded-xl border text-[11px] font-black transition-all cursor-pointer whitespace-nowrap',
                        active ? 'bg-primary text-white border-primary shadow-sm' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200',
                        !active && count === 0 && s.id !== 'all' && 'opacity-50')}>
                      {s.label}
                      <span className={cn('rounded-md px-1.5 text-[10px]', active ? 'bg-white/20' : 'bg-slate-100 dark:bg-slate-800')}>{count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <Segmented label="Order" value={sort} options={[{ id: 'newest', label: 'Newest' }, { id: 'oldest', label: 'Oldest' }]} onChange={setSort} />
            {isDirty && <button type="button" onClick={reset} className="self-end h-[38px] inline-flex items-center gap-1.5 px-3 rounded-xl text-[11px] font-black text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"><RotateCcw size={12} />Reset</button>}
          </div>
        )}
      </section>

      {all.length === 0 ? (
        <EmptyState icon={config.icon} title={`No ${config.label} results yet`} description="Reports uploaded by the patient or added by you will appear here." action={onAdd ? { label: `Add ${config.label}`, onClick: onAdd, icon: Plus } : undefined} />
      ) : (
        <>
          {awaiting > 0 && (
            <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-5 py-3.5">
              <AlertCircle size={20} className="text-amber-500 shrink-0" />
              <p className="text-sm font-bold text-amber-900 dark:text-amber-200 flex-1 min-w-[12rem]">
                {pendingReview > 0 && <>{pendingReview} report{pendingReview === 1 ? ' is' : 's are'} waiting for your review</>}
                {pendingReview > 0 && reupload > 0 && ' · '}
                {reupload > 0 && <>{reupload} awaiting a re-upload from the patient</>}
              </p>
              {status !== (pendingReview > 0 ? 'pending_review' : 'reupload_requested') && (
                <button type="button" onClick={() => setStatus(pendingReview > 0 ? 'pending_review' : 'reupload_requested')} className="rounded-xl bg-amber-500 text-white text-xs font-black px-4 py-2 hover:bg-amber-600 cursor-pointer">Show them</button>
              )}
            </div>
          )}

          {/* Summary strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm divide-slate-100 dark:divide-slate-800 lg:divide-x [&>*:nth-child(-n+2)]:border-b lg:[&>*:nth-child(-n+2)]:border-b-0 [&>*]:border-slate-100 dark:[&>*]:border-slate-800">
            {numeric ? (
              <>
                <StatTile icon={CalendarDays} label="Latest OD (Right)" value={latestOd ?? 'N/A'} sub={latestOd ? numeric.unit : undefined} tone={toneFor(latestOd) ?? 'info'} />
                <StatTile icon={CalendarDays} label="Latest OS (Left)" value={latestOs ?? 'N/A'} sub={latestOs ? numeric.unit : undefined} tone={toneFor(latestOs) ?? 'info'} />
              </>
            ) : (
              <>
                <StatTile icon={Layers} label="Reports in view" value={entries.length} sub={entries.length !== all.length ? `of ${all.length} total` : 'all reports'} />
                <StatTile icon={CalendarDays} label="Latest report" value={latest ? dayjs(latest.date).format('MMM D, YYYY') : 'N/A'} sub={latest ? relativeDay(latest.date) : undefined} />
              </>
            )}
            <StatTile icon={CheckCircle2} label="Approved" value={approved.length} tone="ok" sub={entries.length ? `${Math.round((approved.length / entries.length) * 100)}% of view` : undefined} />
            <StatTile icon={AlertCircle} label="Awaiting action" value={awaiting} tone={awaiting ? 'warn' : 'ok'} sub={awaiting ? 'needs your attention' : 'all clear'} />
          </div>

          {entries.length === 0 ? (
            <EmptyState icon={config.icon} title="Nothing matches these filters" description="Try a wider period or clear a filter." action={{ label: 'Reset filters', onClick: reset, icon: RotateCcw }} />
          ) : numeric ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-8 shadow-sm">
                <div className="flex items-center justify-between mb-6">
                  <h4 className="font-black text-slate-900 dark:text-white text-xs uppercase tracking-widest">{numeric.label} Timeline</h4>
                  <div className="flex items-center gap-4 text-[10px] font-black">
                    {eye !== 'os' && <span style={{ color: OD }}>● OD</span>}
                    {eye !== 'od' && <span style={{ color: OS }}>● OS</span>}
                  </div>
                </div>
                <CctChart entries={entries} eye={eye} config={config} />
                <p className="mt-3 text-[11px] text-slate-400">Green band = typical range ({numeric.normalMin}–{numeric.normalMax} {numeric.unit}). Pending readings are included in the chart.</p>
              </div>
              <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-6 shadow-sm">
                <h4 className="font-black text-slate-900 dark:text-white text-xs uppercase tracking-widest mb-4">Readings log</h4>
                <div className="space-y-2 max-h-[22rem] overflow-y-auto pr-1">
                  {entries.map((e) => (
                    <div key={e.id} className="rounded-2xl border border-slate-100 dark:border-slate-800 p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-slate-700 dark:text-slate-200">{dayjs(e.date).format('MMM D, YYYY')}</span>
                        <StatusPill status={e.status} />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-black">
                        {eye !== 'os' && <span className="whitespace-nowrap" style={{ color: OD }}>OD {e.cctOD ?? '—'}</span>}
                        {eye !== 'od' && <span className="whitespace-nowrap" style={{ color: OS }}>OS {e.cctOS ?? '—'}</span>}
                        <span className="text-[10px] font-bold text-slate-400">{numeric.unit}</span>
                        {[e.cctOD, e.cctOS].some((v) => v !== null && (v < numeric.plausibleMin || v > numeric.plausibleMax)) && <span className="rounded-full bg-rose-50 text-rose-600 border border-rose-200 px-2 py-0.5 text-[9px] font-black whitespace-nowrap">Check value</span>}
                      </div>
                      {e.doctorNotes && <p className="text-[11px] text-slate-500">{e.doctorNotes}</p>}
                      <button type="button" onClick={() => setViewer({ id: e.id, index: 0 })}
                        className={cn('w-full h-9 mt-1 inline-flex items-center justify-center gap-1.5 rounded-xl text-[11px] font-black cursor-pointer',
                          e.status === 'pending_review' ? 'bg-amber-500 hover:bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700')}>
                        {e.status === 'pending_review' ? <><ClipboardCheck size={13} />Review &amp; approve</> : <>View details<ChevronRight size={13} /></>}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {groups.map(([month, items]) => (
                <section key={month} className="space-y-4">
                  <div className="flex items-center gap-3">
                    <h4 className="text-xs font-black uppercase tracking-widest text-slate-500">{dayjs(`${month}-01`).format('MMMM YYYY')}</h4>
                    <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-black text-slate-500">{items.length}</span>
                    <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  </div>
                  <div className="grid gap-5 grid-cols-[repeat(auto-fill,minmax(290px,1fr))]">
                    {items.map((e) => <ReportCard key={e.id} entry={e} onOpen={(index) => setViewer({ id: e.id, index })} />)}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      {viewer && viewerEntry && (
        <Viewer key={viewerEntry.id} entry={viewerEntry} startIndex={viewer.index} config={config} onClose={() => setViewer(null)} onRefresh={onRefresh} refreshing={refreshing} />
      )}
    </div>
  );
}
