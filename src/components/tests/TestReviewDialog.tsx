import { useState } from 'react';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import {
  AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, ClipboardCheck, ExternalLink, FileText, ImageOff,
  Loader2, RefreshCw, RotateCcw, User as UserIcon, XCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { Preview } from '@/components/tests/FilePreview';
import { useReviewTest } from '@/features/tests/hooks';
import { STATUS_META, filesOf, isImageFile, isPdfFile, type TestEntry } from '@/lib/testEntries';
import { CCT_RANGE, cctTone, isCctOutOfRange, patientOf, readingsOf, type ApiPatientUser, type ApiTest } from '@/lib/testData';
import { eyeLabel, eyeTone, fileTitle, iopTone, relativeDay } from '@/lib/testUi';

const QUICK_NOTES = [
  'Findings are within normal limits.',
  'Please repeat the measurement and re-upload.',
  'Please upload a clearer image.',
  'Please book a follow-up visit.',
];

export function StatusBadge({ status, className }: { status: TestEntry['status']; className?: string }) {
  const meta = STATUS_META[status] ?? STATUS_META.pending_review;
  return <span className={cn('rounded-full border px-2.5 py-0.5 text-[10px] font-black whitespace-nowrap', meta.cls, className)}>{meta.label}</span>;
}

export function PatientAvatar({ user, size = 40 }: { user: ApiPatientUser; size?: number }) {
  const [failed, setFailed] = useState(false);
  const initial = user.name?.trim().charAt(0).toUpperCase() || 'P';
  return (
    <div style={{ width: size, height: size }} className="rounded-xl bg-primary/10 text-primary dark:text-primary-300 font-black flex items-center justify-center overflow-hidden shrink-0">
      {user.avatarUrl && !failed
        ? <img src={user.avatarUrl} alt="" onError={() => setFailed(true)} className="w-full h-full object-cover" />
        : <span style={{ fontSize: size * 0.4 }}>{initial}</span>}
    </div>
  );
}

function Reading({ label, value, unit, tone }: { label: string; value: number | null; unit: string; tone?: { label: string; cls: string } | null }) {
  return (
    <div className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3">
      <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{label}</p>
      <p className="mt-1 text-lg font-black text-slate-900 dark:text-white leading-none">{value ?? '—'}<span className="ml-1 text-[10px] font-bold text-slate-400">{value !== null ? unit : ''}</span></p>
      {tone && <span className={cn('mt-2 inline-block rounded-full border px-2 py-0.5 text-[9px] font-black', tone.cls)}>{tone.label}</span>}
    </div>
  );
}

export function TestReviewDialog({ test, position, total, onPrev, onNext, onClose, onReviewed, onRefresh, refreshing }: {
  test: ApiTest;
  position: number;
  total: number;
  onPrev?: () => void;
  onNext?: () => void;
  onClose: () => void;
  /** Called after a successful review so the page can open the next report. */
  onReviewed: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}) {
  const [fileIndex, setFileIndex] = useState(0);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [notes, setNotes] = useState(test.doctorNotes ?? '');
  const mutation = useReviewTest();

  const files = filesOf(test);
  const file = files[Math.min(fileIndex, Math.max(files.length - 1, 0))];
  const imgFailed = !!file && failedUrl === file.url;
  const patient = patientOf(test);
  const pending = test.status === 'pending_review';
  const date = test.testDate || test.createdAt;
  const r = readingsOf(test);
  const hasIop = r.iopOD !== null || r.iopOS !== null;
  const hasCct = r.cctOD !== null || r.cctOS !== null;
  const cctBad = [r.cctOD, r.cctOS].filter(isCctOutOfRange);

  const review = (status: 'approved' | 'rejected' | 'reupload_requested') =>
    mutation.mutate({ id: test._id, status, doctorNotes: notes.trim() || undefined }, { onSuccess: onReviewed });
  const addNote = (text: string) => setNotes((n) => (n.trim() ? `${n.trim()} ${text}` : text));

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-6xl w-[calc(100vw-2rem)] max-h-[94vh] p-0 gap-0 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 pr-16 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-3 shrink-0">
          <PatientAvatar user={patient} size={44} />
          <div className="min-w-0">
            {patient.id ? (
              <Link to={`/patients/${patient.id}`} className="font-black text-slate-900 dark:text-white hover:text-primary leading-tight inline-flex items-center gap-1.5">
                {patient.name || 'Patient'}<ExternalLink size={12} className="opacity-50" />
              </Link>
            ) : <p className="font-black text-slate-900 dark:text-white leading-tight">{patient.name || 'Patient'}</p>}
            <p className="text-[11px] font-semibold text-slate-400 truncate">{patient.phone || patient.email || 'No contact info'}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:ml-2">
            <span className="text-sm font-black text-slate-800 dark:text-slate-100">{test.testType || 'Medical test'}</span>
            <span className={cn('rounded-full border px-2.5 py-0.5 text-[10px] font-black', eyeTone(test.eye))}>{eyeLabel(test.eye)}</span>
            <StatusBadge status={test.status} />
          </div>
          <div className="ml-auto flex items-center gap-3">
            {date && <span className="hidden md:block text-[11px] font-semibold text-slate-400 text-right leading-tight">{dayjs(date).format('MMM D, YYYY')}<br />{relativeDay(date)}</span>}
            {total > 1 && (
              <div className="flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 p-1">
                <button type="button" aria-label="Previous report" disabled={!onPrev} onClick={onPrev} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"><ChevronLeft size={16} /></button>
                <span className="text-[11px] font-black text-slate-500 tabular-nums px-1">{position} / {total}</span>
                <button type="button" aria-label="Next report" disabled={!onNext} onClick={onNext} className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 cursor-pointer"><ChevronRight size={16} /></button>
              </div>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="grid lg:grid-cols-12 flex-1 min-h-0 overflow-y-auto lg:overflow-hidden">
          {/* Files */}
          <div className="lg:col-span-7 flex flex-col min-h-[320px] lg:min-h-0 bg-slate-100 dark:bg-black/30 lg:border-r border-slate-100 dark:border-slate-800">
            <div className="relative flex-1 min-h-[300px] flex items-center justify-center">
              {!file ? (
                <div className="flex flex-col items-center gap-2 text-slate-400"><FileText size={34} /><p className="text-sm font-bold">No file attached</p></div>
              ) : isImageFile(file) && !imgFailed ? (
                <img src={file.url} alt="" onError={() => setFailedUrl(file.url)} className="max-h-full max-w-full object-contain" />
              ) : isPdfFile(file) ? (
                <iframe src={file.url} title="Report" className="absolute inset-0 w-full h-full bg-white" />
              ) : (
                <div className="flex flex-col items-center gap-3 text-center px-6">
                  <div className="w-16 h-16 rounded-3xl bg-white dark:bg-slate-800 shadow flex items-center justify-center text-slate-400">{imgFailed ? <ImageOff size={28} /> : <FileText size={28} />}</div>
                  <p className="text-sm font-black text-slate-700 dark:text-slate-200">{imgFailed ? 'This preview could not be loaded' : 'This file type can’t be previewed here'}</p>
                  {imgFailed && <p className="text-xs text-slate-500 max-w-sm">The secure link may have expired. Refresh to get a new one, or open the file in a new tab.</p>}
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
              {files.length > 1 && (
                <>
                  <button type="button" aria-label="Previous file" disabled={fileIndex === 0} onClick={() => setFileIndex(fileIndex - 1)} className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 dark:bg-slate-900/90 shadow-lg flex items-center justify-center disabled:opacity-30 cursor-pointer"><ChevronLeft size={17} /></button>
                  <button type="button" aria-label="Next file" disabled={fileIndex === files.length - 1} onClick={() => setFileIndex(fileIndex + 1)} className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 dark:bg-slate-900/90 shadow-lg flex items-center justify-center disabled:opacity-30 cursor-pointer"><ChevronRight size={17} /></button>
                </>
              )}
            </div>
            {(files.length > 1 || file) && (
              <div className="flex items-center gap-2 px-4 py-3 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-slate-800">
                <div className="flex gap-2 overflow-x-auto flex-1">
                  {files.length > 1 && files.map((f, i) => (
                    <button key={`${f.url}-${i}`} type="button" onClick={() => setFileIndex(i)} aria-label={`File ${i + 1}`} aria-current={i === fileIndex}
                      className={cn('shrink-0 w-14 h-11 rounded-lg overflow-hidden border-2 cursor-pointer transition-all', i === fileIndex ? 'border-primary shadow' : 'border-transparent opacity-70 hover:opacity-100')}>
                      <Preview file={f} size="sm" className="w-full h-full" />
                    </button>
                  ))}
                  {files.length <= 1 && file && <p className="text-xs font-bold text-slate-500 self-center truncate">{fileTitle(file, 0)}</p>}
                </div>
                {file && <a href={file.url} target="_blank" rel="noopener noreferrer" className="shrink-0 inline-flex items-center gap-1.5 text-xs font-black text-primary hover:underline dark:text-primary-300"><ExternalLink size={13} />Open</a>}
              </div>
            )}
          </div>

          {/* Details + review */}
          <div className="lg:col-span-5 flex flex-col min-h-0 lg:overflow-y-auto p-6 gap-4">
            {(hasIop || hasCct) && (
              <section className="space-y-2">
                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{hasIop ? 'Intraocular pressure' : 'Corneal thickness'}</h4>
                <div className="grid grid-cols-2 gap-3">
                  {hasIop ? (
                    <>
                      <Reading label="OD · Right" value={r.iopOD} unit="mmHg" tone={iopTone(r.iopOD)} />
                      <Reading label="OS · Left" value={r.iopOS} unit="mmHg" tone={iopTone(r.iopOS)} />
                    </>
                  ) : (
                    <>
                      <Reading label="OD · Right" value={r.cctOD} unit="µm" tone={cctTone(r.cctOD)} />
                      <Reading label="OS · Left" value={r.cctOS} unit="µm" tone={cctTone(r.cctOS)} />
                    </>
                  )}
                </div>
                {r.fromNote && <p className="text-[10px] font-bold text-slate-400">Taken from the patient’s note.</p>}
                {cctBad.length > 0 && (
                  <div role="alert" className="flex gap-2.5 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-3.5 py-3 text-xs font-semibold text-rose-800 dark:text-rose-200">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    <span>{cctBad.join(' and ')} µm is outside the possible range ({CCT_RANGE.min}–{CCT_RANGE.max} µm) and looks like a typing mistake. Consider requesting a re-upload instead of approving it.</span>
                  </div>
                )}
              </section>
            )}

            <section className="rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 p-4">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 flex items-center gap-1.5"><UserIcon size={11} />Patient’s note · وصف المريض</p>
              <p className={cn('text-sm leading-relaxed', test.description ? 'text-slate-700 dark:text-slate-300' : 'text-slate-400 italic')}>{test.description || 'No description provided.'}</p>
            </section>

            {!pending && (
              <section className="rounded-2xl bg-amber-50/70 dark:bg-amber-500/5 border border-amber-100 dark:border-amber-900/40 p-4">
                <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest mb-1.5 flex items-center gap-1.5"><ClipboardCheck size={11} />Your evaluation{test.reviewedAt ? ` · ${dayjs(test.reviewedAt).format('MMM D, YYYY')}` : ''}</p>
                <p className={cn('text-sm font-semibold', test.doctorNotes ? 'text-amber-900 dark:text-amber-200' : 'text-amber-700/60 italic')}>{test.doctorNotes || 'No notes were added.'}</p>
              </section>
            )}

            {pending && (
              <section className="mt-auto pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <label htmlFor="review-notes" className="block text-[10px] font-black text-slate-500 uppercase tracking-widest">Clinical assessment · التقييم الطبي</label>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_NOTES.map((q) => (
                    <button key={q} type="button" onClick={() => addNote(q)} className="rounded-full border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-[10px] font-bold text-slate-500 hover:border-primary/40 hover:text-primary cursor-pointer">+ {q.replace(/\.$/, '')}</button>
                  ))}
                </div>
                <textarea
                  id="review-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3}
                  placeholder="Notes or next steps for the patient (the patient will see this)…"
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950/20 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs font-semibold outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 resize-none"
                />
                <div className="grid grid-cols-3 gap-2.5">
                  <button type="button" onClick={() => review('approved')} disabled={mutation.isPending} className="h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black shadow-md shadow-emerald-500/20 disabled:opacity-50 cursor-pointer">
                    {mutation.isPending ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}Approve
                  </button>
                  <button type="button" onClick={() => review('reupload_requested')} disabled={mutation.isPending} className="h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-500 hover:bg-blue-600 text-white text-xs font-black shadow-md shadow-blue-500/20 disabled:opacity-50 cursor-pointer">
                    <RotateCcw size={15} />Re-upload
                  </button>
                  <button type="button" onClick={() => review('rejected')} disabled={mutation.isPending} className="h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-black shadow-md shadow-rose-500/20 disabled:opacity-50 cursor-pointer">
                    <XCircle size={15} />Reject
                  </button>
                </div>
                {total > 1 && <p className="text-[10px] font-semibold text-slate-400 text-center">The next pending report opens automatically after you decide.</p>}
              </section>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
