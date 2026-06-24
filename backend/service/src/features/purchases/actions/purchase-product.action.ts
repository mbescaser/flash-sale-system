import { Inject, Injectable } from '@nestjs/common';

import { Response } from '@/core/helpers/entrypoint/utils/response';
import { ActionHandler } from '@/core/action/action.types';
import { Middlewares } from '@/core/action/action.decorators';
import { ValidationMiddleware } from '@/shared/middlewares/validation.middleware';

import { PurchaseProductEvent } from '../purchases.types';
import { purchaseProductSchema } from '../validations/purchase-product.validation';
import { PurchaseProductUseCase } from '../usecases/purchase-product.usecase';

@Injectable()
@Middlewares([new ValidationMiddleware(purchaseProductSchema)])
export class PurchaseProductAction implements ActionHandler {
  constructor(
    @Inject(PurchaseProductUseCase) private purchaseProductUseCase: PurchaseProductUseCase,
  ) {}

  async handle(event: PurchaseProductEvent) {
    await this.purchaseProductUseCase.execute(event.body);

    return Response.success();
  }
}
