import { CamelCasedPropertiesDeep } from 'type-fest';
import { Selectable } from 'kysely';

import { FlashSales } from '@/shared/database/database-generated.types';

import { Product } from '../products/products.types';

export type FlashSale = CamelCasedPropertiesDeep<Selectable<FlashSales>> & { status: 'upcoming' | 'active' | 'ended' };

export type ProductByFlashSaleId = Pick<
  Product,
  'id' | 'name' | 'imageUrl' | 'unitPrice' | 'salesPrice' | 'quantity'
>;
