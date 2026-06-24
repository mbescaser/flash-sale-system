import { Test, TestingModule } from '@nestjs/testing';
import { sql } from 'kysely';

import { queryBuilder, toQueryConfig } from '@/shared/database/database.helpers';
import { DatabaseService } from '@/shared/database/database.service';
import { FlashSalesRepository } from '@/shared/repositories/flash-sales/flash-sales.repository';
import { FlashSale } from '@/shared/repositories/flash-sales/flash-sales.types';

const flashSaleStatusSql = sql`CASE WHEN flash_sales.starts_at > NOW() THEN 'upcoming' WHEN flash_sales.ends_at <= NOW() THEN 'ended' ELSE 'active' END`.as(
  'status',
);

const getAllQueryConfig = toQueryConfig(
  queryBuilder.selectFrom('flash_sales').selectAll().select([flashSaleStatusSql]),
  'get-all-flash-sales',
);

const getByIdQueryConfig = (id: string) =>
  toQueryConfig(
    queryBuilder
      .selectFrom('flash_sales')
      .selectAll()
      .select([flashSaleStatusSql])
      .where('id', '=', id)
      .limit(1),
    'get-flash-sale-by-id',
  );

const updateByIdQueryConfig = (id: string, startsAt: Date, endsAt: Date) =>
  toQueryConfig(
    queryBuilder
      .updateTable('flash_sales')
      .set({ starts_at: startsAt, ends_at: endsAt })
      .where('id', '=', id)
      .returningAll()
      .returning([flashSaleStatusSql]),
    'update-flash-sale-by-id',
  );

describe('FlashSalesRepository', () => {
  let repository: FlashSalesRepository;
  let databaseService: jest.Mocked<DatabaseService>;

  const mockFlashSaleRow = {
    id: '1',
    created_at: new Date('2024-01-01'),
    starts_at: new Date('2024-06-01T12:00:00Z'),
    ends_at: new Date('2024-06-01T14:00:00Z'),
    status: 'active',
  };

  const toFlashSale = (row: typeof mockFlashSaleRow): FlashSale => ({
    id: row.id,
    createdAt: row.created_at,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status as FlashSale['status'],
  });

  const mockFlashSaleProductRow = {
    id: '2',
    name: 'Flash Widget',
    image_url: 'https://example.com/widget.png',
    unit_price: '19.99',
    sales_price: '9.99',
    quantity: 10,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FlashSalesRepository,
        {
          provide: DatabaseService,
          useValue: {
            query: jest.fn(),
          },
        },
      ],
    }).compile();

    repository = module.get(FlashSalesRepository);
    databaseService = module.get(DatabaseService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getAll', () => {
    it('should query all flash sales and return camelCase results', async () => {
      databaseService.query.mockResolvedValue({
        rows: [mockFlashSaleRow],
        rowCount: 1,
      });

      const result = await repository.getAll();

      expect(databaseService.query).toHaveBeenCalledWith(getAllQueryConfig);
      expect(result).toEqual([toFlashSale(mockFlashSaleRow)]);
    });

    it('should return empty array when no flash sales exist', async () => {
      databaseService.query.mockResolvedValue({
        rows: [],
        rowCount: 0,
      });

      const result = await repository.getAll();

      expect(result).toEqual([]);
    });
  });

  describe('getById', () => {
    it('should query flash sale by id and return camelCase result', async () => {
      databaseService.query.mockResolvedValue({
        rows: [mockFlashSaleRow],
        rowCount: 1,
      });

      const result = await repository.getById('1');

      expect(databaseService.query).toHaveBeenCalledWith(getByIdQueryConfig('1'));
      expect(result).toEqual(toFlashSale(mockFlashSaleRow));
    });

    it.each([
      ['upcoming', '2024-07-01T12:00:00Z', '2024-07-01T14:00:00Z'],
      ['active', '2024-06-01T12:00:00Z', '2024-06-01T14:00:00Z'],
      ['ended', '2024-05-01T12:00:00Z', '2024-05-01T14:00:00Z'],
    ] as const)(
      'should return computed status "%s" from query result',
      async (status, startsAt, endsAt) => {
        const row = {
          ...mockFlashSaleRow,
          starts_at: new Date(startsAt),
          ends_at: new Date(endsAt),
          status,
        };

        databaseService.query.mockResolvedValue({
          rows: [row],
          rowCount: 1,
        });

        const result = await repository.getById('1');

        expect(result).toEqual(toFlashSale(row));
      },
    );

    it('should return null when flash sale is not found', async () => {
      databaseService.query.mockResolvedValue({
        rows: [],
        rowCount: 0,
      });

      const result = await repository.getById('999');

      expect(result).toBeNull();
    });
  });

  describe('getProductsByFlashSaleId', () => {
    it('should query products for flash sale and return camelCase results', async () => {
      databaseService.query.mockResolvedValue({
        rows: [mockFlashSaleProductRow],
        rowCount: 1,
      });

      const result = await repository.getProductsByFlashSaleId('1');

      expect(databaseService.query).toHaveBeenCalledWith({
        name: 'get-products-by-flash-sale-id',
        text: 'select "p"."id", "p"."name", "p"."image_url", "p"."unit_price", "fsp"."sales_price", "p"."quantity" from "flash_sale_products" as "fsp" inner join "products" as "p" on "fsp"."product_id" = "p"."id" where "fsp"."flash_sale_id" = $1 order by "fsp"."sales_price" asc',
        values: ['1'],
      });
      expect(result).toEqual([
        {
          id: '2',
          name: 'Flash Widget',
          imageUrl: 'https://example.com/widget.png',
          unitPrice: '19.99',
          salesPrice: '9.99',
          quantity: 10,
        },
      ]);
    });

    it('should return empty array when flash sale has no products', async () => {
      databaseService.query.mockResolvedValue({
        rows: [],
        rowCount: 0,
      });

      const result = await repository.getProductsByFlashSaleId('999');

      expect(result).toEqual([]);
    });
  });

  describe('updateById', () => {
    it('should update flash sale and return camelCase result', async () => {
      const startsAt = new Date('2024-06-01T10:00:00Z');
      const endsAt = new Date('2024-06-01T16:00:00Z');

      databaseService.query.mockResolvedValue({
        rows: [{
          ...mockFlashSaleRow,
          starts_at: startsAt,
          ends_at: endsAt,
        }],
        rowCount: 1,
      });

      const result = await repository.updateById('1', { startsAt, endsAt });

      expect(databaseService.query).toHaveBeenCalledWith(updateByIdQueryConfig('1', startsAt, endsAt));
      expect(result).toEqual(
        toFlashSale({
          ...mockFlashSaleRow,
          starts_at: startsAt,
          ends_at: endsAt,
        }),
      );
    });

    it('should return null when flash sale is not found', async () => {
      databaseService.query.mockResolvedValue({
        rows: [],
        rowCount: 0,
      });

      const result = await repository.updateById('999', {
        startsAt: new Date('2024-06-01T10:00:00Z'),
        endsAt: new Date('2024-06-01T16:00:00Z'),
      });

      expect(result).toBeNull();
    });
  });

  describe('isProductInFlashSale', () => {
    it('should return true when product is linked to flash sale', async () => {
      databaseService.query.mockResolvedValue({
        rows: [{ id: '10' }],
        rowCount: 1,
      });

      const result = await repository.isProductInFlashSale('1', '2');

      expect(databaseService.query).toHaveBeenCalledWith({
        name: 'is-product-in-flash-sale',
        text: 'select "id" from "flash_sale_products" where "flash_sale_id" = $1 and "product_id" = $2 limit $3',
        values: ['1', '2', 1],
      });
      expect(result).toBe(true);
    });

    it('should return false when product is not linked to flash sale', async () => {
      databaseService.query.mockResolvedValue({
        rows: [],
        rowCount: 0,
      });

      const result = await repository.isProductInFlashSale('1', '999');

      expect(result).toBe(false);
    });
  });
});
