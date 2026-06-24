import { AsyncLocalStorage } from 'async_hooks';

import { Inject, Injectable } from '@nestjs/common';

import { PersistenceError } from '@/core/errors/persistence.error';

import { DATABASE_TRANSACTION_CONTEXT } from './database.constants';
import { TransactionContext } from './database.types';
import { DatabaseService } from './database.service';

@Injectable()
export class DatabaseTransactionService {
  constructor(
    @Inject(DatabaseService)
    private databaseService: DatabaseService,
    @Inject(DATABASE_TRANSACTION_CONTEXT)
    private transactionContext: AsyncLocalStorage<TransactionContext>,
  ) {}

  /* eslint-disable @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-assignment */
  async transaction<T extends () => Promise<any>>(callback: T): Promise<Awaited<ReturnType<T>>> {
    const store = this.transactionContext.getStore();

    if (store) {
      return await callback();
    }

    return await this.transactionContext.run(
      { savepoints: new Set() },
      async () => {
        await this.databaseService.connect();

        try {
          await this.databaseService.query('BEGIN');

          const result = await callback();

          await this.databaseService.query('COMMIT');

          return result;
        } catch (error) {
          await this.databaseService.query('ROLLBACK');

          throw error;
        } finally {
          await this.databaseService.disconnect();
        }
      },
    );
  }
  /* eslint-enable @typescript-eslint/no-unsafe-return */

  async savepoint(name: string): Promise<void> {
    const store = this.transactionContext.getStore();

    if (!store) {
      throw new PersistenceError('Cannot create savepoint outside of a transaction');
    }

    if (store.savepoints.has(name)) {
      throw new PersistenceError(`Savepoint '${name}' already exists`);
    }

    await this.databaseService.query(`SAVEPOINT ${name}`);
    store.savepoints.add(name);
  }

  async rollbackToSavepoint(name: string): Promise<void> {
    const store = this.transactionContext.getStore();

    if (!store) {
      throw new PersistenceError('Cannot rollback to savepoint outside of a transaction');
    }

    if (!store.savepoints.has(name)) {
      throw new PersistenceError(`Savepoint '${name}' does not exist`);
    }

    await this.databaseService.query(`ROLLBACK TO SAVEPOINT ${name}`);
  }

  async releaseSavepoint(name: string): Promise<void> {
    const store = this.transactionContext.getStore();

    if (!store) {
      throw new PersistenceError('Cannot release savepoint outside of a transaction');
    }

    if (!store.savepoints.has(name)) {
      throw new PersistenceError(`Savepoint '${name}' does not exist`);
    }

    await this.databaseService.query(`RELEASE SAVEPOINT ${name}`);
    store.savepoints.delete(name);
  }
}
