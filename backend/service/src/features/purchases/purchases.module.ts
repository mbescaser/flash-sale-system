import { Inject, Module, OnModuleInit } from '@nestjs/common';

import { ActionService } from '@/core/action/action.service';

import { GetPurchaseStatusAction } from './actions/get-purchase-status.action';
import { PurchaseProductAction } from './actions/purchase-product.action';
import { GetPurchaseStatusUseCase } from './usecases/get-purchase-status.usecase';
import { PurchaseProductUseCase } from './usecases/purchase-product.usecase';

@Module({
  providers: [
    GetPurchaseStatusAction,
    GetPurchaseStatusUseCase,
    PurchaseProductAction,
    PurchaseProductUseCase,
  ],
})
export class PurchasesModule implements OnModuleInit {
  constructor(
    @Inject(ActionService) private actionService: ActionService,
  ) {}

  onModuleInit() {
    this.actionService.registerAction('get-purchase-status', GetPurchaseStatusAction);
    this.actionService.registerAction('purchase-product', PurchaseProductAction);
  }
}
