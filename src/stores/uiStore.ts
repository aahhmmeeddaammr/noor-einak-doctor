import { create } from 'zustand';
import { getInitialTheme, saveTheme } from '../lib/theme';

type Theme = 'light' | 'dark';
type Lang = 'en' | 'ar';

const getInitialLang = (): Lang => {
  try {
    const saved = localStorage.getItem('ne-lang');
    if (saved === 'ar' || saved === 'en') return saved;
  } catch { /* ignore */ }
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('ar') ? 'ar' : 'en';
};

interface UIState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  mobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
  lang: Lang;
  toggleLang: () => void;
}

export const useUIStore = create<UIState>()((set) => ({
  sidebarCollapsed: false,
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
  mobileNavOpen: false,
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  theme: getInitialTheme(),
  toggleTheme: () => set((state) => {
    const theme = state.theme === 'light' ? 'dark' : 'light';
    saveTheme(theme);
    return { theme };
  }),
  setTheme: (theme) => { saveTheme(theme); set({ theme }); },
  lang: getInitialLang(),
  toggleLang: () => set((state) => {
    const lang: Lang = state.lang === 'ar' ? 'en' : 'ar';
    try { localStorage.setItem('ne-lang', lang); } catch { /* ignore */ }
    return { lang };
  }),
}));
