import { Response } from '@/core/helpers/entrypoint/utils/response';
import { ActionContext, ActionEvent, ActionPromiseHandler } from '@/core/action/action.types';
import { DatabaseTransactionMiddleware } from '@/shared/middlewares/database-transaction.middleware';

describe('DatabaseTransactionMiddleware', () => {
  let middleware: DatabaseTransactionMiddleware;
  let databaseTransactionService: any;

  beforeEach(() => {
    jest.clearAllMocks();
    databaseTransactionService = {
      transaction: jest.fn(),
    };
    middleware = new DatabaseTransactionMiddleware();
  });

  it('should execute handler within transaction context', async () => {
    const mockHandler = jest.fn().mockResolvedValue(Response.success());
    const event = {
      headers: {},
      multiValueHeaders: {},
      httpMethod: 'POST',
      isBase64Encoded: false,
      path: '/test',
      pathParameters: null,
      queryStringParameters: null,
      multiValueQueryStringParameters: null,
      stageVariables: null,
      requestContext: {} as any,
      resource: '/test',
      body: { data: 'test' },
      action: 'test-action',
    } as ActionEvent;
    const context = {} as ActionContext;

    // Mock the transaction service to return the handler result
    databaseTransactionService.transaction.mockImplementation(
      async (callback: ActionPromiseHandler) => {
        return await callback(event, context);
      },
    );

    const middlewareFn = middleware.handle(databaseTransactionService);

    await expect(middlewareFn(mockHandler)(event, context)).resolves.toEqual(Response.success());
    expect(databaseTransactionService.transaction).toHaveBeenCalledWith(expect.any(Function));
    expect(mockHandler).toHaveBeenCalledWith(event, context);
  });

  it('should propagate transaction service errors', async () => {
    const mockHandler = jest.fn().mockResolvedValue(Response.success());
    const event = {
      headers: {},
      multiValueHeaders: {},
      httpMethod: 'POST',
      isBase64Encoded: false,
      path: '/test',
      pathParameters: null,
      queryStringParameters: null,
      multiValueQueryStringParameters: null,
      stageVariables: null,
      requestContext: {} as any,
      resource: '/test',
      body: {},
      action: 'test-action',
    } as ActionEvent;
    const context = {} as ActionContext;

    databaseTransactionService.transaction.mockRejectedValue(new Error('Transaction failed'));

    const middlewareFn = middleware.handle(databaseTransactionService);

    await expect(middlewareFn(mockHandler)(event, context)).rejects.toThrow('Transaction failed');

    expect(databaseTransactionService.transaction).toHaveBeenCalled();
    expect(mockHandler).not.toHaveBeenCalled();
  });

  it('should propagate handler errors through transaction', async () => {
    const mockHandler = jest.fn().mockRejectedValue(new Error('Handler failed'));
    const event = {
      headers: {},
      multiValueHeaders: {},
      httpMethod: 'POST',
      isBase64Encoded: false,
      path: '/test',
      pathParameters: null,
      queryStringParameters: null,
      multiValueQueryStringParameters: null,
      stageVariables: null,
      requestContext: {} as any,
      resource: '/test',
      body: {},
      action: 'test-action',
    } as ActionEvent;
    const context = {} as ActionContext;

    // Mock transaction to execute the callback and propagate errors
    databaseTransactionService.transaction.mockImplementation(
      async (callback: ActionPromiseHandler) => {
        return await callback(event, context);
      },
    );

    const middlewareFn = middleware.handle(databaseTransactionService);

    await expect(middlewareFn(mockHandler)(event, context)).rejects.toThrow('Handler failed');

    expect(databaseTransactionService.transaction).toHaveBeenCalled();
    expect(mockHandler).toHaveBeenCalledWith(event, context);
  });
});
