import { Test, TestingModule } from '@nestjs/testing';

import { Response } from '@/core/helpers/entrypoint/utils/response';
import { ActionEvent } from '@/core/action/action.types';
import { ServiceError } from '@/core/errors/service.error';
import { ProductByFlashSaleId } from '@/shared/repositories/flash-sales/flash-sales.types';
import { SERVICE_ERROR_CODES } from '@/shared/constants';
import { GetFlashSaleAction } from '@/features/flash-sales/actions/get-flash-sale.action';
import { GetFlashSaleUseCase } from '@/features/flash-sales/usecases/get-flash-sale.usecase';
import { GetFlashSaleEvent, GetFlashSaleResult } from '@/features/flash-sales/flash-sales.types';

describe('GetFlashSaleAction', () => {
  let action: GetFlashSaleAction;
  let useCase: jest.Mocked<GetFlashSaleUseCase>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetFlashSaleAction,
        {
          provide: GetFlashSaleUseCase,
          useValue: {
            execute: jest.fn(),
          },
        },
      ],
    }).compile();

    action = module.get(GetFlashSaleAction);
    useCase = module.get(GetFlashSaleUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handle', () => {
    it('should return success response when flash sale is found', async () => {
      const mockFlashSale: GetFlashSaleResult = {
        id: '1',
        createdAt: new Date('2024-01-01'),
        startsAt: new Date('2024-06-01T12:00:00Z'),
        endsAt: new Date('2024-06-01T13:00:00Z'),
        status: 'active',
        products: [
          {
            id: '2',
            name: 'Flash Widget',
            imageUrl: 'https://example.com/widget.png',
            unitPrice: '19.99',
            salesPrice: '9.99',
            quantity: 10,
          } satisfies ProductByFlashSaleId,
        ],
      };
      const event = {
        body: { id: '1' },
      } as GetFlashSaleEvent;

      useCase.execute.mockResolvedValue(mockFlashSale);

      const result = await action.handle(event);

      expect(Response.success(mockFlashSale)).toEqual(result);
      expect(useCase.execute).toHaveBeenCalledWith({ id: '1' });
    });

    it('should propagate ServiceError when flash sale is not found', async () => {
      const event = {
        body: { id: '999' },
      } as GetFlashSaleEvent;

      useCase.execute.mockRejectedValue(
        new ServiceError('Flash sale not found', SERVICE_ERROR_CODES.FLASH_SALE_NOT_FOUND),
      );

      await expect(action.handle(event)).rejects.toMatchObject({
        message: 'Flash sale not found',
        code: SERVICE_ERROR_CODES.FLASH_SALE_NOT_FOUND,
      });
      expect(useCase.execute).toHaveBeenCalledWith({ id: '999' });
    });

    it('should handle usecase errors gracefully', async () => {
      const event = {
        body: { id: '1' },
      } as GetFlashSaleEvent;

      useCase.execute.mockRejectedValue(new Error('Database connection failed'));

      await expect(action.handle(event)).rejects.toThrow('Database connection failed');
      expect(useCase.execute).toHaveBeenCalledWith({ id: '1' });
    });

    it('should handle repository errors', async () => {
      const event = {
        body: { id: '1' },
      } as ActionEvent<{ body: { id: string } }>;

      useCase.execute.mockRejectedValue(new Error('Database connection failed'));

      try {
        await action.handle(event);
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Database connection failed');
      }
      expect(useCase.execute).toHaveBeenCalledWith(event.body);
    });
  });
});
