import { Inject, Injectable } from '@nestjs/common';

import { ServiceError } from '@/core/errors/service.error';
import { UseCaseExecutor } from '@/shared/types/common.types';
import { FlashSalesRepository } from '@/shared/repositories/flash-sales/flash-sales.repository';
import { ProductsRepository } from '@/shared/repositories/products/products.repository';
import { CacheService } from '@/shared/cache/cache.service';
import { SERVICE_ERROR_CODES } from '@/shared/constants';

import {
  GetPurchaseStatusInput,
  GetPurchaseStatusResult,
} from '../purchases.types';

@Injectable()
export class GetPurchaseStatusUseCase implements UseCaseExecutor {
  constructor(
    @Inject(ProductsRepository)
    private productsRepository: ProductsRepository,
    @Inject(FlashSalesRepository)
    private flashSalesRepository: FlashSalesRepository,
    @Inject(CacheService)
    private cacheService: CacheService,
  ) {}

  async execute(input: GetPurchaseStatusInput): Promise<GetPurchaseStatusResult> {
    const [product, flashSale, isProductInFlashSale] = await Promise.all([
      this.productsRepository.getById(input.productId),
      this.flashSalesRepository.getById(input.flashSaleId),
      this.flashSalesRepository.isProductInFlashSale(input.flashSaleId, input.productId),
    ]);

    if (!product) {
      throw new ServiceError('Product not found', SERVICE_ERROR_CODES.PRODUCT_NOT_FOUND);
    }

    if (!flashSale) {
      throw new ServiceError('Flash sale not found', SERVICE_ERROR_CODES.FLASH_SALE_NOT_FOUND);
    }

    if (!isProductInFlashSale) {
      throw new ServiceError('Product is not in this flash sale', SERVICE_ERROR_CODES.PRODUCT_NOT_IN_FLASH_SALE);
    }

    const buyersKey = `flash-sale:${flashSale.id}:products:${product.id}:buyers`;
    const purchased = await this.cacheService.sIsMember(
      buyersKey,
      input.userIdentifier,
    );

    return { purchased };
  }
}
