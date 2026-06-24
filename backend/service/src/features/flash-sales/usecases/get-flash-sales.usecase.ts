import { Inject, Injectable } from '@nestjs/common';

import { UseCaseExecutor } from '@/shared/types/common.types';
import { FlashSalesRepository } from '@/shared/repositories/flash-sales/flash-sales.repository';

import { GetFlashSalesResult } from '../flash-sales.types';

@Injectable()
export class GetFlashSalesUseCase implements UseCaseExecutor {
  constructor(@Inject(FlashSalesRepository) private flashSalesRepository: FlashSalesRepository) {}

  async execute(): Promise<GetFlashSalesResult> {
    return this.flashSalesRepository.getAll();
  }
}
