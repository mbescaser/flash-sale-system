import type { FlashSale, FlashSaleWithProducts } from '@/features/flash-sales/types';
import { getFlashSaleStatus } from '@/features/flash-sales/utils/flash-sale-status';

export const API_URL = 'http://localhost:3000';

export const flashSaleFixture: FlashSale = {
  id: 'fs-1',
  startsAt: '2026-06-01T00:00:00.000Z',
  endsAt: '2026-07-01T00:00:00.000Z',
  createdAt: '2026-05-01T00:00:00.000Z',
  status: 'active',
};

export const flashSaleWithProductsFixture: FlashSaleWithProducts = {
  ...flashSaleFixture,
  products: [
    {
      id: 'prod-1',
      name: 'Widget',
      unitPrice: '100.00',
      salesPrice: '79.99',
      imageUrl: 'https://example.com/widget.png',
      quantity: 10,
    },
  ],
};

export function withComputedStatus<T extends FlashSale>(flashSale: T): T {
  return {
    ...flashSale,
    status: getFlashSaleStatus(flashSale.startsAt, flashSale.endsAt),
  };
}
