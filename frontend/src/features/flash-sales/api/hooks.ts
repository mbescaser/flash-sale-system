import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { getFlashSale, getFlashSales, getPurchaseStatus, purchaseProduct, updateFlashSale, type PurchaseInput, type PurchaseStatusInput, type UpdateFlashSaleInput } from './api';
import { flashSaleKeys } from './query-keys';

export function useFlashSales() {
  return useQuery({
    queryKey: flashSaleKeys.all,
    queryFn: getFlashSales,
  });
}

export function useFlashSale(id: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: flashSaleKeys.detail(id),
    queryFn: () => getFlashSale(id),
    enabled: Boolean(id) && (options?.enabled ?? true),
  });
}

export function usePurchaseStatus(
  input: PurchaseStatusInput,
  options?: { enabled?: boolean },
) {
  const trimmedUserIdentifier = input.userIdentifier.trim();

  return useQuery({
    queryKey: flashSaleKeys.purchaseStatus(
      input.flashSaleId,
      input.productId,
      trimmedUserIdentifier,
    ),
    queryFn: () =>
      getPurchaseStatus({
        ...input,
        userIdentifier: trimmedUserIdentifier,
      }),
    enabled:
      Boolean(input.flashSaleId && input.productId && trimmedUserIdentifier) &&
      (options?.enabled ?? true),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export function usePurchaseProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: PurchaseInput) => purchaseProduct(input),
    onSuccess: (_data, variables) => {
      const trimmedUserIdentifier = variables.userIdentifier.trim();

      queryClient.setQueryData(
        flashSaleKeys.purchaseStatus(
          variables.flashSaleId,
          variables.productId,
          trimmedUserIdentifier,
        ),
        { purchased: true },
      );
      queryClient.invalidateQueries({ queryKey: flashSaleKeys.all });
      queryClient.invalidateQueries({
        queryKey: flashSaleKeys.detail(variables.flashSaleId),
      });
      toast.success('Purchase successful.');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
}

export function useUpdateFlashSale() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...input }: UpdateFlashSaleInput & { id: string }) =>
      updateFlashSale(id, input),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: flashSaleKeys.all });
      queryClient.invalidateQueries({ queryKey: flashSaleKeys.detail(data.id) });
      toast.success('Flash sale dates updated.');
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });
}
