import { DynamicModule, Global, Module } from '@nestjs/common';

import { CacheModuleAsyncOptions, CacheServiceOptions } from './cache.types';
import { CACHE_SERVICE_OPTIONS } from './cache.constants';
import { CacheService } from './cache.service';

@Global()
@Module({})
export class CacheModule {
  static forRoot(options: CacheServiceOptions): DynamicModule {
    return {
      module: CacheModule,
      providers: [
        {
          provide: CACHE_SERVICE_OPTIONS,
          useValue: options,
        },
        CacheService,
      ],
      exports: [CacheService],
    };
  }

  static forRootAsync(options: CacheModuleAsyncOptions): DynamicModule {
    return {
      module: CacheModule,
      imports: options.imports,
      providers: [
        {
          provide: CACHE_SERVICE_OPTIONS,
          useFactory: options.useFactory,
          inject: options.inject,
        },
        CacheService,
      ],
      exports: [CacheService],
    };
  }
}
