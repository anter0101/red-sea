'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useSession } from 'next-auth/react';
import type { FieldValues, UseFormReturn } from 'react-hook-form';

import {
  draftStorageKey,
  type FormDraft,
  useDraftsHydrated,
  useFormDraftsStore,
} from '@/stores/form-drafts.store';

const SAVE_DELAY_MS = 500;

/** Drops files and blobs (they can't be stored) and the excluded fields. */
export function toDraftValues(values: unknown, exclude: readonly string[] = []): unknown {
  const strip = (value: unknown): unknown => {
    if (typeof File !== 'undefined' && value instanceof File) {
      return undefined;
    }
    if (typeof Blob !== 'undefined' && value instanceof Blob) {
      return undefined;
    }
    if (value instanceof Date) {
      return value.toISOString();
    }
    if (Array.isArray(value)) {
      return value.map(strip);
    }
    if (value && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value)
          .map(([key, inner]) => [key, strip(inner)] as const)
          .filter(([, inner]) => inner !== undefined),
      );
    }
    return value;
  };

  if (!values || typeof values !== 'object') {
    return values;
  }
  const copy = { ...(values as Record<string, unknown>) };
  for (const field of exclude) {
    delete copy[field];
  }
  return strip(copy);
}

/** Every string under a date field becomes a Date, e.g. `createdDate.leftOuter` of a tire. */
function toDates(value: unknown): unknown {
  if (typeof value === 'string' && value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date;
  }
  if (Array.isArray(value)) {
    return value.map(toDates);
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, toDates(inner)]));
  }
  return value;
}

/** Turns the ISO strings of date fields back into Dates, looking inside arrays too. */
export function reviveDraftValues<T>(values: unknown, dateFields: readonly string[] = []): T {
  if (!dateFields.length) {
    return values as T;
  }
  const fields = new Set(dateFields);
  const revive = (value: unknown): unknown => {
    if (Array.isArray(value)) {
      return value.map(revive);
    }
    if (value && typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value).map(([key, inner]) => [
          key,
          fields.has(key) ? toDates(inner) : revive(inner),
        ]),
      );
    }
    return value;
  };
  return revive(values) as T;
}

/**
 * The form's defaults, with '' for text fields that have no default: resetting those to undefined
 * would turn their inputs uncontrolled and leave the old text on screen.
 */
export function blankedDefaults<T>(current: T, defaults: unknown): T {
  const base = (defaults ?? {}) as Record<string, unknown>;
  const values = (current ?? {}) as Record<string, unknown>;
  const blanked: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(values)) {
    if (!(key in base) && typeof value === 'string') {
      blanked[key] = '';
    }
  }
  return blanked as T;
}

function useDraftKey(formKey: string): string | null {
  const { data: session } = useSession();
  const userId = session?.user?.id;
  return userId ? draftStorageKey(String(userId), formKey) : null;
}

interface UseFormDraftOptions<T extends FieldValues> {
  /** Stable name of the form, e.g. `branches:create` or `cars:12:axles`. */
  formKey: string;
  form: UseFormReturn<T>;
  enabled?: boolean;
  /** Restore only once this is true, e.g. after the form's own reset to its defaults. */
  ready?: boolean;
  exclude?: readonly (keyof T & string)[];
  dateFields?: readonly string[];
}

/**
 * Keeps a form's values in the persisted draft store: restores them when the form opens again
 * and saves every change (debounced). Call `clear` after a successful submit.
 */
export function useFormDraft<T extends FieldValues>({
  formKey,
  form,
  enabled = true,
  ready = true,
  exclude = [],
  dateFields = [],
}: UseFormDraftOptions<T>) {
  const key = useDraftKey(formKey);
  const hydrated = useDraftsHydrated();
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const restoredKey = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Callers pass inline arrays, so they are read through refs instead of effect dependencies.
  const excludeRef = useRef(exclude);
  const dateFieldsRef = useRef(dateFields);
  useEffect(() => {
    excludeRef.current = exclude;
    dateFieldsRef.current = dateFields;
  });

  const active = enabled && hydrated && ready && !!key;

  useEffect(() => {
    if (!active || !key || restoredKey.current === key) {
      return;
    }
    restoredKey.current = key;
    const draft = useFormDraftsStore.getState().drafts[key];
    if (!draft?.values) {
      return;
    }
    // keepDefaultValues: "Start over" can still go back to the form's real defaults.
    form.reset(
      { ...form.getValues(), ...reviveDraftValues<T>(draft.values, dateFieldsRef.current) },
      { keepDefaultValues: true },
    );
    setRestoredAt(draft.updatedAt);
  }, [active, key, form]);

  useEffect(() => {
    if (!active || !key) {
      return;
    }
    const subscription = form.watch((values, { name }) => {
      // Resets (no field name) are not user edits: saving them would bring back emptied forms.
      if (!name) {
        return;
      }
      if (timer.current) {
        clearTimeout(timer.current);
      }
      timer.current = setTimeout(() => {
        useFormDraftsStore
          .getState()
          .saveDraft(key, { values: toDraftValues(values, excludeRef.current) });
      }, SAVE_DELAY_MS);
    });
    return () => {
      subscription.unsubscribe();
      if (timer.current) {
        clearTimeout(timer.current);
      }
    };
  }, [active, key, form]);

  const clear = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
    }
    if (key) {
      useFormDraftsStore.getState().clearDraft(key);
    }
    setRestoredAt(null);
  }, [key]);

  const discard = useCallback(() => {
    clear();
    form.reset(blankedDefaults(form.getValues(), form.formState.defaultValues), {
      keepDefaultValues: true,
    });
  }, [clear, form]);

  /** Saves right away, e.g. before navigating to another page that returns here. */
  const saveNow = useCallback(() => {
    if (!active || !key) {
      return;
    }
    if (timer.current) {
      clearTimeout(timer.current);
    }
    useFormDraftsStore
      .getState()
      .saveDraft(key, { values: toDraftValues(form.getValues(), excludeRef.current) });
  }, [active, key, form]);

  return { restoredAt, clear, discard, saveNow };
}

/**
 * Persists a wizard's position (step plus ids or choices) next to the form drafts.
 * `draft` is null until the store has loaded, then the saved state or undefined.
 */
export function useWizardDraft<TMeta extends Record<string, unknown>>(
  formKey: string,
  enabled = true,
) {
  const key = useDraftKey(formKey);
  const hydrated = useDraftsHydrated();
  const ready = enabled && hydrated && !!key;
  const [draft, setDraft] = useState<(FormDraft & { meta?: TMeta }) | null | undefined>(null);

  useEffect(() => {
    if (!ready || !key) {
      return;
    }
    setDraft(
      (useFormDraftsStore.getState().drafts[key] as FormDraft & { meta?: TMeta }) ?? undefined,
    );
  }, [ready, key]);

  const save = useCallback(
    (step: number, meta?: TMeta) => {
      if (!ready || !key) {
        return;
      }
      useFormDraftsStore.getState().saveDraft(key, { step, meta });
    },
    [ready, key],
  );

  const clear = useCallback(() => {
    if (key) {
      useFormDraftsStore.getState().clearDraft(key);
    }
  }, [key]);

  return { draft: ready ? draft : null, save, clear };
}
