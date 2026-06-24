import { Test, TestingModule } from '@nestjs/testing';

import { DatabaseService } from '@/shared/database/database.service';
import { ProductsRepository } from '@/shared/repositories/products/products.repository';

describe('ProductsRepository', () => {
  let repository: ProductsRepository;
  let databaseService: jest.Mocked<DatabaseService>;

  const mockProductRow = {
    id: '1',
    created_at: new Date('2024-01-01'),
    name: 'Flash Widget',
    quantity: 10,
    sales_price: '9.99',
    unit_price: '19.99',
    image_url: 'https://example.com/widget.png',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsRepository,
        {
          provide: DatabaseService,
          useValue: {
            query: jest.fn(),
          },
        },
      ],
    }).compile();

    repository = module.get(ProductsRepository);
    databaseService = module.get(DatabaseService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getAll', () => {
    it('should query all products and return camelCase results', async () => {
      databaseService.query.mockResolvedValue({
        rows: [mockProductRow],
        rowCount: 1,
      });

      const result = await repository.getAll();

      expect(databaseService.query).toHaveBeenCalledWith({
        name: 'get-all-products',
        text: 'select * from "products"',
        values: [],
      });
      expect(result).toEqual([
        {
          id: '1',
          createdAt: mockProductRow.created_at,
          name: 'Flash Widget',
          quantity: 10,
          salesPrice: '9.99',
          unitPrice: '19.99',
          imageUrl: 'https://example.com/widget.png',
        },
      ]);
    });

    it('should return empty array when no products exist', async () => {
      databaseService.query.mockResolvedValue({
        rows: [],
        rowCount: 0,
      });

      const result = await repository.getAll();

      expect(result).toEqual([]);
    });
  });

  describe('getById', () => {
    it('should query product by id and return camelCase result', async () => {
      databaseService.query.mockResolvedValue({
        rows: [mockProductRow],
        rowCount: 1,
      });

      const result = await repository.getById('1');

      expect(databaseService.query).toHaveBeenCalledWith({
        name: 'get-product-by-id',
        text: 'select * from "products" where "id" = $1 limit $2',
        values: ['1', 1],
      });
      expect(result).toEqual({
        id: '1',
        createdAt: mockProductRow.created_at,
        name: 'Flash Widget',
        quantity: 10,
        salesPrice: '9.99',
        unitPrice: '19.99',
        imageUrl: 'https://example.com/widget.png',
      });
    });

    it('should return null when product is not found', async () => {
      databaseService.query.mockResolvedValue({
        rows: [],
        rowCount: 0,
      });

      const result = await repository.getById('999');

      expect(result).toBeNull();
    });
  });

  describe('decrementQuantityById', () => {
    it('should decrement quantity and return updated camelCase product', async () => {
      databaseService.query.mockResolvedValue({
        rows: [{ ...mockProductRow, quantity: 9 }],
        rowCount: 1,
      });

      const result = await repository.decrementQuantityById('1', 1);

      expect(databaseService.query).toHaveBeenCalledWith({
        name: 'decrement-product-quantity-by-id',
        text: 'update "products" set "quantity" = quantity - $1 where "id" = $2 and "quantity" >= $3 returning *',
        values: [1, '1', 1],
      });
      expect(result).toEqual({
        id: '1',
        createdAt: mockProductRow.created_at,
        name: 'Flash Widget',
        quantity: 9,
        salesPrice: '9.99',
        unitPrice: '19.99',
        imageUrl: 'https://example.com/widget.png',
      });
    });

    it('should return null when product is out of stock', async () => {
      databaseService.query.mockResolvedValue({
        rows: [],
        rowCount: 0,
      });

      const result = await repository.decrementQuantityById('1', 1);

      expect(result).toBeNull();
    });
  });
});
