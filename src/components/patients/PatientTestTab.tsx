import { useMemo, useState } from 'react';
import dayjs from 'dayjs';
import {
  CartesianGrid, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { ChevronLeft, ChevronRight, ClipboardCheck, ExternalLink, FileText, ImageIcon, Plus, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  STATUS_META, filterEntries, getTestEntries, isImageFile, isPdfFile,
  type EyeFilter, type PeriodFilter, type StatusFilter, type TestEntry, type TestTabConfig,
} from '@/lib/testEntries';

const OD = '#3b82f6';
const OS = '#a855f7';

const EYES: { id: EyeFilter; label: string }[] = [{ id: 'both', label: 'Both' }, { id: 'od', label: 'OD (Right)' }, { id: 'os', label: 'OS (Left)' }];
const PERIODS: { id: PeriodFilter; label: string }[] = [{ id: 'month', label: '1M' }, { id: 'three_months', label: '3M' }, { id: 'year', label: '1Y' }, { id: 'all', label: 'All' }];
const STATUSES: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'approved', label: 'Approved' }, { id: 'pending_review', label: 'Pending' },
  { id: 'reupload_requested', label: 'Re-upload' }, { id: 'rejected', label: 'Rejected' },
];

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">{label}</span>
      <div role="group" aria-label={label} className="flex bg-slate-100/50 dark:bg-slate-800/50 p-1 rounded-xl border border-slate-200 dark:border-slate-800">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={value === o.id}
            onClick={() => onChange(o.id)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-[10px] font-black transition-all whitespace-nowrap cursor-pointer',
              value === o.id ? 'bg-white dark:bg-slate-900 text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600 dark:hover:text-slate-300',
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string | number; sub?: string; tone?: 'ok' | 'warn' | 'bad' }) {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-sm">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
      <div className="mt-2 flex items-baseline gap-1.5">
        <p className={cn('text-2xl font-black text-slate-900 dark:text-white', tone === 'warn' && 'text-amber-500', tone === 'bad' && 'text-rose-500', tone === 'ok' && 'text-emerald-500')}>{value}</p>
        {sub && <span className="text-[10px] font-black text-slate-400 uppercase">{sub}</span>}
      </div>
    </div>
  );
}

const eyeLabel = (eye: TestEntry['eye']) => (eye === 'Right' ? 'OD · Right' : eye === 'Left' ? 'OS · Left' : eye === 'Both' ? 'Both eyes' : 'Eye n/a');

function StatusPill({ status }: { status: TestEntry['status'] }) {
  const meta = STATUS_META[status];
  return <span className={cn('rounded-full border px-2.5 py-0.5 text-[10px] font-black', meta.cls)}>{meta.label}</span>;
}

function FileThumb({ entry, onOpen }: { entry: TestEntry; onOpen: (fileIndex: number) => void }) {
  const first = entry.files[0];
  if (!first) {
    return <div className="h-40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs font-bold text-slate-400">No file attached</div>;
  }
  return (
    <button type="button" onClick={() => onOpen(0)} className="relative block w-full h-40 rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 group cursor-pointer" aria-label="Open report">
      {isImageFile(first)
        ? <img src={first.url} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        : <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-400"><FileText size={34} /><span className="text-xs font-black">{isPdfFile(first) ? 'PDF report' : 'Document'}</span></div>}
      {entry.files.length > 1 && <span className="absolute bottom-2 right-2 rounded-lg bg-black/70 text-white text-[10px] font-black px-2 py-1 flex items-center gap-1"><ImageIcon size={11} />{entry.files.length}</span>}
    </button>
  );
}

function Viewer({ entry, startIndex, config, onClose }: { entry: TestEntry; startIndex: number; config: TestTabConfig; onClose: () => void }) {
  const [index, setIndex] = useState(startIndex);
  const file = entry.files[index];
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl p-0 overflow-hidden gap-0">
        <div className="p-5 pr-14 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-black text-slate-900 dark:text-white">{config.label} · {dayjs(entry.date).format('MMMM D, YYYY')}</h3>
            <StatusPill status={entry.status} />
            <span className="text-[10px] font-black text-primary bg-primary/10 rounded-full px-2.5 py-0.5">{eyeLabel(entry.eye)}</span>
          </div>
        </div>
        <div className="relative bg-slate-950/5 dark:bg-black/30 h-[60vh] flex items-center justify-center">
          {file
            ? isImageFile(file) ? <img src={file.url} alt={config.label} className="max-h-full max-w-full object-contain" />
              : isPdfFile(file) ? <iframe src={file.url} title="Report" className="w-full h-full" />
              : <a href={file.url} target="_blank" rel="noopener noreferrer" className="text-primary font-bold underline">Open file</a>
            : <p className="text-sm font-bold text-slate-400">No file attached</p>}
          {entry.files.length > 1 && (
            <>
              <button type="button" aria-label="Previous file" disabled={index === 0} onClick={() => setIndex(index - 1)} className="absolute left-3 w-10 h-10 rounded-full bg-white/90 dark:bg-slate-900/90 shadow flex items-center justify-center disabled:opacity-30 cursor-pointer"><ChevronLeft size={18} /></button>
              <button type="button" aria-label="Next file" disabled={index === entry.files.length - 1} onClick={() => setIndex(index + 1)} className="absolute right-3 w-10 h-10 rounded-full bg-white/90 dark:bg-slate-900/90 shadow flex items-center justify-center disabled:opacity-30 cursor-pointer"><ChevronRight size={18} /></button>
              <span className="absolute bottom-3 rounded-full bg-black/70 text-white text-[11px] font-black px-3 py-1">{index + 1} / {entry.files.length}</span>
            </>
          )}
        </div>
        <div className="p-5 space-y-3">
          {entry.description && <p className="text-sm text-slate-600 dark:text-slate-300">{entry.description}</p>}
          {entry.doctorNotes && (
            <div className="p-4 rounded-2xl bg-amber-50/50 dark:bg-amber-500/5 border border-amber-100 dark:border-amber-900/50">
              <p className="text-[9px] font-black text-amber-600 uppercase tracking-widest mb-1 flex items-center gap-1.5"><ClipboardCheck size={11} />Clinical evaluation</p>
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">{entry.doctorNotes}</p>
            </div>
          )}
          {file && <a href={file.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-black text-primary hover:underline"><ExternalLink size={13} />Open in new tab</a>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function CctChart({ entries, eye, config }: { entries: TestEntry[]; eye: EyeFilter; config: TestTabConfig }) {
  const { normalMin, normalMax, unit } = config.numeric!;
  const data = [...entries].filter((e) => e.cctOD !== null || e.cctOS !== null).reverse()
    .map((e) => ({ label: dayjs(e.date).format('MMM D'), full: dayjs(e.date).format('MMMM D, YYYY'), od: e.cctOD, os: e.cctOS }));
  if (data.length === 0) return <div className="h-72 flex items-center justify-center text-sm font-bold text-slate-400">No measurements in this range</div>;
  const values = data.flatMap((d) => [d.od, d.os]).filter((v): v is number => v !== null);
  const min = Math.floor((Math.min(normalMin, ...values) - 30) / 10) * 10;
  const max = Math.ceil((Math.max(normalMax, ...values) + 30) / 10) * 10;
  return (
    <div className="h-72 w-full">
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
  );
}

export function PatientTestTab({ config, records, tests, onAdd }: { config: TestTabConfig; records: any[]; tests: any[]; onAdd?: () => void }) {
  const [eye, setEye] = useState<EyeFilter>('both');
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [sort, setSort] = useState<'newest' | 'oldest'>('newest');
  const [viewer, setViewer] = useState<{ entry: TestEntry; index: number } | null>(null);

  const all = useMemo(() => getTestEntries(records, tests, config.dbValues), [records, tests, config.dbValues]);
  const entries = useMemo(() => filterEntries(all, { eye, period, status, sort }), [all, eye, period, status, sort]);
  const isDirty = eye !== 'both' || period !== 'all' || status !== 'all';
  const reset = () => { setEye('both'); setPeriod('all'); setStatus('all'); };

  const approved = entries.filter((e) => e.status === 'approved');
  const pending = all.filter((e) => e.status === 'pending_review' || e.status === 'reupload_requested').length;
  const latest = entries[0] && sort === 'newest' ? entries[0] : [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.sortTime - a.sortTime)[0];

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

  return (
    <div className="space-y-6">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2rem] p-6 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-inner"><config.icon size={24} strokeWidth={2.5} /></div>
          <div>
            <h3 className="font-black text-slate-900 dark:text-white text-base">{config.title}</h3>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">{config.subtitle}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <Segmented label="Eye" value={eye} options={EYES} onChange={setEye} />
          <Segmented label="Period" value={period} options={PERIODS} onChange={setPeriod} />
          <Segmented label="Status" value={status} options={STATUSES} onChange={setStatus} />
          <Segmented label="Order" value={sort} options={[{ id: 'newest', label: 'Newest' }, { id: 'oldest', label: 'Oldest' }]} onChange={setSort} />
          {isDirty && <button type="button" onClick={reset} className="h-[34px] inline-flex items-center gap-1.5 px-3 rounded-xl text-[11px] font-black text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><RotateCcw size={12} />Reset</button>}
        </div>
      </div>

      {all.length === 0 ? (
        <EmptyState icon={config.icon} title={`No ${config.label} results yet`} description="Reports uploaded by the patient or added by you will appear here." action={onAdd ? { label: `Add ${config.label}`, onClick: onAdd, icon: Plus } : undefined} />
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {numeric ? (
              <>
                <Stat label="Latest OD (Right)" value={latestOd ?? 'N/A'} sub={latestOd ? numeric.unit : undefined} tone={toneFor(latestOd)} />
                <Stat label="Latest OS (Left)" value={latestOs ?? 'N/A'} sub={latestOs ? numeric.unit : undefined} tone={toneFor(latestOs)} />
              </>
            ) : (
              <>
                <Stat label="Reports in view" value={entries.length} />
                <Stat label="Latest report" value={latest ? dayjs(latest.date).format('MMM D, YYYY') : 'N/A'} />
              </>
            )}
            <Stat label="Approved" value={approved.length} tone="ok" />
            <Stat label="Awaiting action" value={pending} tone={pending ? 'warn' : undefined} />
          </div>

          {entries.length === 0 ? (
            <EmptyState icon={config.icon} title="Nothing matches these filters" description="Try a wider period or clear a filter." action={{ label: 'Reset filters', onClick: reset, icon: RotateCcw }} />
          ) : numeric ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2.5rem] p-8 shadow-sm">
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
              <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[2.5rem] p-6 shadow-sm">
                <h4 className="font-black text-slate-900 dark:text-white text-xs uppercase tracking-widest mb-4">Readings log</h4>
                <div className="space-y-2 max-h-[22rem] overflow-y-auto pr-1">
                  {entries.map((e) => (
                    <div key={e.id} className="rounded-2xl border border-slate-100 dark:border-slate-800 p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-black text-slate-700 dark:text-slate-200">{dayjs(e.date).format('MMM D, YYYY')}</span>
                        <StatusPill status={e.status} />
                      </div>
                      <div className="flex gap-4 text-sm font-black">
                        {eye !== 'os' && <span style={{ color: OD }}>OD {e.cctOD ?? '—'}</span>}
                        {eye !== 'od' && <span style={{ color: OS }}>OS {e.cctOS ?? '—'}</span>}
                        <span className="text-[10px] font-bold text-slate-400 self-center">{numeric.unit}</span>
                      </div>
                      {e.doctorNotes && <p className="text-[11px] text-slate-500">{e.doctorNotes}</p>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {groups.map(([month, items]) => (
                <section key={month} className="space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-widest text-slate-400">{dayjs(`${month}-01`).format('MMMM YYYY')} · {items.length}</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                    {items.map((e) => (
                      <article key={e.id} className="p-5 rounded-[2rem] border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:shadow-xl hover:shadow-primary/5 transition-all flex flex-col gap-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-black text-slate-900 dark:text-white">{dayjs(e.date).format('MMM D, YYYY')}</span>
                          <StatusPill status={e.status} />
                        </div>
                        <FileThumb entry={e} onOpen={(index) => setViewer({ entry: e, index })} />
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black text-primary bg-primary/10 rounded-full px-2.5 py-1">{eyeLabel(e.eye)}</span>
                          {e.files.length > 0 && <span className="text-[10px] font-bold text-slate-400">{e.files.length} file{e.files.length === 1 ? '' : 's'}</span>}
                        </div>
                        {(e.description || e.doctorNotes) && (
                          <div className="space-y-2 text-xs">
                            {e.description && <p className="text-slate-600 dark:text-slate-400 line-clamp-2">{e.description}</p>}
                            {e.doctorNotes && <p className="font-semibold text-amber-700 dark:text-amber-300 line-clamp-3"><ClipboardCheck size={11} className="inline mr-1" />{e.doctorNotes}</p>}
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}

      {viewer && <Viewer entry={viewer.entry} startIndex={viewer.index} config={config} onClose={() => setViewer(null)} />}
    </div>
  );
}
