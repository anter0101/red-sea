import type { ReactNode } from 'react';

import { useLockedMutation } from '@/hooks/base/locked-mutation';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient();
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useLockedMutation', () => {
  it('sends one request for a quick double call', async () => {
    let resolve: (v: number) => void = () => undefined;
    const mutationFn = jest.fn(() => new Promise<number>((r) => (resolve = r)));
    const { result } = renderHook(() => useLockedMutation({ mutationFn }), { wrapper });

    act(() => {
      result.current.mutate();
      result.current.mutate();
    });
    await act(async () => {
      resolve(1);
    });

    expect(mutationFn).toHaveBeenCalledTimes(1);
  });

  it('allows a new call after the first one finished', async () => {
    const mutationFn = jest.fn(async () => 1);
    const { result } = renderHook(() => useLockedMutation({ mutationFn }), { wrapper });

    await act(async () => {
      await result.current.mutateAsync();
    });
    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(mutationFn).toHaveBeenCalledTimes(2);
  });

  it('returns the running promise to a second mutateAsync', async () => {
    const mutationFn = jest.fn(async () => 5);
    const { result } = renderHook(() => useLockedMutation({ mutationFn }), { wrapper });

    let first: Promise<number> | undefined;
    let second: Promise<number> | undefined;
    act(() => {
      first = result.current.mutateAsync();
      second = result.current.mutateAsync();
    });
    await act(async () => {
      await expect(first).resolves.toBe(5);
      await expect(second).resolves.toBe(5);
    });
    expect(mutationFn).toHaveBeenCalledTimes(1);
  });
});

describe('useLockedMutation in a sequential loop', () => {
  it('runs every item when the next call starts from onSuccess', async () => {
    const mutationFn = jest.fn(async (n: number) => n);
    const { result } = renderHook(() => useLockedMutation({ mutationFn }), { wrapper });

    await act(async () => {
      for (const n of [1, 2, 3]) {
        await new Promise<void>((resolve) => {
          result.current.mutate(n, { onSuccess: () => resolve(), onError: () => resolve() });
        });
      }
    });

    expect(mutationFn).toHaveBeenCalledTimes(3);
  });
});
