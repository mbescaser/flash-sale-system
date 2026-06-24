import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { server } from '@/test/msw-server';
import {
  API_URL,
  flashSaleFixture,
  flashSaleWithProductsFixture,
  withComputedStatus,
} from '@/test/fixtures';

import {
  getFlashSale,
  getFlashSales,
  getPurchaseStatus,
  purchaseProduct,
  updateFlashSale,
} from './api';
import { ApiError } from '@/lib/api-client';

describe('flash sales api (integration)', () => {
  it('getFlashSales returns flash sales with computed status', async () => {
    await expect(getFlashSales()).resolves.toEqual([
      withComputedStatus(flashSaleFixture),
    ]);
  });

  it('getFlashSale returns a flash sale with products and computed status', async () => {
    await expect(getFlashSale(flashSaleFixture.id)).resolves.toEqual(
      withComputedStatus(flashSaleWithProductsFixture),
    );
  });

  it('getFlashSale throws ApiError for unknown ids', async () => {
    await expect(getFlashSale('missing')).rejects.toMatchObject({
      name: 'ApiError',
      status: 404,
      message: 'Flash sale not found',
    });
  });

  it('updateFlashSale persists new dates', async () => {
    const input = {
      startsAt: '2026-08-01T00:00:00.000Z',
      endsAt: '2026-09-01T00:00:00.000Z',
    };

    await expect(updateFlashSale(flashSaleFixture.id, input)).resolves.toEqual(
      withComputedStatus({
        ...flashSaleFixture,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
      }),
    );
  });

  it('purchaseProduct completes successfully for active flash sales', async () => {
    await expect(
      purchaseProduct({
        flashSaleId: flashSaleFixture.id,
        productId: 'prod-1',
        userIdentifier: 'user-1',
      }),
    ).resolves.toEqual({ message: 'Purchase successful' });
  });

  it('getPurchaseStatus returns false before purchase and true after', async () => {
    const input = {
      flashSaleId: flashSaleFixture.id,
      productId: 'prod-1',
      userIdentifier: 'status-user',
    };

    await expect(getPurchaseStatus(input)).resolves.toEqual({ purchased: false });

    await purchaseProduct(input);

    await expect(getPurchaseStatus(input)).resolves.toEqual({ purchased: true });
  });

  it('purchaseProduct surfaces already-purchased errors', async () => {
    await expect(
      purchaseProduct({
        flashSaleId: flashSaleFixture.id,
        productId: 'prod-1',
        userIdentifier: 'already-bought',
      }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
      message: 'User already purchased this product in this flash sale',
    });
  });

  it('purchaseProduct rejects upcoming flash sales', async () => {
    await updateFlashSale(flashSaleFixture.id, {
      startsAt: '2099-01-01T00:00:00.000Z',
      endsAt: '2099-02-01T00:00:00.000Z',
    });

    await expect(
      purchaseProduct({
        flashSaleId: flashSaleFixture.id,
        productId: 'prod-1',
        userIdentifier: 'user-1',
      }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      message: 'Flash sale has not started yet',
    });
  });

  it('purchaseProduct rejects ended flash sales', async () => {
    await updateFlashSale(flashSaleFixture.id, {
      startsAt: '2000-01-01T00:00:00.000Z',
      endsAt: '2000-02-01T00:00:00.000Z',
    });

    await expect(
      purchaseProduct({
        flashSaleId: flashSaleFixture.id,
        productId: 'prod-1',
        userIdentifier: 'user-1',
      }),
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      message: 'Flash sale has ended',
    });
  });

  it('propagates server errors from the network layer', async () => {
    server.use(
      http.get(`${API_URL}/flash-sales`, () =>
        HttpResponse.json({ message: 'Service unavailable' }, { status: 503 }),
      ),
    );

    await expect(getFlashSales()).rejects.toEqual(
      expect.objectContaining<Partial<ApiError>>({
        name: 'ApiError',
        status: 503,
        message: 'Service unavailable',
      }),
    );
  });
});
