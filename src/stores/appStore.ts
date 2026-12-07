import { create } from 'zustand';
import type { AppView, DataMode, SimulationKind } from '../types/domain';

interface ToastMessage {
  id: string;
  tone: 'info' | 'success' | 'error';
  message: string;
}

interface AppStoreState {
  theme: 'light' | 'dark';
  reducedMotion: boolean;
  fontScale: 'normal' | 'large';
  activeView: AppView;
  selectedCourseId: string | null;
  selectedLessonId: string | null;
  selectedAssessmentId: string | null;
  selectedSimulation: SimulationKind;
  dataMode: DataMode;
  toasts: ToastMessage[];
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setReducedMotion: (value: boolean) => void;
  setFontScale: (scale: 'normal' | 'large') => void;
  setDataMode: (mode: DataMode) => void;
  navigate: (view: AppView, params?: { courseId?: string; lessonId?: string; assessmentId?: string; simulation?: SimulationKind }) => void;
  pushToast: (tone: 'info' | 'success' | 'error', message: string) => void;
  dismissToast: (id: string) => void;
}

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem('meridian_theme');
  if (stored === 'dark' || stored === 'light') return stored;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyThemeClass(theme: 'light' | 'dark') {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  window.localStorage.setItem('meridian_theme', theme);
}

const initialTheme = getInitialTheme();
applyThemeClass(initialTheme);

export const useAppStore = create<AppStoreState>((set) => ({
  theme: initialTheme,
  reducedMotion: false,
  fontScale: 'normal',
  activeView: 'home',
  selectedCourseId: null,
  selectedLessonId: null,
  selectedAssessmentId: null,
  selectedSimulation: 'math-function',
  dataMode: 'cloud',
  toasts: [],
  setTheme: (theme) => {
    applyThemeClass(theme);
    set({ theme });
  },
  toggleTheme: () =>
    set((state) => {
      const next = state.theme === 'dark' ? 'light' : 'dark';
      applyThemeClass(next);
      return { theme: next };
    }),
  setReducedMotion: (reducedMotion) => {
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('reduce-motion', reducedMotion);
    }
    set({ reducedMotion });
  },
  setFontScale: (fontScale) => set({ fontScale }),
  setDataMode: (dataMode) => set({ dataMode }),
  navigate: (view, params) =>
    set((state) => ({
      activeView: view,
      selectedCourseId: params?.courseId ?? state.selectedCourseId,
      selectedLessonId: params?.lessonId ?? state.selectedLessonId,
      selectedAssessmentId: params?.assessmentId ?? state.selectedAssessmentId,
      selectedSimulation: params?.simulation ?? state.selectedSimulation,
    })),
  pushToast: (tone, message) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((state) => ({ toasts: [...state.toasts.slice(-3), { id, tone, message }] }));
    setTimeout(() => {
      set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
    }, 4500);
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));
