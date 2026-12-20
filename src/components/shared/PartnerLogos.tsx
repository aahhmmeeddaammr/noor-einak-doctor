export default function PartnerLogos({ caption, dark = false }: { caption?: string; dark?: boolean }) {
  return (
    <div className="space-y-4">
      {caption && (
        <p className={`text-xs font-medium leading-relaxed ${dark ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}`}>
          {caption}
        </p>
      )}
      <div className="grid grid-cols-3 gap-3">
        <div className="h-16 rounded-2xl border border-slate-200 bg-white p-2.5 flex items-center justify-center">
          <img src="/partners/eos.png" alt="Egyptian Ophthalmological Society" className="h-full w-full object-contain" />
        </div>
        <div className="h-16 rounded-2xl border border-slate-200 bg-white p-2.5 flex items-center justify-center">
          <img src="/partners/aea.png" alt="Arab Eye Academy" className="h-full w-full object-contain" />
        </div>
        {/* White-on-transparent artwork, so it sits on the brand colour */}
        <div className="h-16 rounded-2xl border border-[#293164] bg-[#293164] p-2.5 flex items-center justify-center">
          <img src="/partners/egs.png" alt="Egyptian Society for the Glaucomas" className="h-full w-full object-contain" />
        </div>
      </div>
    </div>
  );
}
