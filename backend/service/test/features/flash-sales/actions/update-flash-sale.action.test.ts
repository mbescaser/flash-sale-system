import { Test, TestingModule } from '@nestjs/testing';

import { Response } from '@/core/helpers/entrypoint/utils/response';
import { ActionEvent } from '@/core/action/action.types';
import { ServiceError } from '@/core/errors/service.error';
import { FlashSale } from '@/shared/repositories/flash-sales/flash-sales.types';
import { SERVICE_ERROR_CODES } from '@/shared/constants';
import { UpdateFlashSaleAction } from '@/features/flash-sales/actions/update-flash-sale.action';
import { UpdateFlashSaleUseCase } from '@/features/flash-sales/usecases/update-flash-sale.usecase';
import { UpdateFlashSaleEvent } from '@/features/flash-sales/flash-sales.types';

describe('UpdateFlashSaleAction', () => {
  let action: UpdateFlashSaleAction;
  let useCase: jest.Mocked<UpdateFlashSaleUseCase>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateFlashSaleAction,
        {
          provide: UpdateFlashSaleUseCase,
          useValue: {
            execute: jest.fn(),
          },
        },
      ],
    }).compile();

    action = module.get(UpdateFlashSaleAction);
    useCase = module.get(UpdateFlashSaleUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handle', () => {
    it('should return success response when flash sale is updated', async () => {
      const mockFlashSale: FlashSale = {
        id: '1',
        createdAt: new Date('2024-01-01'),
        startsAt: new Date('2024-06-01T12:00:00Z'),
        endsAt: new Date('2024-06-01T14:00:00Z'),
        status: 'active',
      };
      const event = {
        body: {
          id: '1',
          startsAt: new Date('2024-06-01T12:00:00Z'),
          endsAt: new Date('2024-06-01T14:00:00Z'),
        },
      } as UpdateFlashSaleEvent;

      useCase.execute.mockResolvedValue(mockFlashSale);

      const result = await action.handle(event);

      expect(Response.success(mockFlashSale)).toEqual(result);
      expect(useCase.execute).toHaveBeenCalledWith({
        id: '1',
        startsAt: new Date('2024-06-01T12:00:00Z'),
        endsAt: new Date('2024-06-01T14:00:00Z'),
      });
    });

    it('should propagate ServiceError when flash sale is not found', async () => {
      const event = {
        body: {
          id: '999',
          startsAt: new Date('2024-06-01T12:00:00Z'),
          endsAt: new Date('2024-06-01T14:00:00Z'),
        },
      } as UpdateFlashSaleEvent;

      useCase.execute.mockRejectedValue(
        new ServiceError('Flash sale not found', SERVICE_ERROR_CODES.FLASH_SALE_NOT_FOUND),
      );

      await expect(action.handle(event)).rejects.toMatchObject({
        message: 'Flash sale not found',
        code: SERVICE_ERROR_CODES.FLASH_SALE_NOT_FOUND,
      });
      expect(useCase.execute).toHaveBeenCalledWith({
        id: '999',
        startsAt: new Date('2024-06-01T12:00:00Z'),
        endsAt: new Date('2024-06-01T14:00:00Z'),
      });
    });

    it('should handle usecase errors gracefully', async () => {
      const event = {
        body: {
          id: '1',
          startsAt: new Date('2024-06-01T12:00:00Z'),
          endsAt: new Date('2024-06-01T14:00:00Z'),
        },
      } as UpdateFlashSaleEvent;

      useCase.execute.mockRejectedValue(new Error('Database connection failed'));

      await expect(action.handle(event)).rejects.toThrow('Database connection failed');
      expect(useCase.execute).toHaveBeenCalledWith({
        id: '1',
        startsAt: new Date('2024-06-01T12:00:00Z'),
        endsAt: new Date('2024-06-01T14:00:00Z'),
      });
    });

    it('should handle repository errors', async () => {
      const event = {
        body: {
          id: '1',
          startsAt: new Date('2024-06-01T12:00:00Z'),
          endsAt: new Date('2024-06-01T14:00:00Z'),
        },
      } as ActionEvent<{ body: { id: string; startsAt: Date; endsAt: Date } }>;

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
