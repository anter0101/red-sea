import { DRAFT_TTL_MS, draftStorageKey, useFormDraftsStore } from '@/stores/form-drafts.store';

describe('useFormDraftsStore', () => {
  beforeEach(() => useFormDraftsStore.getState().clearAll());

  it('keys drafts by user', () => {
    const { saveDraft } = useFormDraftsStore.getState();
    saveDraft(draftStorageKey('1', 'branches:create'), { values: { name: 'A' } });
    saveDraft(draftStorageKey('2', 'branches:create'), { values: { name: 'B' } });

    const { drafts } = useFormDraftsStore.getState();
    expect(drafts['1:branches:create'].values).toEqual({ name: 'A' });
    expect(drafts['2:branches:create'].values).toEqual({ name: 'B' });
  });

  it('merges a step update into the saved values', () => {
    const { saveDraft } = useFormDraftsStore.getState();
    saveDraft('1:office', { values: { a: 1 } });
    saveDraft('1:office', { step: 2 });
    expect(useFormDraftsStore.getState().drafts['1:office']).toMatchObject({
      values: { a: 1 },
      step: 2,
    });
  });

  it('drops drafts older than the TTL', () => {
    const { saveDraft, purgeExpired } = useFormDraftsStore.getState();
    saveDraft('1:old', { values: {} });
    saveDraft('1:new', { values: {} });
    const now = Date.now();
    useFormDraftsStore.setState((state) => ({
      drafts: {
        ...state.drafts,
        '1:old': { ...state.drafts['1:old'], updatedAt: now - DRAFT_TTL_MS - 1 },
      },
    }));

    purgeExpired(now);
    expect(Object.keys(useFormDraftsStore.getState().drafts)).toEqual(['1:new']);
  });

  it('clears one draft or all of them', () => {
    const { saveDraft, clearDraft, clearAll } = useFormDraftsStore.getState();
    saveDraft('1:a', { values: {} });
    saveDraft('1:b', { values: {} });
    clearDraft('1:a');
    expect(Object.keys(useFormDraftsStore.getState().drafts)).toEqual(['1:b']);
    clearAll();
    expect(useFormDraftsStore.getState().drafts).toEqual({});
  });
});
