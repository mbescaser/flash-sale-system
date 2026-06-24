import { AsyncLocalStorage } from 'async_hooks';

import { Test, TestingModule } from '@nestjs/testing';
import ServerlessClient from 'serverless-postgres';

import { DATABASE_SERVICE_OPTIONS, DATABASE_TRANSACTION_CONTEXT } from '@/shared/database/database.constants';
import { DatabaseServiceOptions, QueryConfig, QueryResult, TransactionContext } from '@/shared/database/database.types';
import { DatabaseService } from '@/shared/database/database.service';

const mockConnect = jest.fn();
const mockClean = jest.fn();
const mockQuery = jest.fn();

jest.mock('serverless-postgres', () => {
  const MockServerlessClient = jest.fn().mockImplementation(() => ({
    connect: mockConnect,
    clean: mockClean,
    query: mockQuery,
  }));

  return {
    __esModule: true,
    default: MockServerlessClient,
  };
});

describe('DatabaseService', () => {
  const mockDatabaseOptions: DatabaseServiceOptions = {
    host: 'localhost',
    port: 5432,
    username: 'test_user',
    password: 'test_password',
    name: 'test_db',
  };
  let service: DatabaseService;

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DatabaseService,
        {
          provide: DATABASE_SERVICE_OPTIONS,
          useValue: mockDatabaseOptions,
        },
        {
          provide: DATABASE_TRANSACTION_CONTEXT,
          useValue: new AsyncLocalStorage<TransactionContext>(),
        },
      ],
    }).compile();

    service = module.get(DatabaseService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create ServerlessClient with correct options', () => {
      expect(ServerlessClient).toHaveBeenCalledWith({
        host: mockDatabaseOptions.host,
        port: mockDatabaseOptions.port,
        user: mockDatabaseOptions.username,
        password: mockDatabaseOptions.password,
        database: mockDatabaseOptions.name,
      });
    });
  });

  describe('query', () => {
    const mockQueryResult: QueryResult<any[]> = {
      rows: [
        { user_id: 1, user_name: 'John Doe', created_at: '2024-01-01' },
        { user_id: 2, user_name: 'Jane Smith', created_at: '2024-01-02' },
      ],
      rowCount: 2,
    };

    beforeEach(() => {
      mockQuery.mockResolvedValue(mockQueryResult);
    });

    describe('independent query (outside transaction)', () => {
      it('should connect, execute query, and disconnect', async () => {
        const queryConfig: QueryConfig = {
          name: 'test-query',
          text: 'SELECT * FROM users',
          values: [],
        };
        const result = await service.query(queryConfig);

        expect(mockConnect).toHaveBeenCalled();
        expect(mockQuery).toHaveBeenCalledWith(queryConfig);
        expect(mockClean).toHaveBeenCalled();
        expect(result).toEqual(mockQueryResult);
      });

      it('should handle string query', async () => {
        const queryString = 'SELECT * FROM users';

        await service.query(queryString);

        expect(mockConnect).toHaveBeenCalled();
        expect(mockQuery).toHaveBeenCalledWith(queryString);
        expect(mockClean).toHaveBeenCalled();
      });

      it('should handle query without rows', async () => {
        const queryResultWithoutRows = { rowCount: 0 };

        mockQuery.mockResolvedValue(queryResultWithoutRows);

        const result = await service.query('DELETE FROM users');

        expect(result).toEqual(queryResultWithoutRows);
      });
    });
  });
});
