import { sql, type Kysely } from 'kysely';

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable('products')
    .addColumn('id', 'bigint', (col) =>
      col.generatedByDefaultAsIdentity().primaryKey(),
    )
    .addColumn('created_at', 'timestamptz', (col) =>
      col.notNull().defaultTo(sql`now()`),
    )
    .addColumn('name', 'text', (col) => col.notNull())
    .addColumn('unit_price', 'numeric(15, 4)', (col) => col.notNull())
    .addColumn('sales_price', 'numeric(15, 4)', (col) => col.notNull())
    .addColumn('quantity', 'integer', (col) => col.notNull())
    .addColumn('image_url', 'text')
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable('products').execute();
}
