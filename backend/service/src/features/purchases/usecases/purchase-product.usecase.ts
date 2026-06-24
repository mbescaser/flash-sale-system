import { Inject, Injectable } from '@nestjs/common';

import { ServiceError } from '@/core/errors/service.error';
import { UseCaseExecutor } from '@/shared/types/common.types';
import { FlashSalesRepository } from '@/shared/repositories/flash-sales/flash-sales.repository';
import { ProductsRepository } from '@/shared/repositories/products/products.repository';
import { CacheService } from '@/shared/cache/cache.service';
import { SERVICE_ERROR_CODES } from '@/shared/constants';

import {
  PurchaseProductInput,
  PurchaseProductResult,
} from '../purchases.types';

@Injectable()
export class PurchaseProductUseCase implements UseCaseExecutor {
  constructor(
    @Inject(ProductsRepository)
    private productsRepository: ProductsRepository,
    @Inject(FlashSalesRepository)
    private flashSalesRepository: FlashSalesRepository,
    @Inject(CacheService)
    private cacheService: CacheService,
  ) {}

  async execute(input: PurchaseProductInput): Promise<PurchaseProductResult> {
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

    if (flashSale.status === 'upcoming') {
      throw new ServiceError('Flash sale has not started yet', SERVICE_ERROR_CODES.FLASH_SALE_UPCOMING);
    }

    if (flashSale.status === 'ended') {
      throw new ServiceError('Flash sale has ended', SERVICE_ERROR_CODES.FLASH_SALE_ENDED);
    }

    const buyersKey = `flash-sale:${flashSale.id}:products:${product.id}:buyers`;
    const isMember = await this.cacheService.sIsMember(
      buyersKey,
      input.userIdentifier,
    );

    if (isMember) {
      throw new ServiceError('User already purchased this product in this flash sale', SERVICE_ERROR_CODES.USER_ALREADY_PURCHASED);
    }

    const added = await this.cacheService.sAdd(buyersKey, input.userIdentifier);

    if (!added) {
      throw new ServiceError('User already purchased this product in this flash sale', SERVICE_ERROR_CODES.USER_ALREADY_PURCHASED);
    }

    try {
      const updatedProduct = await this.productsRepository.decrementQuantityById(product.id, 1);

      if (!updatedProduct) {
        throw new ServiceError('Product out of stock', SERVICE_ERROR_CODES.PRODUCT_OUT_OF_STOCK);
      }
    } catch (error) {
      await this.cacheService.sRem(buyersKey, input.userIdentifier);

      throw error;
    }
  }
}
