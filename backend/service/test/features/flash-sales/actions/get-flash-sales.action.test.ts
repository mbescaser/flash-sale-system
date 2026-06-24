import { Test, TestingModule } from '@nestjs/testing';

import { Response } from '@/core/helpers/entrypoint/utils/response';
import { FlashSale } from '@/shared/repositories/flash-sales/flash-sales.types';
import { GetFlashSalesAction } from '@/features/flash-sales/actions/get-flash-sales.action';
import { GetFlashSalesUseCase } from '@/features/flash-sales/usecases/get-flash-sales.usecase';

describe('GetFlashSalesAction', () => {
  let action: GetFlashSalesAction;
  let useCase: jest.Mocked<GetFlashSalesUseCase>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetFlashSalesAction,
        {
          provide: GetFlashSalesUseCase,
          useValue: {
            execute: jest.fn(),
          },
        },
      ],
    }).compile();

    action = module.get(GetFlashSalesAction);
    useCase = module.get(GetFlashSalesUseCase);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('handle', () => {
    it('should return success response with flash sales list', async () => {
      const mockFlashSales: FlashSale[] = [
        {
          id: '1',
          createdAt: new Date('2024-01-01'),
          startsAt: new Date('2024-06-01T12:00:00Z'),
          endsAt: new Date('2024-06-01T13:00:00Z'),
          status: 'active',
        },
        {
          id: '2',
          createdAt: new Date('2024-01-02'),
          startsAt: new Date('2024-06-02T12:00:00Z'),
          endsAt: new Date('2024-06-02T13:00:00Z'),
          status: 'upcoming',
        },
      ];

      useCase.execute.mockResolvedValue(mockFlashSales);

      const result = await action.handle();

      expect(Response.success(mockFlashSales)).toEqual(result);
      expect(useCase.execute).toHaveBeenCalledWith();
    });

    it('should return success response with empty array when no flash sales exist', async () => {
      const mockFlashSales: FlashSale[] = [];

      useCase.execute.mockResolvedValue(mockFlashSales);

      const result = await action.handle();

      expect(Response.success([])).toEqual(result);
      expect(useCase.execute).toHaveBeenCalledWith();
    });

    it('should handle repository errors', async () => {
      useCase.execute.mockRejectedValue(new Error('Database connection failed'));

      try {
        await action.handle();
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Database connection failed');
      }
      expect(useCase.execute).toHaveBeenCalledWith();
    });
  });
});
