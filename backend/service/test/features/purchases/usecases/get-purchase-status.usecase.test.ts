import { Test, TestingModule } from '@nestjs/testing';

import { ServiceError } from '@/core/errors/service.error';
import { CacheService } from '@/shared/cache/cache.service';
import { FlashSalesRepository } from '@/shared/repositories/flash-sales/flash-sales.repository';
import { FlashSale } from '@/shared/repositories/flash-sales/flash-sales.types';
import { ProductsRepository } from '@/shared/repositories/products/products.repository';
import { Product } from '@/shared/repositories/products/products.types';
import { SERVICE_ERROR_CODES } from '@/shared/constants';
import { GetPurchaseStatusUseCase } from '@/features/purchases/usecases/get-purchase-status.usecase';
import { GetPurchaseStatusInput } from '@/features/purchases/purchases.types';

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

describe('GetPurchaseStatusUseCase', () => {
  let useCase: GetPurchaseStatusUseCase;
  let productsRepository: jest.Mocked<ProductsRepository>;
  let flashSalesRepository: jest.Mocked<FlashSalesRepository>;
  let cacheService: jest.Mocked<CacheService>;

  const input: GetPurchaseStatusInput = {
    flashSaleId: '1',
    productId: '2',
    userIdentifier: 'user-1',
  };

  const mockProduct: Product = {
    id: '2',
    createdAt: new Date('2024-01-01'),
    name: 'Flash Widget',
    quantity: 10,
    salesPrice: '9.99',
    unitPrice: '19.99',
    imageUrl: null,
  };

  const mockFlashSale: FlashSale = {
    id: '1',
    createdAt: new Date('2024-01-01'),
    startsAt: new Date('2024-06-01T12:00:00Z'),
    endsAt: new Date('2024-06-01T14:00:00Z'),
    status: 'active',
  };

  const buyersKey = 'flash-sale:1:products:2:buyers';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetPurchaseStatusUseCase,
        {
          provide: ProductsRepository,
          useValue: {
            getById: jest.fn(),
          },
        },
        {
          provide: FlashSalesRepository,
          useValue: {
            getById: jest.fn(),
            isProductInFlashSale: jest.fn(),
          },
        },
        {
          provide: CacheService,
          useValue: {
            sIsMember: jest.fn(),
          },
        },
      ],
    }).compile();

    useCase = module.get(GetPurchaseStatusUseCase);
    productsRepository = module.get(ProductsRepository);
    flashSalesRepository = module.get(FlashSalesRepository);
    cacheService = module.get(CacheService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const mockSuccessfulLoad = () => {
    productsRepository.getById.mockResolvedValue(mockProduct);
    flashSalesRepository.getById.mockResolvedValue(mockFlashSale);
    flashSalesRepository.isProductInFlashSale.mockResolvedValue(true);
  };

  describe('execute', () => {
    it('should return purchased true when user is in buyer set', async () => {
      mockSuccessfulLoad();
      cacheService.sIsMember.mockResolvedValue(true);

      await expect(useCase.execute(input)).resolves.toEqual({ purchased: true });

      expect(cacheService.sIsMember).toHaveBeenCalledWith(buyersKey, 'user-1');
    });

    it('should return purchased false when user is not in buyer set', async () => {
      mockSuccessfulLoad();
      cacheService.sIsMember.mockResolvedValue(false);

      await expect(useCase.execute(input)).resolves.toEqual({ purchased: false });

      expect(cacheService.sIsMember).toHaveBeenCalledWith(buyersKey, 'user-1');
    });

    it('should throw ServiceError when product is not found', async () => {
      productsRepository.getById.mockResolvedValue(null);
      flashSalesRepository.getById.mockResolvedValue(mockFlashSale);
      flashSalesRepository.isProductInFlashSale.mockResolvedValue(true);

      await expectServiceError(useCase.execute(input), {
        message: 'Product not found',
        code: SERVICE_ERROR_CODES.PRODUCT_NOT_FOUND,
      });

      expect(cacheService.sIsMember).not.toHaveBeenCalled();
    });

    it('should throw ServiceError when flash sale is not found', async () => {
      productsRepository.getById.mockResolvedValue(mockProduct);
      flashSalesRepository.getById.mockResolvedValue(null);
      flashSalesRepository.isProductInFlashSale.mockResolvedValue(false);

      await expectServiceError(useCase.execute(input), {
        message: 'Flash sale not found',
        code: SERVICE_ERROR_CODES.FLASH_SALE_NOT_FOUND,
      });

      expect(cacheService.sIsMember).not.toHaveBeenCalled();
    });

    it('should throw ServiceError when product is not in flash sale', async () => {
      productsRepository.getById.mockResolvedValue(mockProduct);
      flashSalesRepository.getById.mockResolvedValue(mockFlashSale);
      flashSalesRepository.isProductInFlashSale.mockResolvedValue(false);

      await expectServiceError(useCase.execute(input), {
        message: 'Product is not in this flash sale',
        code: SERVICE_ERROR_CODES.PRODUCT_NOT_IN_FLASH_SALE,
      });

      expect(cacheService.sIsMember).not.toHaveBeenCalled();
    });

    it('should return purchase status even when flash sale has ended', async () => {
      mockSuccessfulLoad();
      flashSalesRepository.getById.mockResolvedValue({
        ...mockFlashSale,
        status: 'ended',
      });
      cacheService.sIsMember.mockResolvedValue(true);

      await expect(useCase.execute(input)).resolves.toEqual({ purchased: true });
    });
  });
});
