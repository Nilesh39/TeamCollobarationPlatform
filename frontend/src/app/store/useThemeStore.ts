import { create } from 'zustand';

export type ThemeId = 'forest' | 'slate' | 'midnight' | 'graphite';

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  description: string;
  themeColor: string;
  swatches: [string, string, string]; // [background, surface, primary]
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'forest',
    name: 'Forest',
    description: 'Deep pine surfaces with sage highlights',
    themeColor: '#0b1410',
    swatches: ['#0b1410', '#162920', '#d4e49f']
  },
  {
    id: 'slate',
    name: 'Slate',
    description: 'Cool steel navy with warm sand accent',
    themeColor: '#0c141b',
    swatches: ['#0c141b', '#1b2c3b', '#e2d694']
  },
  {
    id: 'midnight',
    name: 'Midnight',
    description: 'Deep navy obsidian with crisp blue accent',
    themeColor: '#070b14',
    swatches: ['#070b14', '#131d31', '#3b82f6']
  },
  {
    id: 'graphite',
    name: 'Graphite',
    description: 'Neutral charcoal with monochrome contrast',
    themeColor: '#0e0e10',
    swatches: ['#0e0e10', '#1c1c20', '#e4e4e7']
  }
];

const STORAGE_KEY = 'ai_work_os_theme';

function normalizeTheme(raw: string | null): ThemeId {
  if (raw === 'forest' || raw === 'slate' || raw === 'midnight' || raw === 'graphite') {
    return raw;
  }
  if (raw === 'dark') return 'midnight';
  return 'forest';
}

function applyThemeToDocument(themeId: ThemeId) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  // Always keep dark mode active — light theme is completely removed
  root.classList.add('dark');
  root.classList.remove('light');
  root.setAttribute('data-theme', themeId);

  const meta = THEMES.find((t) => t.id === themeId);
  if (meta) {
    const tag = document.querySelector('meta[name="theme-color"]');
    if (tag) tag.setAttribute('content', meta.themeColor);
  }
}

interface ThemeState {
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  cycleTheme: () => ThemeId;
}

export const useThemeStore = create<ThemeState>((set, get) => {
  const initialTheme =
    typeof window !== 'undefined' ? normalizeTheme(localStorage.getItem(STORAGE_KEY)) : 'forest';

  applyThemeToDocument(initialTheme);

  return {
    theme: initialTheme,
    setTheme: (theme: ThemeId) => {
      const valid = normalizeTheme(theme);
      try {
        localStorage.setItem(STORAGE_KEY, valid);
      } catch {
        // ignore storage errors
      }
      applyThemeToDocument(valid);
      set({ theme: valid });
    },
    cycleTheme: () => {
      const idx = THEMES.findIndex((t) => t.id === get().theme);
      const next = THEMES[(idx + 1) % THEMES.length].id;
      get().setTheme(next);
      return next;
    }
  };
});
