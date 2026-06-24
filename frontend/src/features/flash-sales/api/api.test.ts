import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  flashSaleFixture,
  flashSaleWithProductsFixture,
} from '@/test/fixtures';

import {
  getFlashSale,
  getFlashSales,
  getPurchaseStatus,
  purchaseProduct,
  updateFlashSale,
} from './api';

vi.mock('@/lib/api-client', () => ({
  apiFetch: vi.fn(),
}));

import { apiFetch } from '@/lib/api-client';

const mockedApiFetch = vi.mocked(apiFetch);

describe('flash sales api', () => {
  beforeEach(() => {
    mockedApiFetch.mockReset();
  });

  it('getFlashSales calls GET /flash-sales', async () => {
    mockedApiFetch.mockResolvedValue([flashSaleFixture]);

    await expect(getFlashSales()).resolves.toEqual([flashSaleFixture]);
    expect(mockedApiFetch).toHaveBeenCalledWith('/flash-sales');
  });

  it('getFlashSale calls GET /flash-sales/:id', async () => {
    mockedApiFetch.mockResolvedValue(flashSaleWithProductsFixture);

    await expect(getFlashSale('fs-1')).resolves.toEqual(
      flashSaleWithProductsFixture,
    );
    expect(mockedApiFetch).toHaveBeenCalledWith('/flash-sales/fs-1');
  });

  it('updateFlashSale calls PUT /flash-sales/:id with dates', async () => {
    const input = {
      startsAt: '2026-07-01T00:00:00.000Z',
      endsAt: '2026-08-01T00:00:00.000Z',
    };
    mockedApiFetch.mockResolvedValue({ ...flashSaleFixture, ...input });

    await expect(updateFlashSale('fs-1', input)).resolves.toEqual({
      ...flashSaleFixture,
      ...input,
    });
    expect(mockedApiFetch).toHaveBeenCalledWith('/flash-sales/fs-1', {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  });

  it('purchaseProduct calls POST /purchase with purchase payload', async () => {
    const input = {
      flashSaleId: 'fs-1',
      productId: 'prod-1',
      userIdentifier: 'user-1',
    };
    mockedApiFetch.mockResolvedValue({ message: 'Purchase successful' });

    await expect(purchaseProduct(input)).resolves.toEqual({
      message: 'Purchase successful',
    });
    expect(mockedApiFetch).toHaveBeenCalledWith('/purchase', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  });

  it('getPurchaseStatus calls GET /flash-sales/:id/purchase-status with query params', async () => {
    const input = {
      flashSaleId: 'fs-1',
      productId: 'prod-1',
      userIdentifier: 'user-1',
    };
    mockedApiFetch.mockResolvedValue({ purchased: true });

    await expect(getPurchaseStatus(input)).resolves.toEqual({ purchased: true });
    expect(mockedApiFetch).toHaveBeenCalledWith(
      '/flash-sales/fs-1/purchase-status?userIdentifier=user-1&productId=prod-1',
    );
  });
});
