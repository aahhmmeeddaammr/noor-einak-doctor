import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import {
  AlertTriangle, CheckCircle2, ChevronRight, ClipboardCheck, Clock, FileText, Layers, RotateCcw, Search, X, XCircle,
} from 'lucide-react';
import { useTests, useTestStats } from '@/features/tests/hooks';
import { cn } from '@/lib/utils';
import { EmptyState } from '@/components/shared/EmptyState';
import { Pagination } from '@/components/shared/Pagination';
import { Preview } from '@/components/tests/FilePreview';
import { PatientAvatar, StatusBadge, TestReviewDialog } from '@/components/tests/TestReviewDialog';
import { cctTone, isCctOutOfRange, patientOf, readingsOf, type ApiTest } from '@/lib/testData';
import { filesOf } from '@/lib/testEntries';
import { eyeLabel, eyeTone, iopTone, relativeDay } from '@/lib/testUi';

type Status = 'pending_review' | 'approved' | 'reupload_requested' | 'rejected';
type EyeFilter = '' | 'Right' | 'Left' | 'Both';

const STATUS_TABS: { value: Status; label: string; icon: typeof Clock; tone: string }[] = [
  { value: 'pending_review', label: 'Pending review', icon: Clock, tone: 'text-amber-500' },
  { value: 'approved', label: 'Approved', icon: CheckCircle2, tone: 'text-emerald-500' },
  { value: 'reupload_requested', label: 'Re-upload', icon: RotateCcw, tone: 'text-blue-500' },
  { value: 'rejected', label: 'Rejected', icon: XCircle, tone: 'text-rose-500' },
];
const EYES: { value: EyeFilter; label: string }[] = [{ value: '', label: 'All' }, { value: 'Right', label: 'OD' }, { value: 'Left', label: 'OS' }];
const PAGE_SIZE = 12;

/** Short, colour-coded summary of what the patient measured, so rows can be triaged at a glance. */
function ReadingsSummary({ test }: { test: ApiTest }) {
  const r = readingsOf(test);
  const parts: { key: string; label: string; value: number; unit: string; cls: string; flag?: string }[] = [];
  const push = (key: string, label: string, value: number | null, unit: string, tone: { label: string; cls: string } | null) => {
    if (value !== null) parts.push({ key, label, value, unit, cls: tone?.cls ?? '', flag: tone && tone.label !== 'Normal' ? tone.label : undefined });
  };
  push('iod', 'OD', r.iopOD, 'mmHg', iopTone(r.iopOD));
  push('ios', 'OS', r.iopOS, 'mmHg', iopTone(r.iopOS));
  push('cod', 'OD', r.cctOD, 'µm', cctTone(r.cctOD));
  push('cos', 'OS', r.cctOS, 'µm', cctTone(r.cctOS));

  if (parts.length === 0) {
    return <p className={cn('text-xs line-clamp-2', test.description ? 'text-slate-500 dark:text-slate-400' : 'text-slate-300 italic')}>{test.description || 'No readings or note'}</p>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {parts.map((p) => (
        <span key={p.key} className={cn('inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-black', p.cls || 'bg-slate-50 border-slate-200 text-slate-600')}>
          {p.label} {p.value}<span className="text-[9px] font-bold opacity-70">{p.unit}</span>
          {p.flag && <span className="ml-0.5 text-[9px] uppercase">· {p.flag}</span>}
        </span>
      ))}
    </div>
  );
}

function TestRow({ test, onOpen }: { test: ApiTest; onOpen: () => void }) {
  const patient = patientOf(test);
  const files = filesOf(test);
  const date = test.createdAt || test.testDate;
  const waitingDays = date ? dayjs().startOf('day').diff(dayjs(date).startOf('day'), 'day') : 0;
  const pending = test.status === 'pending_review';
  const r = readingsOf(test);
  const urgent = (r.iopOD ?? 0) > 21 || (r.iopOS ?? 0) > 21;
  const suspicious = isCctOutOfRange(r.cctOD) || isCctOutOfRange(r.cctOS);

  return (
    <article
      role="button" tabIndex={0} onClick={onOpen}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}
      className={cn(
        'group grid items-center gap-x-5 gap-y-3 p-4 rounded-3xl border bg-white dark:bg-slate-900 cursor-pointer transition-all hover:shadow-lg hover:shadow-primary/5 hover:border-primary/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        'grid-cols-[auto_1fr] lg:grid-cols-[72px_minmax(0,1.3fr)_minmax(0,1.1fr)_minmax(0,1.3fr)_150px_auto]',
        pending && (urgent || suspicious) ? 'border-rose-200 dark:border-rose-500/30' : 'border-slate-200 dark:border-slate-800',
      )}
    >
      <div className="relative w-[72px] h-[72px] rounded-2xl overflow-hidden border border-slate-100 dark:border-slate-800">
        {files[0] ? <Preview file={files[0]} size="sm" className="w-full h-full" /> : <div className="w-full h-full bg-slate-50 dark:bg-slate-800 flex items-center justify-center text-slate-300"><FileText size={22} /></div>}
        {files.length > 1 && <span className="absolute bottom-1 right-1 inline-flex items-center gap-0.5 rounded-md bg-slate-900/75 text-white text-[9px] font-black px-1.5 py-0.5"><Layers size={9} />{files.length}</span>}
      </div>

      <div className="flex items-center gap-3 min-w-0">
        <PatientAvatar user={patient} size={40} />
        <div className="min-w-0">
          {patient.id
            ? <Link to={`/patients/${patient.id}`} onClick={(e) => e.stopPropagation()} className="block text-sm font-black text-slate-900 dark:text-white truncate hover:text-primary">{patient.name || 'Patient'}</Link>
            : <p className="text-sm font-black text-slate-900 dark:text-white truncate">{patient.name || 'Patient'}</p>}
          <p className="text-[11px] font-semibold text-slate-400 truncate">{patient.phone || patient.email || 'No contact info'}</p>
        </div>
      </div>

      <div className="col-span-2 lg:col-span-1 min-w-0 space-y-1.5">
        <p className="text-sm font-black text-slate-800 dark:text-slate-100 leading-snug line-clamp-2">{test.testType || 'Medical test'}</p>
        <span className={cn('inline-block rounded-full border px-2.5 py-0.5 text-[10px] font-black', eyeTone(test.eye))}>{eyeLabel(test.eye)}</span>
      </div>

      <div className="col-span-2 lg:col-span-1 min-w-0 space-y-1.5">
        <ReadingsSummary test={test} />
        {pending && urgent && <p className="flex items-center gap-1 text-[10px] font-black text-rose-600"><AlertTriangle size={11} />High pressure — review first</p>}
        {pending && suspicious && <p className="flex items-center gap-1 text-[10px] font-black text-rose-600"><AlertTriangle size={11} />Value looks like a typo</p>}
      </div>

      <div className="text-[11px] font-semibold text-slate-400 leading-tight">
        {date && <p className="text-xs font-black text-slate-700 dark:text-slate-200">{dayjs(date).format('MMM D, YYYY')}</p>}
        {date && <p className={cn('mt-0.5', pending && waitingDays >= 2 && 'text-amber-600 font-black')}>{pending ? (waitingDays <= 0 ? 'Waiting since today' : `Waiting ${waitingDays} day${waitingDays === 1 ? '' : 's'}`) : relativeDay(date)}</p>}
      </div>

      <div className="col-span-2 lg:col-span-1 flex items-center justify-between lg:justify-end gap-3">
        <StatusBadge status={test.status} className="lg:hidden" />
        {pending
          ? <span className="inline-flex items-center gap-1.5 h-10 px-5 rounded-xl bg-primary text-white text-xs font-black shadow-md shadow-primary/20 group-hover:scale-[1.03] transition-transform"><ClipboardCheck size={14} />Review</span>
          : <span className="inline-flex items-center gap-1 h-10 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-black">View<ChevronRight size={14} /></span>}
      </div>
    </article>
  );
}

export default function MedicalTestsPage() {
  const [status, setStatus] = useState<Status>('pending_review');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [types, setTypes] = useState<string[]>([]);
  const [eye, setEye] = useState<EyeFilter>('');
  const [sortChoice, setSortChoice] = useState<'newest' | 'oldest' | null>(null);
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);

  // Pending reports default to oldest-first (longest waiting at the top); history to newest-first.
  const sort = sortChoice ?? (status === 'pending_review' ? 'oldest' : 'newest');

  useEffect(() => {
    const t = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const filters = { testType: types.length ? types.join(',') : undefined, eye: eye || undefined, search: query || undefined };
  const list = useTests({ ...filters, status, sort, page, limit: PAGE_SIZE });
  const stats = useTestStats(filters);

  const tests = useMemo(() => ((list.data as { data?: ApiTest[] } | undefined)?.data ?? []), [list.data]);
  const pages = (list.data as { meta?: { pages?: number; total?: number } } | undefined)?.meta?.pages ?? 0;
  const total = (list.data as { meta?: { total?: number } } | undefined)?.meta?.total ?? 0;
  const counts = (stats.data as { data?: { status?: Record<string, number>; types?: Record<string, number> } } | undefined)?.data;
  const typeOptions = Object.entries(counts?.types ?? {}).sort((a, b) => b[1] - a[1]);

  const hasFilters = !!query || types.length > 0 || !!eye;
  const resetFilters = () => { setSearch(''); setQuery(''); setTypes([]); setEye(''); setPage(1); };
  const toggleType = (t: string) => { setTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t])); setPage(1); };

  const openIndex = openId ? tests.findIndex((t) => t._id === openId) : -1;
  const openTest = openIndex >= 0 ? tests[openIndex] : null;

  // After a decision, jump to the next report in the list (or the previous one at the end).
  const handleReviewed = () => {
    const next = tests[openIndex + 1] ?? tests[openIndex - 1];
    setOpenId(next && next._id !== openId ? next._id : null);
  };

  const pendingTotal = counts?.status?.pending_review ?? 0;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Title + search */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white">Medical tests</h2>
          <p className="text-sm font-semibold text-slate-400">
            {pendingTotal > 0 ? <><span className="text-amber-600 font-black">{pendingTotal} waiting</span> for your review</> : 'Everything is reviewed — nice work.'}
          </p>
        </div>
        <div className="relative w-full sm:w-96">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search patient name, phone or test type…" aria-label="Search tests"
            className="w-full h-11 pl-11 pr-10 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm font-semibold outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
          />
          {search && <button type="button" aria-label="Clear search" onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 cursor-pointer"><X size={14} /></button>}
        </div>
      </div>

      {/* Status tabs with counts */}
      <div role="tablist" aria-label="Status" className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => {
          const active = status === tab.value;
          const n = counts?.status?.[tab.value] ?? 0;
          return (
            <button key={tab.value} type="button" role="tab" aria-selected={active} onClick={() => { setStatus(tab.value); setSortChoice(null); setPage(1); }}
              className={cn('inline-flex items-center gap-2 h-11 px-5 rounded-2xl border text-sm font-black transition-all cursor-pointer',
                active ? 'bg-white dark:bg-slate-900 border-primary/40 shadow-md shadow-primary/10 text-primary dark:text-primary-300' : 'bg-slate-50 dark:bg-slate-800/40 border-transparent text-slate-500 hover:bg-white dark:hover:bg-slate-800')}>
              <tab.icon size={16} className={tab.tone} />{tab.label}
              <span className={cn('min-w-6 text-center rounded-lg px-1.5 py-0.5 text-[11px]', active ? 'bg-primary/10' : 'bg-slate-200/70 dark:bg-slate-700', tab.value === 'pending_review' && n > 0 && 'bg-amber-100 text-amber-700')}>{n}</span>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest mr-1">Test</span>
          {typeOptions.length === 0 && <span className="text-xs font-semibold text-slate-300">—</span>}
          {typeOptions.map(([type, n]) => {
            const active = types.includes(type);
            return (
              <button key={type} type="button" aria-pressed={active} onClick={() => toggleType(type)}
                className={cn('inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border text-[11px] font-black cursor-pointer transition-all', active ? 'bg-primary text-white border-primary' : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-primary/40')}>
                {type}<span className={cn('rounded-md px-1 text-[10px]', active ? 'bg-white/20' : 'bg-slate-200/70 dark:bg-slate-700')}>{n}</span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Eye</span>
          <div role="group" aria-label="Eye" className="inline-flex bg-slate-100/70 dark:bg-slate-800/60 p-1 rounded-xl">
            {EYES.map((e) => (
              <button key={e.label} type="button" aria-pressed={eye === e.value} onClick={() => { setEye(e.value); setPage(1); }}
                className={cn('px-3 py-1 rounded-lg text-[11px] font-black cursor-pointer', eye === e.value ? 'bg-white dark:bg-slate-900 text-primary shadow-sm' : 'text-slate-500')}>{e.label}</button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Order</span>
          <div role="group" aria-label="Order" className="inline-flex bg-slate-100/70 dark:bg-slate-800/60 p-1 rounded-xl">
            {([['oldest', 'Oldest first'], ['newest', 'Newest first']] as const).map(([v, label]) => (
              <button key={v} type="button" aria-pressed={sort === v} onClick={() => { setSortChoice(v); setPage(1); }}
                className={cn('px-3 py-1 rounded-lg text-[11px] font-black cursor-pointer', sort === v ? 'bg-white dark:bg-slate-900 text-primary shadow-sm' : 'text-slate-500')}>{label}</button>
            ))}
          </div>
        </div>
        {hasFilters && <button type="button" onClick={resetFilters} className="ml-auto inline-flex items-center gap-1.5 h-8 px-3 rounded-xl text-[11px] font-black text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><RotateCcw size={12} />Clear filters</button>}
      </div>

      {/* List */}
      {list.isLoading ? (
        <div className="space-y-3">{[1, 2, 3, 4].map((i) => <div key={i} className="h-[104px] rounded-3xl bg-slate-100 dark:bg-slate-800/50 animate-pulse" />)}</div>
      ) : tests.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={hasFilters ? 'No tests match your filters' : `No ${STATUS_TABS.find((t) => t.value === status)?.label.toLowerCase()} tests`}
          description={hasFilters ? 'Try a different search, or clear the filters.' : status === 'pending_review' ? 'You’re all caught up. New patient uploads will show up here.' : 'Nothing here yet.'}
          action={hasFilters ? { label: 'Clear filters', onClick: resetFilters, icon: RotateCcw } : undefined}
        />
      ) : (
        <div className={cn('space-y-3 transition-opacity', list.isFetching && 'opacity-70')}>
          <p className="text-xs font-bold text-slate-400">{total} report{total === 1 ? '' : 's'}</p>
          {tests.map((t) => <TestRow key={t._id} test={t} onOpen={() => setOpenId(t._id)} />)}
          <Pagination currentPage={page} totalPages={pages} onPageChange={setPage} />
        </div>
      )}

      {openTest && (
        <TestReviewDialog
          key={openTest._id}
          test={openTest}
          position={openIndex + 1}
          total={tests.length}
          onPrev={openIndex > 0 ? () => setOpenId(tests[openIndex - 1]._id) : undefined}
          onNext={openIndex < tests.length - 1 ? () => setOpenId(tests[openIndex + 1]._id) : undefined}
          onClose={() => setOpenId(null)}
          onReviewed={handleReviewed}
          onRefresh={() => void list.refetch()}
          refreshing={list.isFetching}
        />
      )}
    </div>
  );
}
