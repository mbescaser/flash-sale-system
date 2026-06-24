import { z } from 'zod';

import { ActionEvent } from '@/core/action/action.types';
import {
  FlashSale,
  ProductByFlashSaleId,
} from '@/shared/repositories/flash-sales/flash-sales.types';

import { getFlashSaleSchema } from './validations/get-flash-sale.validation';
import { updateFlashSaleSchema } from './validations/update-flash-sale.validation';

export type GetFlashSalesResult = FlashSale[];

export type GetFlashSaleEvent = ActionEvent<{ body: z.infer<typeof getFlashSaleSchema> }>;

export type GetFlashSaleInput = GetFlashSaleEvent['body'];

export type GetFlashSaleResult = FlashSale & {
  products: ProductByFlashSaleId[];
};

export type UpdateFlashSaleEvent = ActionEvent<{ body: z.infer<typeof updateFlashSaleSchema> }>;

export type UpdateFlashSaleInput = UpdateFlashSaleEvent['body'];

export type UpdateFlashSaleResult = FlashSale;
