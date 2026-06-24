import type { Kysely } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  const product = await db
    .insertInto('products')
    .values({
      name: 'Sony WH-1000XM5 Wireless Noise Canceling Headphones',
      unit_price: '399.9900',
      sales_price: '349.9900',
      quantity: 10_000,
      image_url:
        'https://images.unsplash.com/photo-1618366712010-f4ae9c647dcb?w=800&q=80',
    })
    .returning('id')
    .executeTakeFirstOrThrow();

  const flashSale = await db
    .insertInto('flash_sales')
    .values({
      starts_at: new Date('2026-06-23T10:00:00Z'),
      ends_at: new Date('2026-06-23T12:00:00Z'),
    })
    .returning('id')
    .executeTakeFirstOrThrow();

  await db
    .insertInto('flash_sale_products')
    .values({
      flash_sale_id: flashSale.id,
      product_id: product.id,
      sales_price: '279.9900',
    })
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db
    .deleteFrom('flash_sale_products')
    .where('product_id', 'in', (eb: Kysely<any>) =>
      eb
        .selectFrom('products')
        .select('id')
        .where(
          'name',
          '=',
          'Sony WH-1000XM5 Wireless Noise Canceling Headphones',
        ),
    )
    .execute();

  await db
    .deleteFrom('flash_sales')
    .where('starts_at', '=', new Date('2026-06-23T10:00:00Z'))
    .where('ends_at', '=', new Date('2026-06-23T12:00:00Z'))
    .execute();

  await db
    .deleteFrom('products')
    .where('name', '=', 'Sony WH-1000XM5 Wireless Noise Canceling Headphones')
    .execute();
}
