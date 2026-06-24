import { Inject, Injectable } from '@nestjs/common';

import { Response } from '@/core/helpers/entrypoint/utils/response';
import { ActionHandler } from '@/core/action/action.types';
import { Middlewares } from '@/core/action/action.decorators';
import { ValidationMiddleware } from '@/shared/middlewares/validation.middleware';

import { GetFlashSaleEvent } from '../flash-sales.types';
import { getFlashSaleSchema } from '../validations/get-flash-sale.validation';
import { GetFlashSaleUseCase } from '../usecases/get-flash-sale.usecase';

@Injectable()
@Middlewares([new ValidationMiddleware(getFlashSaleSchema)])
export class GetFlashSaleAction implements ActionHandler {
  constructor(@Inject(GetFlashSaleUseCase) private getFlashSaleUseCase: GetFlashSaleUseCase) {}

  async handle(event: GetFlashSaleEvent) {
    const flashSale = await this.getFlashSaleUseCase.execute(event.body);

    return Response.success(flashSale);
  }
}
