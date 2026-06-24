import { http, HttpResponse } from 'msw';

import type { FlashSale, FlashSaleWithProducts } from '@/features/flash-sales/types';

import {
  API_URL,
  flashSaleWithProductsFixture,
  withComputedStatus,
} from './fixtures';

function createInitialState(): FlashSaleWithProducts {
  return structuredClone(flashSaleWithProductsFixture);
}

let flashSaleState = createInitialState();
const purchasedUsers = new Set<string>();

export function resetFlashSaleHandlers() {
  flashSaleState = createInitialState();
  purchasedUsers.clear();
}

function toListItem(state: FlashSaleWithProducts): FlashSale {
  const { products: _products, ...flashSale } = state;

  return withComputedStatus(flashSale);
}

export const handlers = [
  http.get(`${API_URL}/flash-sales`, () => {
    return HttpResponse.json([toListItem(flashSaleState)]);
  }),

  http.get(`${API_URL}/flash-sales/:id`, ({ params }) => {
    if (params.id === flashSaleState.id) {
      return HttpResponse.json(withComputedStatus(flashSaleState));
    }

    return HttpResponse.json(
      { message: 'Flash sale not found' },
      { status: 404 },
    );
  }),

  http.get(`${API_URL}/flash-sales/:id/purchase-status`, ({ params, request }) => {
    if (params.id !== flashSaleState.id) {
      return HttpResponse.json(
        { message: 'Flash sale not found' },
        { status: 404 },
      );
    }

    const url = new URL(request.url);
    const userIdentifier = url.searchParams.get('userIdentifier');
    const productId = url.searchParams.get('productId');

    if (!userIdentifier || !productId) {
      return HttpResponse.json(
        { message: 'userIdentifier and productId are required' },
        { status: 400 },
      );
    }

    if (productId !== flashSaleState.products[0]?.id) {
      return HttpResponse.json(
        { message: 'Product not found' },
        { status: 404 },
      );
    }

    return HttpResponse.json({
      purchased: purchasedUsers.has(userIdentifier),
    });
  }),

  http.put(`${API_URL}/flash-sales/:id`, async ({ params, request }) => {
    if (params.id !== flashSaleState.id) {
      return HttpResponse.json(
        { message: 'Flash sale not found' },
        { status: 404 },
      );
    }

    const body = (await request.json()) as {
      startsAt: string
      endsAt: string
    };

    flashSaleState = {
      ...flashSaleState,
      startsAt: body.startsAt,
      endsAt: body.endsAt,
    };

    return HttpResponse.json(toListItem(flashSaleState));
  }),

  http.post(`${API_URL}/purchase`, async ({ request }) => {
    const body = (await request.json()) as {
      flashSaleId: string
      productId: string
      userIdentifier: string
    };

    if (body.userIdentifier === 'already-bought') {
      return HttpResponse.json(
        { message: 'User already purchased this product in this flash sale' },
        { status: 409 },
      );
    }

    if (body.flashSaleId !== flashSaleState.id) {
      return HttpResponse.json(
        { message: 'Flash sale not found' },
        { status: 404 },
      );
    }

    const flashSale = withComputedStatus(flashSaleState);

    if (flashSale.status === 'upcoming') {
      return HttpResponse.json(
        { message: 'Flash sale has not started yet' },
        { status: 400 },
      );
    }

    if (flashSale.status === 'ended') {
      return HttpResponse.json(
        { message: 'Flash sale has ended' },
        { status: 400 },
      );
    }

    purchasedUsers.add(body.userIdentifier);

    return HttpResponse.json({ message: 'Purchase successful' });
  }),
];
