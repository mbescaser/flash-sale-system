import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  flashSaleFixture,
  flashSaleWithProductsFixture,
  withComputedStatus,
} from '@/test/fixtures';

import { flashSaleKeys } from './query-keys';
import {
  useFlashSale,
  useFlashSales,
  usePurchaseProduct,
  useUpdateFlashSale,
} from './hooks';

const toastSuccess = vi.fn();
const toastError = vi.fn();

vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: (...args: unknown[]) => toastError(...args),
  },
}));

function createWrapper(queryClient: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

describe('flash sales hooks', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    toastSuccess.mockReset();
    toastError.mockReset();
  });

  it('useFlashSales loads flash sales', async () => {
    const { result } = renderHook(() => useFlashSales(), {
      wrapper: createWrapper(queryClient),
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual([withComputedStatus(flashSaleFixture)]);
  });

  it('useFlashSale loads a flash sale when enabled', async () => {
    const { result } = renderHook(
      () => useFlashSale(flashSaleFixture.id),
      { wrapper: createWrapper(queryClient) },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(
      withComputedStatus(flashSaleWithProductsFixture),
    );
  });

  it('useFlashSale stays idle when disabled', () => {
    const { result } = renderHook(
      () => useFlashSale(flashSaleFixture.id, { enabled: false }),
      { wrapper: createWrapper(queryClient) },
    );

    expect(result.current.fetchStatus).toBe('idle');
    expect(result.current.data).toBeUndefined();
  });

  it('usePurchaseProduct succeeds and invalidates caches', async () => {
    await queryClient.prefetchQuery({
      queryKey: flashSaleKeys.all,
      queryFn: async () => [flashSaleFixture],
    });
    await queryClient.prefetchQuery({
      queryKey: flashSaleKeys.detail(flashSaleFixture.id),
      queryFn: async () => flashSaleWithProductsFixture,
    });

    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const { result } = renderHook(() => usePurchaseProduct(), {
      wrapper: createWrapper(queryClient),
    });

    result.current.mutate({
      flashSaleId: flashSaleFixture.id,
      productId: 'prod-1',
      userIdentifier: 'user-1',
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(toastSuccess).toHaveBeenCalledWith('Purchase successful.');
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: flashSaleKeys.all,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: flashSaleKeys.detail(flashSaleFixture.id),
    });
  });

  it('usePurchaseProduct shows an error toast on failure', async () => {
    const { result } = renderHook(() => usePurchaseProduct(), {
      wrapper: createWrapper(queryClient),
    });

    result.current.mutate({
      flashSaleId: flashSaleFixture.id,
      productId: 'prod-1',
      userIdentifier: 'already-bought',
    });

    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(toastError).toHaveBeenCalledWith(
      'User already purchased this product in this flash sale',
    );
  });

  it('useUpdateFlashSale updates dates and invalidates caches', async () => {
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const input = {
      startsAt: '2026-08-01T00:00:00.000Z',
      endsAt: '2026-09-01T00:00:00.000Z',
    };

    const { result } = renderHook(() => useUpdateFlashSale(), {
      wrapper: createWrapper(queryClient),
    });

    result.current.mutate({ id: flashSaleFixture.id, ...input });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(
      withComputedStatus({
        ...flashSaleFixture,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
      }),
    );
    expect(toastSuccess).toHaveBeenCalledWith('Flash sale dates updated.');
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: flashSaleKeys.all,
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: flashSaleKeys.detail(flashSaleFixture.id),
    });
  });
});
