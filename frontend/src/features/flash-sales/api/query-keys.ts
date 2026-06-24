export const flashSaleKeys = {
  all: ['flash-sales'] as const,
  detail: (id: string) => ['flash-sales', id] as const,
  purchaseStatus: (flashSaleId: string, productId: string, userIdentifier: string) =>
    ['flash-sales', flashSaleId, 'purchase-status', productId, userIdentifier] as const,
};
