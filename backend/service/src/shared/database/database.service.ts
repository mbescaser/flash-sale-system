import { AsyncLocalStorage } from 'async_hooks';

import { Inject, Injectable } from '@nestjs/common';
import ServerlessClient from 'serverless-postgres';

import { PersistenceError } from '@/core/errors/persistence.error';

import { DATABASE_SERVICE_OPTIONS, DATABASE_TRANSACTION_CONTEXT } from './database.constants';
import { DatabaseServiceOptions, QueryConfig, QueryResult, TransactionContext } from './database.types';

@Injectable()
export class DatabaseService {
  private client: ServerlessClient;

  constructor(
    @Inject(DATABASE_SERVICE_OPTIONS)
    private options: DatabaseServiceOptions,
    @Inject(DATABASE_TRANSACTION_CONTEXT)
    private transactionContext: AsyncLocalStorage<TransactionContext>,
  ) {
    this.client = new ServerlessClient({
      host: this.options.host,
      port: this.options.port,
      user: this.options.username,
      password: this.options.password,
      database: this.options.name,
    });
  }

  async connect() {
    try {
      await this.client.connect();
    } catch {
      throw new PersistenceError('Database connection failed');
    }
  }

  async disconnect() {
    try {
      await this.client.clean();
    } catch {
      throw new PersistenceError('Database disconnection failed');
    }
  }

  query<R = any[]>(queryConfig: QueryConfig): Promise<QueryResult<R>>;
  query<R = any[]>(queryConfig: string): Promise<QueryResult<R>>;
  async query<R = any[]>(queryConfig: any): Promise<QueryResult<R>> {
    try {
      const isIndependentQuery = !this.transactionContext.getStore();

      if (isIndependentQuery) {
        await this.connect();
      }

      const result = await this.client.query(queryConfig) as QueryResult<R>;

      if (isIndependentQuery) {
        await this.disconnect();
      }

      return result;
    } catch (error) {
      if (error instanceof Error) {
        throw new PersistenceError(error.message, { cause: error });
      }

      throw error;
    }
  }
}
