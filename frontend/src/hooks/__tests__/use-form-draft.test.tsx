import { useForm } from 'react-hook-form';

import {
  blankedDefaults,
  reviveDraftValues,
  toDraftValues,
  useFormDraft,
  useWizardDraft,
} from '@/hooks/use-form-draft';
import { useFormDraftsStore } from '@/stores/form-drafts.store';
import { act, renderHook } from '@testing-library/react';

jest.mock('next-auth/react', () => ({
  useSession: () => ({ data: { user: { id: '7' } }, status: 'authenticated' }),
}));

type Values = { name: string; licenseExpiryDate?: Date; file?: File };

function useDraftedForm(enabled = true) {
  const form = useForm<Values>({ defaultValues: { name: '' } });
  const draft = useFormDraft({
    formKey: 'branches:create',
    form,
    enabled,
    dateFields: ['licenseExpiryDate'],
  });
  return { form, draft };
}

describe('toDraftValues / reviveDraftValues', () => {
  it('drops files and excluded fields and stores dates as ISO strings', () => {
    const date = new Date('2026-01-02T00:00:00.000Z');
    const out = toDraftValues(
      { name: 'A', file: new File(['x'], 'a.png'), secret: 's', nested: [{ d: date }] },
      ['secret'],
    );
    expect(out).toEqual({ name: 'A', nested: [{ d: date.toISOString() }] });
  });

  it('turns date fields back into Dates', () => {
    const out = reviveDraftValues<{ licenseExpiryDate: Date; tires: { createdDate: Date }[] }>(
      {
        licenseExpiryDate: '2026-01-02T00:00:00.000Z',
        tires: [{ createdDate: '2026-02-03T00:00:00.000Z' }],
      },
      ['licenseExpiryDate', 'createdDate'],
    );
    expect(out.licenseExpiryDate).toBeInstanceOf(Date);
    expect(out.tires[0].createdDate).toBeInstanceOf(Date);
  });
});

describe('useFormDraft', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    useFormDraftsStore.getState().clearAll();
  });
  afterEach(() => jest.useRealTimers());

  it('saves edits after a short delay', () => {
    const { result } = renderHook(() => useDraftedForm());
    act(() => result.current.form.setValue('name', 'Main branch'));
    expect(useFormDraftsStore.getState().drafts['7:branches:create']).toBeUndefined();

    act(() => jest.advanceTimersByTime(600));
    expect(useFormDraftsStore.getState().drafts['7:branches:create'].values).toEqual({
      name: 'Main branch',
    });
  });

  it('restores a saved draft and can start over', () => {
    useFormDraftsStore.getState().saveDraft('7:branches:create', {
      values: { name: 'Saved', licenseExpiryDate: '2026-01-02T00:00:00.000Z' },
    });

    const { result } = renderHook(() => useDraftedForm());
    expect(result.current.form.getValues('name')).toBe('Saved');
    expect(result.current.form.getValues('licenseExpiryDate')).toBeInstanceOf(Date);
    expect(result.current.draft.restoredAt).not.toBeNull();

    act(() => result.current.draft.discard());
    expect(result.current.form.getValues('name')).toBe('');
    expect(useFormDraftsStore.getState().drafts['7:branches:create']).toBeUndefined();
  });

  it('does nothing when disabled (edit mode)', () => {
    useFormDraftsStore.getState().saveDraft('7:branches:create', { values: { name: 'Saved' } });
    const { result } = renderHook(() => useDraftedForm(false));
    expect(result.current.form.getValues('name')).toBe('');
  });

  it('does not save a reset after submit as a new draft', () => {
    const { result } = renderHook(() => useDraftedForm());
    act(() => {
      result.current.draft.clear();
      result.current.form.reset({ name: '' });
      jest.advanceTimersByTime(600);
    });
    expect(useFormDraftsStore.getState().drafts['7:branches:create']).toBeUndefined();
  });
});

describe('useWizardDraft', () => {
  beforeEach(() => useFormDraftsStore.getState().clearAll());

  it('saves and returns the step and ids', () => {
    const first = renderHook(() => useWizardDraft<{ carId: number }>('cars:create'));
    expect(first.result.current.draft).toBeUndefined();
    act(() => first.result.current.save(2, { carId: 9 }));

    const second = renderHook(() => useWizardDraft<{ carId: number }>('cars:create'));
    expect(second.result.current.draft).toMatchObject({ step: 2, meta: { carId: 9 } });
  });
});

describe('blankedDefaults', () => {
  it('keeps defaults and blanks text fields that have none', () => {
    expect(
      blankedDefaults({ status: false, chassisNumber: 'CHS-1', axleCount: 4 }, { status: true }),
    ).toEqual({ status: true, chassisNumber: '' });
  });
});
