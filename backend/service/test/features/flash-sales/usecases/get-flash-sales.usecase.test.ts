import { Test, TestingModule } from '@nestjs/testing';

import { FlashSalesRepository } from '@/shared/repositories/flash-sales/flash-sales.repository';
import { FlashSale } from '@/shared/repositories/flash-sales/flash-sales.types';
import { GetFlashSalesUseCase } from '@/features/flash-sales/usecases/get-flash-sales.usecase';

describe('GetFlashSalesUseCase', () => {
  let useCase: GetFlashSalesUseCase;
  let repository: jest.Mocked<FlashSalesRepository>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetFlashSalesUseCase,
        {
          provide: FlashSalesRepository,
          useValue: {
            getAll: jest.fn(),
          },
        },
      ],
    }).compile();

    useCase = module.get(GetFlashSalesUseCase);
    repository = module.get(FlashSalesRepository);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('execute', () => {
    it('should return list of flash sales', async () => {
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

      repository.getAll.mockResolvedValue(mockFlashSales);

      const result = await useCase.execute();

      expect(result).toEqual(mockFlashSales);
      expect(repository.getAll).toHaveBeenCalledWith();
    });

    it('should return empty array when no flash sales exist', async () => {
      const mockFlashSales: FlashSale[] = [];

      repository.getAll.mockResolvedValue(mockFlashSales);

      const result = await useCase.execute();

      expect(result).toEqual([]);
      expect(repository.getAll).toHaveBeenCalledWith();
    });

    it('should handle repository errors', async () => {
      repository.getAll.mockRejectedValue(new Error('Database connection failed'));

      await expect(useCase.execute()).rejects.toThrow('Database connection failed');
      expect(repository.getAll).toHaveBeenCalledWith();
    });

    it('should handle single flash sale scenario', async () => {
      const mockFlashSales: FlashSale[] = [
        {
          id: '1',
          createdAt: new Date('2024-01-01'),
          startsAt: new Date('2024-06-01T12:00:00Z'),
          endsAt: new Date('2024-06-01T13:00:00Z'),
          status: 'ended',
        },
      ];

      repository.getAll.mockResolvedValue(mockFlashSales);

      const result = await useCase.execute();

      expect(result).toEqual(mockFlashSales);
      expect(result).toHaveLength(1);
      expect(repository.getAll).toHaveBeenCalledWith();
    });
  });
});
