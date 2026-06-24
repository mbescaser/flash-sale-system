import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable('flash_sales')
    .addColumn('id', 'bigint', (col) =>
      col.generatedByDefaultAsIdentity().primaryKey(),
    )
    .addColumn('created_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`now()`),
    )
    .addColumn('starts_at', 'timestamptz', (col) => col.notNull())
    .addColumn('ends_at', 'timestamptz', (col) => col.notNull())
    .execute();

  await db.schema
    .createTable('flash_sale_products')
    .addColumn('id', 'bigint', (col) =>
      col.generatedByDefaultAsIdentity().primaryKey(),
    )
    .addColumn('created_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`now()`),
    )
    .addColumn('flash_sale_id', 'bigint', (col) => col.notNull().references('flash_sales.id'))
    .addColumn('product_id', 'bigint', (col) => col.notNull().references('products.id'))
    .addColumn('sales_price', 'numeric(15, 4)', (col) => col.notNull())
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable('products').execute();
}
