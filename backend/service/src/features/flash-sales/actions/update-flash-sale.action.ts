import { Inject, Injectable } from '@nestjs/common';

import { Response } from '@/core/helpers/entrypoint/utils/response';
import { ActionHandler } from '@/core/action/action.types';
import { Middlewares } from '@/core/action/action.decorators';
import { ValidationMiddleware } from '@/shared/middlewares/validation.middleware';

import { UpdateFlashSaleEvent } from '../flash-sales.types';
import { updateFlashSaleSchema } from '../validations/update-flash-sale.validation';
import { UpdateFlashSaleUseCase } from '../usecases/update-flash-sale.usecase';

@Injectable()
@Middlewares([new ValidationMiddleware(updateFlashSaleSchema)])
export class UpdateFlashSaleAction implements ActionHandler {
  constructor(
    @Inject(UpdateFlashSaleUseCase) private updateFlashSaleUseCase: UpdateFlashSaleUseCase,
  ) {}

  async handle(event: UpdateFlashSaleEvent) {
    const flashSale = await this.updateFlashSaleUseCase.execute(event.body);

    return Response.success(flashSale);
  }
}
