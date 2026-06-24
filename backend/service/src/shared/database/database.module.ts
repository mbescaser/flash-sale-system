import { AsyncLocalStorage } from 'async_hooks';

import { DynamicModule, Global, Module } from '@nestjs/common';

import { DatabaseModuleAsyncOptions, DatabaseServiceOptions, TransactionContext } from './database.types';
import { DATABASE_SERVICE_OPTIONS, DATABASE_TRANSACTION_CONTEXT } from './database.constants';
import { DatabaseService } from './database.service';
import { DatabaseTransactionService } from './database-transaction.service';

@Global()
@Module({})
export class DatabaseModule {
  static forRoot(options: DatabaseServiceOptions): DynamicModule {
    return {
      module: DatabaseModule,
      providers: [
        {
          provide: DATABASE_SERVICE_OPTIONS,
          useValue: options,
        },
        {
          provide: DATABASE_TRANSACTION_CONTEXT,
          useValue: new AsyncLocalStorage<TransactionContext>(),
        },
        DatabaseService,
        DatabaseTransactionService,
      ],
      exports: [DatabaseService, DatabaseTransactionService],
    };
  }

  static forRootAsync(options: DatabaseModuleAsyncOptions): DynamicModule {
    return {
      module: DatabaseModule,
      imports: options.imports,
      providers: [
        {
          provide: DATABASE_SERVICE_OPTIONS,
          useFactory: options.useFactory,
          inject: options.inject,
        },
        {
          provide: DATABASE_TRANSACTION_CONTEXT,
          useValue: new AsyncLocalStorage<TransactionContext>(),
        },
        DatabaseService,
        DatabaseTransactionService,
      ],
      exports: [DatabaseService, DatabaseTransactionService],
    };
  }
}
