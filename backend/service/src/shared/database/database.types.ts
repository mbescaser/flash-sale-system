import { Type } from '@nestjs/common';

export type DatabaseServiceOptions = {
  host: string;
  port: number;
  username: string;
  password: string;
  name: string;
};

export type DatabaseModuleAsyncOptions = {
  imports?: Type<any>[];
  useFactory: (...args: any[]) => Promise<DatabaseServiceOptions> | DatabaseServiceOptions;
  inject: any[];
};

export type QueryConfig = {
  name?: string;
  text: string;
  values: any[];
};

export type QueryResult<T> = {
  rows: T;
  rowCount?: number;
};

export type TransactionContext = {
  savepoints: Set<string>;
};
