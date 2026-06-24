import { Inject, Injectable } from '@nestjs/common';
import { sql } from 'kysely';

import { queryBuilder, toQueryConfig } from '@/shared/database/database.helpers';
import { DatabaseService } from '@/shared/database/database.service';
import { toCamelCasePropertiesDeep, toSnakeCasePropertiesDeep } from '@/shared/utils';

import { FlashSale, ProductByFlashSaleId } from './flash-sales.types';

const flashSaleStatusSql = sql`CASE WHEN flash_sales.starts_at > NOW() THEN 'upcoming' WHEN flash_sales.ends_at <= NOW() THEN 'ended' ELSE 'active' END`.as('status');

@Injectable()
export class FlashSalesRepository {
  constructor(@Inject(DatabaseService) private databaseService: DatabaseService) {}

  async getAll(): Promise<FlashSale[]> {
    const query = queryBuilder
      .selectFrom('flash_sales')
      .selectAll()
      .select([flashSaleStatusSql]);
    const result = await this.databaseService.query<FlashSale[]>(
      toQueryConfig(query, 'get-all-flash-sales'),
    );

    return result.rows.map((flashSale) => toCamelCasePropertiesDeep(flashSale));
  }

  async getById(id: string): Promise<FlashSale | null> {
    const query = queryBuilder
      .selectFrom('flash_sales')
      .selectAll()
      .select([flashSaleStatusSql])
      .where('id', '=', id)
      .limit(1);
    const result = await this.databaseService.query<FlashSale[]>(
      toQueryConfig(query, 'get-flash-sale-by-id'),
    );

    return result.rows.length > 0 ? toCamelCasePropertiesDeep(result.rows[0]) : null;
  }

  async getProductsByFlashSaleId(id: string): Promise<ProductByFlashSaleId[]> {
    const query = queryBuilder
      .selectFrom('flash_sale_products as fsp')
      .where('fsp.flash_sale_id', '=', id)
      .innerJoin('products as p', 'fsp.product_id', 'p.id')
      .select([
        'p.id',
        'p.name',
        'p.image_url',
        'p.unit_price',
        'fsp.sales_price',
        'p.quantity',
      ])
      .orderBy('fsp.sales_price', 'asc');
    const result = await this.databaseService.query<ProductByFlashSaleId[]>(
      toQueryConfig(query, 'get-products-by-flash-sale-id'),
    );

    return result.rows.map((product) => toCamelCasePropertiesDeep(product));
  }

  async updateById(id: string, data: Partial<FlashSale>): Promise<FlashSale | null> {
    const query = queryBuilder
      .updateTable('flash_sales')
      .set(toSnakeCasePropertiesDeep(data))
      .where('id', '=', id)
      .returningAll()
      .returning([flashSaleStatusSql]);
    const result = await this.databaseService.query<FlashSale[]>(
      toQueryConfig(query, 'update-flash-sale-by-id'),
    );

    return result.rows.length > 0 ? toCamelCasePropertiesDeep(result.rows[0]) : null;
  }

  async isProductInFlashSale(flashSaleId: string, productId: string): Promise<boolean> {
    const query = queryBuilder
      .selectFrom('flash_sale_products')
      .select('id')
      .where('flash_sale_id', '=', flashSaleId)
      .where('product_id', '=', productId)
      .limit(1);
    const result = await this.databaseService.query<{ id: string }[]>(
      toQueryConfig(query, 'is-product-in-flash-sale'),
    );

    return result.rows.length > 0;
  }
}
