import { useMemo, useState } from 'react';
import { FileText, Play, Download, Loader2, Images, Music } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useConversationMedia } from '@/features/messaging/hooks';

type Filter = 'all' | 'image' | 'video' | 'file';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'image', label: 'Photos' },
  { key: 'video', label: 'Videos' },
  { key: 'file', label: 'Documents' },
];

interface Props {
  conversationId: string;
  onOpen: (message: any) => void;
}

export default function ConversationMedia({ conversationId, onOpen }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const { data, isLoading, isError, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useConversationMedia(conversationId, true);
  const items: any[] = data?.items ?? [];

  const counts = useMemo(() => ({
    all: items.length,
    image: items.filter((m) => m.type === 'image').length,
    video: items.filter((m) => m.type === 'video').length,
    // Audio is grouped with documents so every attachment stays reachable.
    file: items.filter((m) => m.type === 'file' || m.type === 'audio').length,
  }), [items]);

  const visible = items.filter((m) =>
    filter === 'all' ? true : filter === 'file' ? m.type === 'file' || m.type === 'audio' : m.type === filter);

  // Group visual media in a grid and documents in a list, each under month headings.
  const grouped = useMemo(() => {
    const visual = visible.filter((m) => m.type === 'image' || m.type === 'video');
    const docs = visible.filter((m) => m.type === 'file' || m.type === 'audio');
    const byMonth = (list: any[]) => {
      const map = new Map<string, any[]>();
      for (const m of list) {
        const key = new Date(m.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
        map.set(key, [...(map.get(key) ?? []), m]);
      }
      return [...map.entries()];
    };
    return { visual: byMonth(visual), docs: byMonth(docs) };
  }, [visible]);

  return (
    <div className="flex-1 overflow-y-auto custom-scrollbar bg-slate-50/20 dark:bg-slate-950/10 px-4 py-4 md:px-6">
      <div className="flex flex-wrap gap-2 mb-5" role="tablist" aria-label="Media type">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={cn(
              'px-4 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer',
              filter === f.key
                ? 'bg-primary text-white border-primary shadow-sm'
                : 'bg-white dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700 hover:border-primary/40',
            )}
          >
            {f.label} <span className="opacity-70">{counts[f.key]}</span>
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 text-pharco-orange animate-spin" /></div>
      ) : isError ? (
        <p className="text-center text-sm text-rose-500 font-medium py-20">Could not load media. Please try again.</p>
      ) : visible.length === 0 ? (
        <div className="text-center py-20">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-100 dark:border-slate-700 flex items-center justify-center shadow-sm">
            <Images className="w-6 h-6 text-slate-300" />
          </div>
          <p className="text-sm font-bold text-slate-500">No media shared yet</p>
          <p className="text-xs text-slate-400 mt-1">Photos, videos and documents sent in this chat will appear here.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.visual.map(([month, list]) => (
            <section key={`v-${month}`}>
              <h4 className="text-[11px] font-bold text-slate-400 mb-2">{month}</h4>
              <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-2">
                {list.map((m) => (
                  <button
                    key={m._id || m.id}
                    onClick={() => onOpen(m)}
                    aria-label={m.fileName || m.type}
                    className="relative aspect-square rounded-xl overflow-hidden border border-slate-100 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 group cursor-pointer"
                  >
                    {m.type === 'image' ? (
                      <img src={m.thumbnailUrl || m.fileUrl} alt={m.fileName || ''} loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                    ) : (
                      <>
                        {m.thumbnailUrl
                          ? <img src={m.thumbnailUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
                          : <video src={m.fileUrl} preload="metadata" className="w-full h-full object-cover" />}
                        <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                          <span className="w-9 h-9 rounded-full bg-white/25 backdrop-blur-md border border-white/30 flex items-center justify-center">
                            <Play className="w-4 h-4 text-white fill-white" />
                          </span>
                        </span>
                      </>
                    )}
                  </button>
                ))}
              </div>
            </section>
          ))}

          {grouped.docs.map(([month, list]) => (
            <section key={`d-${month}`}>
              <h4 className="text-[11px] font-bold text-slate-400 mb-2">{month}</h4>
              <ul className="space-y-2">
                {list.map((m) => (
                  <li key={m._id || m.id}>
                    <button
                      onClick={() => onOpen(m)}
                      className="w-full flex items-center gap-3 p-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-pharco-orange transition-all text-left group cursor-pointer"
                    >
                      <span className="w-10 h-10 rounded-lg bg-pharco-orange/5 flex items-center justify-center text-pharco-orange shrink-0">
                        {m.type === 'audio' ? <Music size={20} /> : <FileText size={20} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-bold text-slate-700 dark:text-slate-200 truncate">{m.fileName || 'Document'}</span>
                        <span className="block text-[10px] text-slate-400">
                          {new Date(m.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}
                          {m.fileSize ? ` · ${(m.fileSize / 1024 / 1024 >= 1 ? `${(m.fileSize / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(m.fileSize / 1024))} KB`)}` : ''}
                        </span>
                      </span>
                      <Download size={14} className="text-slate-300 group-hover:text-pharco-orange shrink-0" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          {hasNextPage && (
            <div className="flex justify-center pt-2">
              <button
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
                className="text-[11px] font-bold text-pharco-orange px-6 py-2 bg-pharco-orange/5 hover:bg-pharco-orange/10 rounded-xl border border-pharco-orange/10 disabled:opacity-50 cursor-pointer"
              >
                {isFetchingNextPage ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
