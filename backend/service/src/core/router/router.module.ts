import { DynamicModule, Global, Module } from '@nestjs/common';

import { RouterService } from './router.service';
import { RouterServiceOptions } from './router.types';
import { ROUTER_SERVICE_OPTIONS } from './router.constants';

@Global()
@Module({})
export class RouterModule {
  static forRoot(options: RouterServiceOptions = {}): DynamicModule {
    return {
      module: RouterModule,
      providers: [
        {
          provide: ROUTER_SERVICE_OPTIONS,
          useValue: options,
        },
        RouterService,
      ],
      exports: [RouterService],
    };
  }
}
