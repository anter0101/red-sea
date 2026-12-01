'use client';

import { useEffect, useState } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Drafts older than this are dropped when the app loads. */
export const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface FormDraft {
  values?: unknown;
  step?: number;
  meta?: Record<string, unknown>;
  updatedAt: number;
}

interface FormDraftsState {
  drafts: Record<string, FormDraft>;
  saveDraft: (key: string, patch: Omit<FormDraft, 'updatedAt'>) => void;
  clearDraft: (key: string) => void;
  clearAll: () => void;
  purgeExpired: (now?: number) => void;
}

/** Drafts are stored per user, so two people sharing a browser never see each other's forms. */
export const draftStorageKey = (userId: string, formKey: string) => `${userId}:${formKey}`;

export const useFormDraftsStore = create<FormDraftsState>()(
  persist(
    (set) => ({
      drafts: {},
      saveDraft: (key, patch) =>
        set((state) => ({
          drafts: {
            ...state.drafts,
            [key]: { ...state.drafts[key], ...patch, updatedAt: Date.now() },
          },
        })),
      clearDraft: (key) =>
        set((state) => {
          if (!(key in state.drafts)) {
            return state;
          }
          const drafts = { ...state.drafts };
          delete drafts[key];
          return { drafts };
        }),
      clearAll: () => set({ drafts: {} }),
      purgeExpired: (now = Date.now()) =>
        set((state) => ({
          drafts: Object.fromEntries(
            Object.entries(state.drafts).filter(
              ([, draft]) => now - draft.updatedAt <= DRAFT_TTL_MS,
            ),
          ),
        })),
    }),
    {
      name: 'form-drafts',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ drafts: state.drafts }),
      onRehydrateStorage: () => (state) => state?.purgeExpired(),
    },
  ),
);

/** localStorage is read after the first render, so forms wait for this before restoring. */
export function useDraftsHydrated(): boolean {
  // On the server there is no localStorage, so zustand does not attach `persist` at all.
  const [hydrated, setHydrated] = useState(
    () => useFormDraftsStore.persist?.hasHydrated() ?? false,
  );

  useEffect(() => {
    const persistApi = useFormDraftsStore.persist;
    if (!persistApi) {
      return;
    }
    if (persistApi.hasHydrated()) {
      setHydrated(true);
    }
    return persistApi.onFinishHydration(() => setHydrated(true));
  }, []);

  return hydrated;
}

/** Removes every saved draft; called on logout. */
export function clearAllFormDrafts(): void {
  try {
    useFormDraftsStore.getState().clearAll();
    localStorage.removeItem('form-drafts');
  } catch {
    // Storage blocked: nothing was saved either.
  }
}
