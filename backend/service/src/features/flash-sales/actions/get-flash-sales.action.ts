import { Inject, Injectable } from '@nestjs/common';

import { Response } from '@/core/helpers/entrypoint/utils/response';
import { ActionHandler } from '@/core/action/action.types';

import { GetFlashSalesUseCase } from '../usecases/get-flash-sales.usecase';

@Injectable()
export class GetFlashSalesAction implements ActionHandler {
  constructor(@Inject(GetFlashSalesUseCase) private getFlashSalesUseCase: GetFlashSalesUseCase) {}

  async handle() {
    const flashSales = await this.getFlashSalesUseCase.execute();

    return Response.success(flashSales);
  }
}
