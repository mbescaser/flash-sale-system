import { Test, TestingModule } from '@nestjs/testing';

import { ServiceError } from '@/core/errors/service.error';
import { FlashSalesRepository } from '@/shared/repositories/flash-sales/flash-sales.repository';
import { FlashSale, ProductByFlashSaleId } from '@/shared/repositories/flash-sales/flash-sales.types';
import { SERVICE_ERROR_CODES } from '@/shared/constants';
import { GetFlashSaleInput } from '@/features/flash-sales/flash-sales.types';
import { GetFlashSaleUseCase } from '@/features/flash-sales/usecases/get-flash-sale.usecase';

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

describe('GetFlashSaleUseCase', () => {
  let useCase: GetFlashSaleUseCase;
  let repository: jest.Mocked<FlashSalesRepository>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetFlashSaleUseCase,
        {
          provide: FlashSalesRepository,
          useValue: {
            getById: jest.fn(),
            getProductsByFlashSaleId: jest.fn(),
          },
        },
      ],
    }).compile();

    useCase = module.get(GetFlashSaleUseCase);
    repository = module.get(FlashSalesRepository);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('execute', () => {
    it('should return flash sale with products when found', async () => {
      const mockFlashSale: FlashSale = {
        id: '1',
        createdAt: new Date('2024-01-01'),
        startsAt: new Date('2024-06-01T12:00:00Z'),
        endsAt: new Date('2024-06-01T13:00:00Z'),
        status: 'active',
      };
      const mockProducts: ProductByFlashSaleId[] = [
        {
          id: '2',
          name: 'Flash Widget',
          imageUrl: 'https://example.com/widget.png',
          unitPrice: '19.99',
          salesPrice: '9.99',
          quantity: 10,
        },
      ];
      const input: GetFlashSaleInput = { id: '1' };

      repository.getById.mockResolvedValue(mockFlashSale);
      repository.getProductsByFlashSaleId.mockResolvedValue(mockProducts);

      const result = await useCase.execute(input);

      expect(result).toEqual({
        ...mockFlashSale,
        products: mockProducts,
      });
      expect(repository.getById).toHaveBeenCalledWith('1');
      expect(repository.getProductsByFlashSaleId).toHaveBeenCalledWith('1');
    });

    it('should throw ServiceError when flash sale is not found', async () => {
      const input: GetFlashSaleInput = { id: '999' };

      repository.getById.mockResolvedValue(null);

      await expectServiceError(useCase.execute(input), {
        message: 'Flash sale not found',
        code: SERVICE_ERROR_CODES.FLASH_SALE_NOT_FOUND,
      });
      expect(repository.getById).toHaveBeenCalledWith('999');
      expect(repository.getProductsByFlashSaleId).not.toHaveBeenCalled();
    });

    it('should propagate non-ServiceError repository failures', async () => {
      const dbError = new Error('Database connection failed');

      repository.getById.mockRejectedValue(dbError);

      await expect(useCase.execute({ id: '1' })).rejects.toBe(dbError);
      expect(repository.getById).toHaveBeenCalledWith('1');
    });
  });
});
