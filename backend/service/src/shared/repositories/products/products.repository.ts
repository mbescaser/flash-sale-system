import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'kysely';

import { queryBuilder, toQueryConfig } from '@/shared/database/database.helpers';
import { DatabaseService } from '@/shared/database/database.service';
import { toCamelCasePropertiesDeep } from '@/shared/utils';

import { Product } from './products.types';

@Injectable()
export class ProductsRepository {
  constructor(@Inject(DatabaseService) private databaseService: DatabaseService) {}

  async getAll(): Promise<Product[]> {
    const query = queryBuilder.selectFrom('products').selectAll();
    const result = await this.databaseService.query<Product[]>(
      toQueryConfig(query, 'get-all-products'),
    );

    return result.rows.map((product) => toCamelCasePropertiesDeep(product));
  }

  async getById(id: string): Promise<Product | null> {
    const query = queryBuilder
      .selectFrom('products')
      .selectAll()
      .where('id', '=', id)
      .limit(1);
    const result = await this.databaseService.query<Product[]>(
      toQueryConfig(query, 'get-product-by-id'),
    );

    return result.rows.length > 0 ? toCamelCasePropertiesDeep(result.rows[0]) : null;
  }

  async decrementQuantityById(id: string, quantity: number): Promise<Product | null> {
    const query = queryBuilder
      .updateTable('products')
      .set({ quantity: sql`quantity - ${quantity}` })
      .where('id', '=', id)
      .where('quantity', '>=', quantity)
      .returningAll();
    const result = await this.databaseService.query<Product[]>(
      toQueryConfig(query, 'decrement-product-quantity-by-id'),
    );

    return result.rows.length > 0 ? toCamelCasePropertiesDeep(result.rows[0]) : null;
  }
}
