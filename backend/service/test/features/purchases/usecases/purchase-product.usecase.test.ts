import { Test, TestingModule } from '@nestjs/testing';

import { ServiceError } from '@/core/errors/service.error';
import { CacheService } from '@/shared/cache/cache.service';
import { FlashSalesRepository } from '@/shared/repositories/flash-sales/flash-sales.repository';
import { FlashSale } from '@/shared/repositories/flash-sales/flash-sales.types';
import { ProductsRepository } from '@/shared/repositories/products/products.repository';
import { Product } from '@/shared/repositories/products/products.types';
import { SERVICE_ERROR_CODES } from '@/shared/constants';
import { PurchaseProductUseCase } from '@/features/purchases/usecases/purchase-product.usecase';
import { PurchaseProductInput } from '@/features/purchases/purchases.types';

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

describe('PurchaseProductUseCase', () => {
  let useCase: PurchaseProductUseCase;
  let productsRepository: jest.Mocked<ProductsRepository>;
  let flashSalesRepository: jest.Mocked<FlashSalesRepository>;
  let cacheService: jest.Mocked<CacheService>;

  const input: PurchaseProductInput = {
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
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2024-06-01T13:00:00Z'));

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PurchaseProductUseCase,
        {
          provide: ProductsRepository,
          useValue: {
            getById: jest.fn(),
            decrementQuantityById: jest.fn(),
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
            sAdd: jest.fn(),
            sRem: jest.fn(),
          },
        },
      ],
    }).compile();

    useCase = module.get(PurchaseProductUseCase);
    productsRepository = module.get(ProductsRepository);
    flashSalesRepository = module.get(FlashSalesRepository);
    cacheService = module.get(CacheService);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  const mockSuccessfulLoad = () => {
    productsRepository.getById.mockResolvedValue(mockProduct);
    flashSalesRepository.getById.mockResolvedValue(mockFlashSale);
    flashSalesRepository.isProductInFlashSale.mockResolvedValue(true);
  };

  describe('execute', () => {
    it('should complete purchase when all checks pass', async () => {
      mockSuccessfulLoad();
      cacheService.sIsMember.mockResolvedValue(false);
      cacheService.sAdd.mockResolvedValue(true);
      productsRepository.decrementQuantityById.mockResolvedValue({
        ...mockProduct,
        quantity: 9,
      });

      await expect(useCase.execute(input)).resolves.toBeUndefined();

      expect(productsRepository.getById).toHaveBeenCalledWith('2');
      expect(flashSalesRepository.getById).toHaveBeenCalledWith('1');
      expect(flashSalesRepository.isProductInFlashSale).toHaveBeenCalledWith('1', '2');
      expect(cacheService.sIsMember).toHaveBeenCalledWith(buyersKey, 'user-1');
      expect(cacheService.sAdd).toHaveBeenCalledWith(buyersKey, 'user-1');
      expect(productsRepository.decrementQuantityById).toHaveBeenCalledWith('2', 1);
      expect(cacheService.sRem).not.toHaveBeenCalled();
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
      expect(cacheService.sAdd).not.toHaveBeenCalled();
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
      expect(cacheService.sAdd).not.toHaveBeenCalled();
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
      expect(cacheService.sAdd).not.toHaveBeenCalled();
    });

    it('should throw ServiceError when flash sale has not started', async () => {
      mockSuccessfulLoad();
      flashSalesRepository.getById.mockResolvedValue({
        ...mockFlashSale,
        status: 'upcoming',
      });

      await expectServiceError(useCase.execute(input), {
        message: 'Flash sale has not started yet',
        code: SERVICE_ERROR_CODES.FLASH_SALE_UPCOMING,
      });

      expect(cacheService.sIsMember).not.toHaveBeenCalled();
    });

    it('should throw ServiceError when flash sale has ended', async () => {
      mockSuccessfulLoad();
      flashSalesRepository.getById.mockResolvedValue({
        ...mockFlashSale,
        status: 'ended',
      });

      await expectServiceError(useCase.execute(input), {
        message: 'Flash sale has ended',
        code: SERVICE_ERROR_CODES.FLASH_SALE_ENDED,
      });

      expect(cacheService.sIsMember).not.toHaveBeenCalled();
    });

    it('should throw ServiceError when user is already a buyer', async () => {
      mockSuccessfulLoad();
      cacheService.sIsMember.mockResolvedValue(true);

      await expectServiceError(useCase.execute(input), {
        message: 'User already purchased this product in this flash sale',
        code: SERVICE_ERROR_CODES.USER_ALREADY_PURCHASED,
      });

      expect(cacheService.sAdd).not.toHaveBeenCalled();
      expect(productsRepository.decrementQuantityById).not.toHaveBeenCalled();
    });

    it('should throw ServiceError when sAdd fails due to duplicate claim', async () => {
      mockSuccessfulLoad();
      cacheService.sIsMember.mockResolvedValue(false);
      cacheService.sAdd.mockResolvedValue(false);

      await expectServiceError(useCase.execute(input), {
        message: 'User already purchased this product in this flash sale',
        code: SERVICE_ERROR_CODES.USER_ALREADY_PURCHASED,
      });

      expect(productsRepository.decrementQuantityById).not.toHaveBeenCalled();
      expect(cacheService.sRem).not.toHaveBeenCalled();
    });

    it('should remove buyer and throw ServiceError when product is out of stock', async () => {
      mockSuccessfulLoad();
      cacheService.sIsMember.mockResolvedValue(false);
      cacheService.sAdd.mockResolvedValue(true);
      productsRepository.decrementQuantityById.mockResolvedValue(null);

      await expectServiceError(useCase.execute(input), {
        message: 'Product out of stock',
        code: SERVICE_ERROR_CODES.PRODUCT_OUT_OF_STOCK,
      });

      expect(cacheService.sRem).toHaveBeenCalledWith(buyersKey, 'user-1');
    });

    it('should remove buyer and rethrow non-ServiceError when decrement fails', async () => {
      mockSuccessfulLoad();
      cacheService.sIsMember.mockResolvedValue(false);
      cacheService.sAdd.mockResolvedValue(true);

      const dbError = new Error('Database connection failed');

      productsRepository.decrementQuantityById.mockRejectedValue(dbError);

      try {
        await useCase.execute(input);
        throw new Error('Expected error to be thrown');
      } catch (error) {
        expect(error).toBe(dbError);
        expect(error).not.toBeInstanceOf(ServiceError);
      }

      expect(cacheService.sRem).toHaveBeenCalledWith(buyersKey, 'user-1');
    });
  });
});
