import { DynamicModule, Global, Module } from '@nestjs/common';

import { ACTIONS_SERVICE_OPTIONS } from './action.constants';
import { ActionService } from './action.service';
import { ActionServiceOptions } from './action.types';

@Global()
@Module({})
export class ActionModule {
  static forRoot(options: ActionServiceOptions = {}): DynamicModule {
    return {
      module: ActionModule,
      providers: [
        {
          provide: ACTIONS_SERVICE_OPTIONS,
          useValue: options,
        },
        ActionService,
      ],
      exports: [ActionService],
    };
  }
}
