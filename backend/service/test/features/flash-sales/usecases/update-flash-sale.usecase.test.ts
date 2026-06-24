import { Test, TestingModule } from '@nestjs/testing';

import { ServiceError } from '@/core/errors/service.error';
import { FlashSalesRepository } from '@/shared/repositories/flash-sales/flash-sales.repository';
import { FlashSale } from '@/shared/repositories/flash-sales/flash-sales.types';
import { SERVICE_ERROR_CODES } from '@/shared/constants';
import { UpdateFlashSaleInput } from '@/features/flash-sales/flash-sales.types';
import { UpdateFlashSaleUseCase } from '@/features/flash-sales/usecases/update-flash-sale.usecase';

const expectServiceError = async (
  promise: Promise<unknown>,
  expected: { message: string; code: string },
) => {
  try {
    await promise;
    throw new Error('Expected ServiceError to be thrown');
  } catch (error) {
    expect(error).toBeInstanceOf(ServiceError);
    expect(error).toMatchObject(expected);
  }
};

describe('UpdateFlashSaleUseCase', () => {
  let useCase: UpdateFlashSaleUseCase;
  let repository: jest.Mocked<FlashSalesRepository>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UpdateFlashSaleUseCase,
        {
          provide: FlashSalesRepository,
          useValue: {
            updateById: jest.fn(),
          },
        },
      ],
    }).compile();

    useCase = module.get(UpdateFlashSaleUseCase);
    repository = module.get(FlashSalesRepository);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('execute', () => {
    it('should return updated flash sale when found', async () => {
      const mockFlashSale: FlashSale = {
        id: '1',
        createdAt: new Date('2024-01-01'),
        startsAt: new Date('2024-06-01T12:00:00Z'),
        endsAt: new Date('2024-06-01T14:00:00Z'),
        status: 'active',
      };
      const input: UpdateFlashSaleInput = {
        id: '1',
        startsAt: new Date('2024-06-01T12:00:00Z'),
        endsAt: new Date('2024-06-01T14:00:00Z'),
      };

      repository.updateById.mockResolvedValue(mockFlashSale);

      const result = await useCase.execute(input);

      expect(result).toEqual(mockFlashSale);
      expect(repository.updateById).toHaveBeenCalledWith('1', {
        startsAt: new Date('2024-06-01T12:00:00Z'),
        endsAt: new Date('2024-06-01T14:00:00Z'),
      });
    });

    it('should throw ServiceError when flash sale is not found', async () => {
      const input: UpdateFlashSaleInput = {
        id: '999',
        startsAt: new Date('2024-06-01T12:00:00Z'),
        endsAt: new Date('2024-06-01T14:00:00Z'),
      };

      repository.updateById.mockResolvedValue(null);

      await expectServiceError(useCase.execute(input), {
        message: 'Flash sale not found',
        code: SERVICE_ERROR_CODES.FLASH_SALE_NOT_FOUND,
      });
    });

    it('should propagate non-ServiceError repository failures', async () => {
      const dbError = new Error('Database connection failed');

      repository.updateById.mockRejectedValue(dbError);

      const input: UpdateFlashSaleInput = {
        id: '1',
        startsAt: new Date('2024-06-01T12:00:00Z'),
        endsAt: new Date('2024-06-01T14:00:00Z'),
      };

      await expect(useCase.execute(input)).rejects.toBe(dbError);
    });
  });
});
