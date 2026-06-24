import { z } from 'zod';

import { ActionEvent } from '@/core/action/action.types';

import { getPurchaseStatusSchema } from './validations/get-purchase-status.validation';
import { purchaseProductSchema } from './validations/purchase-product.validation';

export type PurchaseProductEvent = ActionEvent<{ body: z.infer<typeof purchaseProductSchema> }>;

export type PurchaseProductInput = PurchaseProductEvent['body'];

export type PurchaseProductResult = void;

export type GetPurchaseStatusEvent = ActionEvent<{ body: z.infer<typeof getPurchaseStatusSchema> }>;

export type GetPurchaseStatusInput = GetPurchaseStatusEvent['body'];

export type GetPurchaseStatusResult = {
  purchased: boolean
};
