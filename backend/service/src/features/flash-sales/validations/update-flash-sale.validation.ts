import { z } from 'zod';

export const updateFlashSaleSchema = z.object({
  id: z.coerce.string().min(1),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
}).refine(
  (data) => data.startsAt < data.endsAt,
  { message: 'endsAt must be after startsAt', path: ['endsAt'] },
);
