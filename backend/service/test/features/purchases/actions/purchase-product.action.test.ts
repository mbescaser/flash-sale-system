import { Test, TestingModule } from '@nestjs/testing';

import { Response } from '@/core/helpers/entrypoint/utils/response';
import { ActionEvent } from '@/core/action/action.types';
import { PurchaseProductAction } from '@/features/purchases/actions/purchase-product.action';
import { PurchaseProductUseCase } from '@/features/purchases/usecases/purchase-product.usecase';
import { PurchaseProductEvent } from '@/features/purchases/purchases.types';

describe('PurchaseProductAction', () => {
  let action: PurchaseProductAction;
  let useCase: jest.Mocked<PurchaseProductUseCase>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PurchaseProductAction,
        {
          provide: PurchaseProductUseCase,
          useValue: {
            execute: jest.fn(),
          },
        },
      ],
    }).compile();

    action = module.get(PurchaseProductAction);
    useCase = module.get(PurchaseProductUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handle', () => {
    it('should return success response when purchase succeeds', async () => {
      const event = {
        body: {
          flashSaleId: '1',
          productId: '2',
          userIdentifier: 'user-1',
        },
      } as PurchaseProductEvent;

      useCase.execute.mockResolvedValue(undefined);

      const result = await action.handle(event);

      expect(Response.success()).toEqual(result);
      expect(useCase.execute).toHaveBeenCalledWith({
        flashSaleId: '1',
        productId: '2',
        userIdentifier: 'user-1',
      });
    });

    it('should propagate use case errors', async () => {
      const event = {
        body: {
          flashSaleId: '1',
          productId: '2',
          userIdentifier: 'user-1',
        },
      } as PurchaseProductEvent;

      useCase.execute.mockRejectedValue(new Error('Product out of stock'));

      await expect(action.handle(event)).rejects.toThrow('Product out of stock');
      expect(useCase.execute).toHaveBeenCalledWith(event.body);
    });

    it('should handle repository errors', async () => {
      const event = {
        body: {
          flashSaleId: '1',
          productId: '2',
          userIdentifier: 'user-1',
        },
      } as ActionEvent<{ body: { flashSaleId: string; productId: string; userIdentifier: string } }>;

      useCase.execute.mockRejectedValue(new Error('Database connection failed'));

      try {
        await action.handle(event);
        expect(false).toBe(true);
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Database connection failed');
      }

      expect(useCase.execute).toHaveBeenCalledWith(event.body);
    });
  });
});
