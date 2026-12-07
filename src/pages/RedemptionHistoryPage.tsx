import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Gift, History, Coins, Clock, CheckCircle2, QrCode, Download, Loader2, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/shared/EmptyState';
import { Pagination } from '@/components/shared/Pagination';
import { useMyRedemptions } from '@/features/rewards/hooks';
import type { RedemptionItem, RedemptionStatus } from '@/features/rewards/api';
import { cn, formatDate, formatDateTime } from '@/lib/utils';

type Filter = 'all' | RedemptionStatus;

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Ready to use' },
  { key: 'consumed', label: 'Used' },
];

function StatusBadge({ status }: { status: RedemptionStatus }) {
  return status === 'consumed' ? (
    <Badge variant="outline" className="gap-1 bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
      <CheckCircle2 size={12} /> Used
    </Badge>
  ) : (
    <Badge variant="outline" className="gap-1 bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-400 dark:border-emerald-500/30">
      <Clock size={12} /> Ready to use
    </Badge>
  );
}

export default function RedemptionHistoryPage() {
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<Filter>('all');
  const [selected, setSelected] = useState<RedemptionItem | null>(null);

  const { data, isLoading, isError, isFetching, refetch } = useMyRedemptions(page, filter === 'all' ? undefined : filter);
  const items = data?.data ?? [];
  const summary = data?.summary;

  const changeFilter = (next: Filter) => { setFilter(next); setPage(1); };

  const downloadQr = (r: RedemptionItem) => {
    if (!r.qrCodeDataUrl) return;
    const link = document.createElement('a');
    link.href = r.qrCodeDataUrl;
    link.download = `QR_${r.serialNumber || 'reward'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const stats = [
    { label: 'Total redemptions', value: summary?.total ?? 0, icon: History, tone: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-500/10 dark:text-indigo-400' },
    { label: 'Points spent', value: summary?.pointsSpent ?? 0, icon: Coins, tone: 'text-amber-600 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-400' },
    { label: 'Ready to use', value: summary?.pending ?? 0, icon: Clock, tone: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-400' },
    { label: 'Used', value: summary?.consumed ?? 0, icon: CheckCircle2, tone: 'text-slate-600 bg-slate-100 dark:bg-slate-800 dark:text-slate-300' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm dark:bg-slate-900 dark:border-slate-800">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl dark:bg-amber-500/10 dark:text-amber-400">
            <History size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">Redemption History</h1>
            <p className="text-sm text-slate-500 font-medium mt-1 dark:text-slate-400">Every reward you've redeemed, with its QR code and status.</p>
          </div>
        </div>
        <Link to="/rewards">
          <Button variant="outline" className="gap-2 font-bold">
            <ArrowLeft size={16} /> Rewards Catalog
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.label} className="flex items-center gap-3 p-4 bg-white border border-slate-200 rounded-2xl shadow-sm dark:bg-slate-900 dark:border-slate-800">
            <div className={cn('p-2.5 rounded-xl', s.tone)}><s.icon size={18} /></div>
            <div>
              <p className="text-[11px] text-slate-500 font-semibold dark:text-slate-400">{s.label}</p>
              <p className="text-xl font-bold text-slate-900 dark:text-slate-100">{s.value.toLocaleString()}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => changeFilter(f.key)}
            className={cn(
              'px-4 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer',
              filter === f.key
                ? 'bg-primary text-white border-primary shadow-sm'
                : 'bg-white dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700 hover:border-primary/40',
            )}
          >
            {f.label}
          </button>
        ))}
        {isFetching && !isLoading && <Loader2 size={16} className="animate-spin text-slate-400 self-center" />}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <div className="animate-spin h-8 w-8 border-4 border-amber-500 border-t-transparent rounded-full" />
        </div>
      ) : isError ? (
        <div className="text-center py-16 bg-white border border-slate-200 rounded-2xl dark:bg-slate-900 dark:border-slate-800">
          <p className="text-sm font-bold text-rose-500 mb-3">Could not load your redemption history.</p>
          <Button variant="outline" onClick={() => refetch()}>Try again</Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Gift}
          title={filter === 'all' ? 'No redemptions yet' : 'Nothing here'}
          description={filter === 'all'
            ? 'Rewards you redeem with your points will appear here.'
            : 'No redemptions match this filter.'}
          action={filter === 'all' ? { label: 'Browse rewards', onClick: () => { window.location.href = '/rewards'; } } : undefined}
        />
      ) : (
        <>
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden divide-y divide-slate-100 dark:bg-slate-900 dark:border-slate-800 dark:divide-slate-800">
            {items.map((r) => (
              <div key={r._id} className="flex flex-col sm:flex-row sm:items-center gap-4 p-4">
                <div className="w-16 h-16 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center text-slate-300">
                  {r.rewardId?.imageUrl
                    ? <img src={r.rewardId.imageUrl} alt="" className="w-full h-full object-cover" />
                    : <Gift size={26} />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-slate-900 truncate dark:text-slate-100">{r.rewardId?.name ?? 'Reward no longer available'}</h3>
                    <StatusBadge status={r.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
                    {r.rewardId?.partnerId?.name && <>{r.rewardId.partnerId.name} · </>}
                    Redeemed {formatDate(r.createdAt)}
                    {r.status === 'consumed' && r.consumedAt && <> · Used {formatDate(r.consumedAt)}</>}
                  </p>
                  {r.serialNumber && (
                    <p className="text-[11px] font-mono text-slate-400 mt-1 tracking-wider">#{r.serialNumber}</p>
                  )}
                </div>
                <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2">
                  <span className="font-bold text-rose-500 flex items-center gap-1.5">
                    <Coins size={14} /> -{r.pointsSpent.toLocaleString()} pts
                  </span>
                  <Button size="sm" variant="outline" className="gap-2 font-bold" onClick={() => setSelected(r)}>
                    <QrCode size={14} /> {r.status === 'pending' ? 'Show QR' : 'Details'}
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <Pagination currentPage={page} totalPages={data?.meta.pages ?? 1} onPageChange={setPage} />
        </>
      )}

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="sm:max-w-[425px]">
          {selected && (
            <>
              <DialogHeader className="text-center flex flex-col items-center">
                <DialogTitle className="text-xl font-bold">{selected.rewardId?.name ?? 'Reward'}</DialogTitle>
                <DialogDescription>
                  {selected.status === 'pending'
                    ? 'Show this QR code to the partner to claim your reward.'
                    : 'This reward has already been used.'}
                </DialogDescription>
              </DialogHeader>

              {selected.qrCodeDataUrl && (
                <div className="flex justify-center py-2">
                  <div className={cn('bg-white border-2 border-slate-100 rounded-2xl p-4 shadow-inner dark:border-slate-800 relative', selected.status === 'consumed' && 'opacity-40')}>
                    <img src={selected.qrCodeDataUrl} alt="Redemption QR code" className="w-48 h-48 object-contain" />
                  </div>
                </div>
              )}

              <div className="border border-slate-100 bg-slate-50/50 rounded-xl p-4 space-y-3 text-sm dark:border-slate-800 dark:bg-slate-800/50">
                <Row label="Status" value={<StatusBadge status={selected.status} />} />
                <Row label="Points spent" value={<span className="font-bold text-indigo-600 dark:text-indigo-400">{selected.pointsSpent.toLocaleString()} pts</span>} />
                {selected.serialNumber && <Row label="Serial number" value={<span className="font-mono font-bold tracking-wider">{selected.serialNumber}</span>} />}
                <Row label="Redeemed" value={formatDateTime(selected.createdAt)} />
                {selected.consumedAt && <Row label="Used" value={formatDateTime(selected.consumedAt)} />}
              </div>

              {selected.status === 'pending' && selected.qrCodeDataUrl && (
                <Button variant="outline" className="w-full gap-2 font-bold" onClick={() => downloadQr(selected)}>
                  <Download size={16} /> Download QR Code
                </Button>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between items-center gap-4 [&:not(:first-child)]:border-t [&:not(:first-child)]:border-slate-100 [&:not(:first-child)]:pt-3 dark:[&:not(:first-child)]:border-slate-800">
      <span className="text-slate-500 font-medium dark:text-slate-400">{label}</span>
      <span className="font-semibold text-slate-800 text-right dark:text-slate-100">{value}</span>
    </div>
  );
}
