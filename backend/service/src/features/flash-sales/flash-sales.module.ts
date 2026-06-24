import { Inject, Module, OnModuleInit } from '@nestjs/common';

import { ActionService } from '@/core/action/action.service';

import { GetFlashSalesAction } from './actions/get-flash-sales.action';
import { GetFlashSaleAction } from './actions/get-flash-sale.action';
import { UpdateFlashSaleAction } from './actions/update-flash-sale.action';
import { GetFlashSalesUseCase } from './usecases/get-flash-sales.usecase';
import { GetFlashSaleUseCase } from './usecases/get-flash-sale.usecase';
import { UpdateFlashSaleUseCase } from './usecases/update-flash-sale.usecase';

@Module({
  providers: [
    GetFlashSalesAction,
    GetFlashSaleAction,
    UpdateFlashSaleAction,
    GetFlashSalesUseCase,
    GetFlashSaleUseCase,
    UpdateFlashSaleUseCase,
  ],
})
export class FlashSalesModule implements OnModuleInit {
  constructor(
    @Inject(ActionService) private actionService: ActionService,
  ) {}

  onModuleInit() {
    this.actionService.registerAction('get-flash-sales', GetFlashSalesAction);
    this.actionService.registerAction('get-flash-sale', GetFlashSaleAction);
    this.actionService.registerAction('update-flash-sale', UpdateFlashSaleAction);
  }
}
