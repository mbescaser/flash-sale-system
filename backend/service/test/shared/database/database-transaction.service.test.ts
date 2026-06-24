import { AsyncLocalStorage } from 'async_hooks';

import { Test, TestingModule } from '@nestjs/testing';

import { DATABASE_SERVICE_OPTIONS, DATABASE_TRANSACTION_CONTEXT } from '@/shared/database/database.constants';
import { DatabaseService } from '@/shared/database/database.service';
import { DatabaseTransactionService } from '@/shared/database/database-transaction.service';
import { DatabaseServiceOptions, TransactionContext } from '@/shared/database/database.types';

describe('DatabaseTransactionService', () => {
  const mockDatabaseOptions: DatabaseServiceOptions = {
    host: 'localhost',
    port: 5432,
    username: 'test_user',
    password: 'test_password',
    name: 'test_db',
  };
  let service: DatabaseTransactionService;
  let databaseService: jest.Mocked<DatabaseService>;
  let transactionContext: AsyncLocalStorage<TransactionContext>;

  beforeEach(async () => {
    jest.clearAllMocks();
    transactionContext = new AsyncLocalStorage<TransactionContext>();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DatabaseTransactionService,
        {
          provide: DatabaseService,
          useValue: {
            query: jest.fn(),
            connect: jest.fn(),
            disconnect: jest.fn(),
          },
        },
        {
          provide: DATABASE_SERVICE_OPTIONS,
          useValue: mockDatabaseOptions,
        },
        {
          provide: DATABASE_TRANSACTION_CONTEXT,
          useValue: transactionContext,
        },
      ],
    }).compile();

    service = module.get(DatabaseTransactionService);
    databaseService = module.get(DatabaseService);
  });

  describe('transaction', () => {
    it('should execute callback within transaction context', async () => {
      const mockCallback = jest.fn().mockResolvedValue('test-result');

      databaseService.query
        .mockResolvedValueOnce({ rows: [], rowCount: 0 })
        .mockResolvedValueOnce({ rows: [], rowCount: 0 });

      const result = await service.transaction(mockCallback);

      expect(databaseService.connect).toHaveBeenCalled();
      expect(databaseService.query).toHaveBeenCalledWith('BEGIN');
      expect(mockCallback).toHaveBeenCalled();
      expect(databaseService.query).toHaveBeenCalledWith('COMMIT');
      expect(databaseService.disconnect).toHaveBeenCalled();
      expect(result).toBe('test-result');
    });

    it('should rollback on error', async () => {
      const mockError = new Error('Database error');
      const mockCallback = jest.fn().mockRejectedValue(mockError);

      databaseService.query
        .mockResolvedValueOnce({ rows: [], rowCount: 0 })
        .mockResolvedValueOnce({ rows: [], rowCount: 0 });

      try {
        await service.transaction(mockCallback);
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Database error');
      }

      expect(databaseService.connect).toHaveBeenCalled();
      expect(databaseService.query).toHaveBeenCalledWith('BEGIN');
      expect(mockCallback).toHaveBeenCalled();
      expect(databaseService.query).toHaveBeenCalledWith('ROLLBACK');
      expect(databaseService.query).not.toHaveBeenCalledWith('COMMIT');
      expect(databaseService.disconnect).toHaveBeenCalled();
    });

    it('should not start new transaction if already in transaction', async () => {
      const mockCallback = jest.fn().mockResolvedValue('nested-result');

      databaseService.query.mockResolvedValue({ rows: [], rowCount: 0 });

      const result = await service.transaction(async () => {
        return service.transaction(mockCallback);
      });

      expect(databaseService.query).toHaveBeenCalledWith('BEGIN');
      expect(databaseService.query).toHaveBeenCalledWith('COMMIT');
      expect(mockCallback).toHaveBeenCalled();
      expect(result).toBe('nested-result');
    });

    it('should only call connect and disconnect once for nested transactions', async () => {
      const mockCallback = jest.fn().mockResolvedValue('nested-result');

      databaseService.query.mockResolvedValue({ rows: [], rowCount: 0 });

      const result = await service.transaction(async () => {
        // Nested transaction - should not call connect/disconnect
        return service.transaction(async () => {
          // Another nested level - should not call connect/disconnect
          return service.transaction(mockCallback);
        });
      });

      // Should only have one BEGIN and one COMMIT for the entire transaction tree
      expect(databaseService.query).toHaveBeenCalledWith('BEGIN');
      expect(databaseService.query).toHaveBeenCalledWith('COMMIT');
      expect(databaseService.query).not.toHaveBeenCalledWith('ROLLBACK');

      // Should only call connect and disconnect once for the entire transaction tree
      expect(databaseService.connect).toHaveBeenCalledTimes(1);
      expect(databaseService.disconnect).toHaveBeenCalledTimes(1);

      expect(mockCallback).toHaveBeenCalled();
      expect(result).toBe('nested-result');
    });

    it('should always disconnect even when transaction fails', async () => {
      const mockError = new Error('Transaction failed');
      const mockCallback = jest.fn().mockRejectedValue(mockError);

      // Mock connect to succeed but query to fail
      databaseService.connect.mockResolvedValue(undefined);
      databaseService.query.mockRejectedValue(mockError);

      try {
        await service.transaction(mockCallback);
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Transaction failed');
      }

      // Even though the transaction failed, disconnect should still be called
      expect(databaseService.connect).toHaveBeenCalled();
      expect(databaseService.disconnect).toHaveBeenCalled();
    });

    it('should not call connect/disconnect for repository queries inside transactions', async () => {
      // Mock the query method to simulate repository calls
      databaseService.query
        .mockResolvedValueOnce({ rows: [], rowCount: 0 }) // BEGIN
        .mockResolvedValueOnce({ rows: [{ id: '1', name: 'User 1' }], rowCount: 1 }) // Repository query 1
        .mockResolvedValueOnce({ rows: [{ id: '2', name: 'User 2' }], rowCount: 1 }) // Repository query 2
        .mockResolvedValueOnce({ rows: [], rowCount: 0 }); // COMMIT

      const result = await service.transaction(async () => {
        // Simulate repository calls inside transaction
        await databaseService.query('SELECT * FROM users WHERE id = $1');
        await databaseService.query('SELECT * FROM users WHERE id = $1');

        return 'result';
      });

      // Should only call connect and disconnect once for the entire transaction
      expect(databaseService.connect).toHaveBeenCalledTimes(1);
      expect(databaseService.disconnect).toHaveBeenCalledTimes(1);

      // Should have BEGIN, 2 repository queries, and COMMIT
      expect(databaseService.query).toHaveBeenCalledWith('BEGIN');
      expect(databaseService.query).toHaveBeenCalledWith('SELECT * FROM users WHERE id = $1');
      expect(databaseService.query).toHaveBeenCalledWith('SELECT * FROM users WHERE id = $1');
      expect(databaseService.query).toHaveBeenCalledWith('COMMIT');

      expect(result).toBe('result');
    });

    it('should handle async callback that throws error', async () => {
      const mockCallback = jest.fn().mockImplementation(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
        throw new Error('Async error');
      });

      databaseService.query
        .mockResolvedValueOnce({ rows: [], rowCount: 0 })
        .mockResolvedValueOnce({ rows: [], rowCount: 0 });

      try {
        await service.transaction(mockCallback);
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Async error');
      }

      expect(databaseService.query).toHaveBeenCalledWith('BEGIN');
      expect(databaseService.query).toHaveBeenCalledWith('ROLLBACK');
      expect(databaseService.query).not.toHaveBeenCalledWith('COMMIT');
    });
  });

  describe('savepoint', () => {
    it('should create savepoint within transaction', async () => {
      const savepointName = 'test_savepoint';

      databaseService.query.mockResolvedValue({ rows: [], rowCount: 0 });

      await service.transaction(async () => {
        await service.savepoint(savepointName);
      });

      expect(databaseService.query).toHaveBeenCalledWith('BEGIN');
      expect(databaseService.query).toHaveBeenCalledWith(`SAVEPOINT ${savepointName}`);
      expect(databaseService.query).toHaveBeenCalledWith('COMMIT');
    });

    it('should throw error when creating savepoint outside transaction', async () => {
      const savepointName = 'test_savepoint';

      try {
        await service.savepoint(savepointName);
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Cannot create savepoint outside of a transaction');
      }
    });

    it('should throw error when savepoint already exists', async () => {
      const savepointName = 'test_savepoint';

      databaseService.query.mockResolvedValue({ rows: [], rowCount: 0 });

      try {
        await service.transaction(async () => {
          await service.savepoint(savepointName);
          await service.savepoint(savepointName);
        });
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe(`Savepoint '${savepointName}' already exists`);
      }
    });

    it('should track savepoints in transaction context', async () => {
      const savepointName = 'test_savepoint';

      databaseService.query.mockResolvedValue({ rows: [], rowCount: 0 });

      await service.transaction(async () => {
        await service.savepoint(savepointName);
      });

      expect(databaseService.query).toHaveBeenCalledWith(`SAVEPOINT ${savepointName}`);
    });
  });

  describe('rollbackToSavepoint', () => {
    it('should rollback to existing savepoint', async () => {
      const savepointName = 'test_savepoint';

      databaseService.query.mockResolvedValue({ rows: [], rowCount: 0 });

      await service.transaction(async () => {
        await service.savepoint(savepointName);
        await service.rollbackToSavepoint(savepointName);
      });

      expect(databaseService.query).toHaveBeenCalledWith(`SAVEPOINT ${savepointName}`);
      expect(databaseService.query).toHaveBeenCalledWith(`ROLLBACK TO SAVEPOINT ${savepointName}`);
    });

    it('should throw error when rolling back outside transaction', async () => {
      const savepointName = 'test_savepoint';

      try {
        await service.rollbackToSavepoint(savepointName);
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Cannot rollback to savepoint outside of a transaction');
      }
    });

    it('should throw error when savepoint does not exist', async () => {
      const savepointName = 'nonexistent_savepoint';

      databaseService.query.mockResolvedValue({ rows: [], rowCount: 0 });

      try {
        await service.transaction(async () => {
          await service.rollbackToSavepoint(savepointName);
        });
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe(`Savepoint '${savepointName}' does not exist`);
      }
    });
  });

  describe('releaseSavepoint', () => {
    it('should release existing savepoint', async () => {
      const savepointName = 'test_savepoint';

      databaseService.query.mockResolvedValue({ rows: [], rowCount: 0 });

      await service.transaction(async () => {
        await service.savepoint(savepointName);
        await service.releaseSavepoint(savepointName);
      });

      expect(databaseService.query).toHaveBeenCalledWith(`SAVEPOINT ${savepointName}`);
      expect(databaseService.query).toHaveBeenCalledWith(`RELEASE SAVEPOINT ${savepointName}`);
    });

    it('should throw error when releasing savepoint outside transaction', async () => {
      const savepointName = 'test_savepoint';

      try {
        await service.releaseSavepoint(savepointName);
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Cannot release savepoint outside of a transaction');
      }
    });

    it('should throw error when savepoint does not exist', async () => {
      const savepointName = 'nonexistent_savepoint';

      databaseService.query.mockResolvedValue({ rows: [], rowCount: 0 });

      try {
        await service.transaction(async () => {
          await service.releaseSavepoint(savepointName);
        });
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe(`Savepoint '${savepointName}' does not exist`);
      }
    });

    it('should remove savepoint from context after release', async () => {
      const savepointName = 'test_savepoint';

      databaseService.query.mockResolvedValue({ rows: [], rowCount: 0 });

      await service.transaction(async () => {
        await service.savepoint(savepointName);
        await service.releaseSavepoint(savepointName);

        try {
          await service.rollbackToSavepoint(savepointName);
          expect(false).toBe(true); // Should not reach here
        } catch (error) {
          expect(error).toBeInstanceOf(Error);
          expect((error as Error).message).toBe(`Savepoint '${savepointName}' does not exist`);
        }
      });
    });
  });

  describe('complex transaction scenarios', () => {
    it('should handle multiple savepoints in sequence', async () => {
      databaseService.query.mockResolvedValue({ rows: [], rowCount: 0 });

      await service.transaction(async () => {
        await service.savepoint('sp1');
        await service.savepoint('sp2');
        await service.rollbackToSavepoint('sp2');
        await service.releaseSavepoint('sp2');
        await service.rollbackToSavepoint('sp1');
        await service.releaseSavepoint('sp1');
      });

      expect(databaseService.query).toHaveBeenCalledWith('SAVEPOINT sp1');
      expect(databaseService.query).toHaveBeenCalledWith('SAVEPOINT sp2');
      expect(databaseService.query).toHaveBeenCalledWith('ROLLBACK TO SAVEPOINT sp2');
      expect(databaseService.query).toHaveBeenCalledWith('RELEASE SAVEPOINT sp2');
      expect(databaseService.query).toHaveBeenCalledWith('ROLLBACK TO SAVEPOINT sp1');
      expect(databaseService.query).toHaveBeenCalledWith('RELEASE SAVEPOINT sp1');
    });

    it('should handle nested transactions with savepoints', async () => {
      databaseService.query.mockResolvedValue({ rows: [], rowCount: 0 });

      await service.transaction(async () => {
        await service.savepoint('outer');

        await service.transaction(async () => {
          await service.savepoint('inner');
          await service.rollbackToSavepoint('inner');
          await service.releaseSavepoint('inner');
        });

        await service.rollbackToSavepoint('outer');
        await service.releaseSavepoint('outer');
      });

      expect(databaseService.query).toHaveBeenCalledWith('BEGIN');
      expect(databaseService.query).toHaveBeenCalledWith('SAVEPOINT outer');
      expect(databaseService.query).toHaveBeenCalledWith('SAVEPOINT inner');
      expect(databaseService.query).toHaveBeenCalledWith('ROLLBACK TO SAVEPOINT inner');
      expect(databaseService.query).toHaveBeenCalledWith('RELEASE SAVEPOINT inner');
      expect(databaseService.query).toHaveBeenCalledWith('ROLLBACK TO SAVEPOINT outer');
      expect(databaseService.query).toHaveBeenCalledWith('RELEASE SAVEPOINT outer');
      expect(databaseService.query).toHaveBeenCalledWith('COMMIT');
    });
  });
});
