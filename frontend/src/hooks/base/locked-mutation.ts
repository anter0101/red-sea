import { useCallback, useRef } from 'react';

import {
  type DefaultError,
  type MutateOptions,
  useMutation,
  type UseMutationOptions,
  type UseMutationResult,
} from '@tanstack/react-query';

/**
 * `useMutation` that ignores new calls while one is still running. `isPending` only flips after
 * a re-render, so a quick double click on Save would otherwise send the request twice.
 */
export function useLockedMutation<
  TData = unknown,
  TError = DefaultError,
  TVariables = void,
  TContext = unknown,
>(
  options: UseMutationOptions<TData, TError, TVariables, TContext>,
): UseMutationResult<TData, TError, TVariables, TContext> {
  const mutation = useMutation<TData, TError, TVariables, TContext>(options);
  const inFlight = useRef<Promise<TData> | null>(null);
  const { mutateAsync: rawMutateAsync } = mutation;

  const mutateAsync = useCallback(
    (variables: TVariables, mutateOptions?: MutateOptions<TData, TError, TVariables, TContext>) => {
      if (inFlight.current) {
        return inFlight.current;
      }
      const release = () => {
        inFlight.current = null;
      };
      // Released before the caller's callbacks: code that starts the next request from
      // onSuccess (sequential imports) must not find the lock still held.
      const request = rawMutateAsync(variables, {
        ...mutateOptions,
        onSuccess: (...args) => {
          release();
          return mutateOptions?.onSuccess?.(...args);
        },
        onError: (...args) => {
          release();
          return mutateOptions?.onError?.(...args);
        },
      }).finally(release);
      inFlight.current = request;
      return request;
    },
    [rawMutateAsync],
  );

  const mutate = useCallback(
    (variables: TVariables, mutateOptions?: MutateOptions<TData, TError, TVariables, TContext>) => {
      // Errors are already reported through onError, like useMutation's own mutate.
      mutateAsync(variables, mutateOptions).catch(() => undefined);
    },
    [mutateAsync],
  );

  return { ...mutation, mutate, mutateAsync } as UseMutationResult<
    TData,
    TError,
    TVariables,
    TContext
  >;
}
