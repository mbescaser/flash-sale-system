import { Type } from '@nestjs/common';

export type CacheServiceOptions = {
  url: string;
};

export type CacheModuleAsyncOptions = {
  imports?: Type<any>[];
  useFactory: (...args: any[]) => Promise<CacheServiceOptions> | CacheServiceOptions;
  inject: any[];
};
