import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { QuickAddAction } from '@/types';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant?: 'success' | 'error' | 'info';
}

interface UIState {
  sidebarCollapsed: boolean;
  mobileDrawerOpen: boolean;
  quickAddOpen: boolean;
  activeQuickAddModal: QuickAddAction;
  searchQuery: string;
  theme: string;
  reducedMotion: boolean;
  toasts: ToastMessage[];
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileDrawerOpen: (open: boolean) => void;
  setQuickAddOpen: (open: boolean) => void;
  openQuickAddModal: (action: QuickAddAction) => void;
  setSearchQuery: (q: string) => void;
  setTheme: (theme: string) => void;
  setReducedMotion: (val: boolean) => void;
  addToast: (toast: Omit<ToastMessage, 'id'>) => void;
  removeToast: (id: string) => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      sidebarCollapsed: false,
      mobileDrawerOpen: false,
      quickAddOpen: false,
      activeQuickAddModal: null,
      searchQuery: '',
      theme: 'baby-pink',
      reducedMotion: false,
      toasts: [],
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),
      setMobileDrawerOpen: (open) => set({ mobileDrawerOpen: open }),
      setQuickAddOpen: (open) => set({ quickAddOpen: open }),
      openQuickAddModal: (action) => set({ activeQuickAddModal: action, quickAddOpen: false }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      setTheme: (theme) => {
        document.documentElement.setAttribute('data-theme', theme);
        set({ theme });
      },
      setReducedMotion: (reducedMotion) => set({ reducedMotion }),
      addToast: (toast) => {
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
        setTimeout(() => {
          set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
        }, 4200);
      },
      removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    }),
    {
      name: 'myspace-ui-storage',
      partialize: (state) => ({
        sidebarCollapsed: state.sidebarCollapsed,
        theme: state.theme,
        reducedMotion: state.reducedMotion,
      }),
    },
  ),
);
