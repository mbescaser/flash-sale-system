import { z } from 'zod';

export const purchaseProductSchema = z.object({
  flashSaleId: z.coerce.string().min(1),
  productId: z.coerce.string().min(1),
  userIdentifier: z.string().min(1),
});
