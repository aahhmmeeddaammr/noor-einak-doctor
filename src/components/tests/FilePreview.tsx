import { useState } from 'react';
import { FileText, ImageOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { isImageFile, isPdfFile, type TestFile } from '@/lib/testEntries';

/** Image / PDF / document preview that never shows the browser's broken-image icon. */
export function Preview({ file, className, imgClassName, size = 'md' }: { file: TestFile; className?: string; imgClassName?: string; size?: 'sm' | 'md' }) {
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
