import { z } from 'zod';

export const getFlashSaleSchema = z.object({
  id: z.coerce.string().min(1),
});
