import { Inject, Injectable } from '@nestjs/common';

import { ServiceError } from '@/core/errors/service.error';
import { UseCaseExecutor } from '@/shared/types/common.types';
import { FlashSalesRepository } from '@/shared/repositories/flash-sales/flash-sales.repository';
import { SERVICE_ERROR_CODES } from '@/shared/constants';

import { UpdateFlashSaleInput, UpdateFlashSaleResult } from '../flash-sales.types';

@Injectable()
export class UpdateFlashSaleUseCase implements UseCaseExecutor {
  constructor(@Inject(FlashSalesRepository) private flashSalesRepository: FlashSalesRepository) {}

  async execute(input: UpdateFlashSaleInput): Promise<UpdateFlashSaleResult> {
    const { id, ...data } = input;

    const flashSale = await this.flashSalesRepository.updateById(id, data);

    if (!flashSale) {
      throw new ServiceError('Flash sale not found', SERVICE_ERROR_CODES.FLASH_SALE_NOT_FOUND);
    }

    return flashSale;
  }
}
