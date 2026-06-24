import { Inject, Injectable } from '@nestjs/common';

import { ServiceError } from '@/core/errors/service.error';
import { UseCaseExecutor } from '@/shared/types/common.types';
import { FlashSalesRepository } from '@/shared/repositories/flash-sales/flash-sales.repository';
import { SERVICE_ERROR_CODES } from '@/shared/constants';

import { GetFlashSaleInput, GetFlashSaleResult } from '../flash-sales.types';

@Injectable()
export class GetFlashSaleUseCase implements UseCaseExecutor {
  constructor(@Inject(FlashSalesRepository) private flashSalesRepository: FlashSalesRepository) {}

  async execute(input: GetFlashSaleInput): Promise<GetFlashSaleResult> {
    const flashSale = await this.flashSalesRepository.getById(input.id);

    if (!flashSale) {
      throw new ServiceError('Flash sale not found', SERVICE_ERROR_CODES.FLASH_SALE_NOT_FOUND);
    }

    const products = await this.flashSalesRepository.getProductsByFlashSaleId(flashSale.id);

    return {
      ...flashSale,
      products,
    };
  }
}
