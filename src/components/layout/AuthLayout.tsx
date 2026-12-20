import { useUIStore } from '../../stores/uiStore';
import { Outlet, Navigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
// Using /logo.png directly
import { Stethoscope, Moon, Sun, Languages } from 'lucide-react';
import { LOGIN_COPY } from '@/lib/loginCopy';
import PartnerLogos from '@/components/shared/PartnerLogos';

export default function AuthLayout() {
  const { theme, toggleTheme, lang, toggleLang } = useUIStore();
  const t = LOGIN_COPY[lang];
  const dir = lang === 'ar' ? 'rtl' : 'ltr';
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const _hasHydrated = useAuthStore((s) => s._hasHydrated);

  if (!_hasHydrated) {
    return null;
  }

  if (isAuthenticated) {
    const user = useAuthStore.getState().user;
    const isDoctorOrAdmin = user?.role === 'doctor' || user?.role === 'admin';
    
    if (isDoctorOrAdmin) {
      return <Navigate to="/" replace />;
    }
  }

  return (
    <div className="flex min-h-dvh bg-background text-foreground font-sans selection:bg-indigo-500/30">
      {/* Visual Brand Column */}
      <div className="hidden lg:flex flex-[1.2] relative overflow-hidden p-16 flex-col justify-between">
        {/* Dynamic Background */}
        <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950/40 z-0"></div>
        <div className="absolute top-0 right-0 w-full h-full bg-[radial-gradient(circle_at_50%_0%,rgba(79,70,229,0.15),transparent_50%)] z-0"></div>
        
        {/* Decorative Elements */}
        <div className="absolute top-[10%] right-[-10%] w-[600px] h-[600px] bg-pharco-blue-deep/10 rounded-full blur-[120px] mix-blend-screen animate-pulse"></div>
        <div className="absolute bottom-[0%] left-[-10%] w-[500px] h-[500px] bg-pharco-orange/10 rounded-full blur-[100px] mix-blend-screen overflow-hidden"></div>
        
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-12">
            <div className="h-12 w-12 bg-white flex items-center justify-center p-1 shadow-[0_0_40px_-5px_rgba(255,255,255,0.3)] rounded-xl overflow-hidden">
              <img src="/logo.png" alt="Noor Einak Logo" className="w-full h-full object-contain" />
            </div>
            <span className="text-2xl font-black tracking-tighter text-white uppercase">NOOR<span className="text-pharco-orange">EINAK</span></span>
          </div>

          <div className="space-y-6 max-w-xl" dir={dir}>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 backdrop-blur-md text-xs font-bold tracking-wide text-indigo-300">
              <Stethoscope size={14} className="text-indigo-400" />
              {t.portal}
            </div>
            <h1 className="text-5xl xl:text-6xl font-black tracking-tight leading-[1.1] text-white">
              {t.brand}
            </h1>
            <p className="text-2xl font-bold leading-snug text-indigo-200">{t.tagline}</p>
            <p className="text-lg text-slate-400 font-medium leading-relaxed max-w-lg">{t.description}</p>
          </div>
        </div>

        <div className="relative z-10 pt-10 border-t border-white/10" dir={dir}>
          <PartnerLogos caption={t.supervision} dark />
        </div>
      </div>

      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        aria-pressed={theme === 'dark'}
        className="fixed right-4 top-4 z-50 flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-card text-foreground shadow-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
      </button>

      <button
        type="button"
        onClick={toggleLang}
        aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
        className="fixed right-16 top-4 z-50 flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm font-bold text-foreground shadow-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Languages size={18} />
        {lang === 'ar' ? 'English' : 'العربية'}
      </button>

      {/* Form Column */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-white dark:bg-[#020617] relative z-10 transition-colors duration-300">
        <div className="w-full max-w-[420px]">
          {/* Mobile logo */}
          <div className="flex items-center gap-3 mb-8 lg:hidden">
            <div className="w-10 h-10 rounded-xl bg-white overflow-hidden flex items-center justify-center p-1 border border-slate-200 shadow-sm">
              <img src="/logo.png" alt="Noor Einak Logo" className="w-full h-full object-contain" />
            </div>
            <span className="text-xl font-black text-[#020617] dark:text-white uppercase tracking-tighter">NOOR<span className="text-pharco-orange">EINAK</span></span>
          </div>

          <Outlet />
        </div>
      </div>
    </div>
  );
}
