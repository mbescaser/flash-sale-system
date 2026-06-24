import { Global, Module } from '@nestjs/common';

import { FlashSalesRepository } from './flash-sales/flash-sales.repository';
import { ProductsRepository } from './products/products.repository';

@Global()
@Module({
  providers: [
    FlashSalesRepository,
    ProductsRepository,
  ],
  exports: [
    FlashSalesRepository,
    ProductsRepository,
  ],
})
export class RepositoriesModule {}
