import { Inject, Injectable } from '@nestjs/common';

import { Response } from '@/core/helpers/entrypoint/utils/response';
import { ActionHandler } from '@/core/action/action.types';
import { Middlewares } from '@/core/action/action.decorators';
import { ValidationMiddleware } from '@/shared/middlewares/validation.middleware';

import { GetPurchaseStatusEvent } from '../purchases.types';
import { getPurchaseStatusSchema } from '../validations/get-purchase-status.validation';
import { GetPurchaseStatusUseCase } from '../usecases/get-purchase-status.usecase';

@Injectable()
@Middlewares([new ValidationMiddleware(getPurchaseStatusSchema)])
export class GetPurchaseStatusAction implements ActionHandler {
  constructor(
    @Inject(GetPurchaseStatusUseCase) private getPurchaseStatusUseCase: GetPurchaseStatusUseCase,
  ) {}

  async handle(event: GetPurchaseStatusEvent) {
    const result = await this.getPurchaseStatusUseCase.execute(event.body);

    return Response.success(result);
  }
}
