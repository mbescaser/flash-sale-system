import { apiFetch } from '@/lib/api-client';

import type { FlashSale, FlashSaleWithProducts } from '../types';

export function getFlashSales() {
  return apiFetch<FlashSale[]>('/flash-sales');
}

export function getFlashSale(id: string) {
  return apiFetch<FlashSaleWithProducts>(`/flash-sales/${id}`);
}

export type UpdateFlashSaleInput = {
  startsAt: string
  endsAt: string
}

export function updateFlashSale(id: string, input: UpdateFlashSaleInput) {
  return apiFetch<FlashSale>(`/flash-sales/${id}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
}

export type PurchaseInput = {
  flashSaleId: string
  productId: string
  userIdentifier: string
}

export function purchaseProduct(input: PurchaseInput) {
  return apiFetch<{ message: string }>('/purchase', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export type PurchaseStatusInput = {
  flashSaleId: string
  productId: string
  userIdentifier: string
}

export type PurchaseStatus = {
  purchased: boolean
}

export function getPurchaseStatus({
  flashSaleId,
  productId,
  userIdentifier,
}: PurchaseStatusInput) {
  const params = new URLSearchParams({
    userIdentifier,
    productId,
  });

  return apiFetch<PurchaseStatus>(
    `/flash-sales/${flashSaleId}/purchase-status?${params.toString()}`,
  );
}
