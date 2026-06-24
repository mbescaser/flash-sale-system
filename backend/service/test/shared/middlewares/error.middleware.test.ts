import { ActionEvent, ActionContext } from '@/core/action/action.types';
import { Response } from '@/core/helpers/entrypoint/utils/response';
import { ErrorMiddleware } from '@/shared/middlewares/error.middleware';

describe('ErrorMiddleware', () => {
  let middleware: ErrorMiddleware;

  beforeEach(() => {
    jest.clearAllMocks();
    middleware = new ErrorMiddleware();
  });

  it('should pass through successful action execution', async () => {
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
    } as ActionEvent<{ body: { data: string } }>;
    const context = {} as ActionContext;
    const middlewareFn = middleware.handle();
    const mockHandler = jest.fn().mockResolvedValue(Response.success({ data: 'success' }));

    await expect(middlewareFn(mockHandler)(event, context)).resolves.toEqual(Response.success({ data: 'success' }));
    expect(mockHandler).toHaveBeenCalledWith(event, context);
  });

  it('should catch and return error response when action throws', async () => {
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
    } as ActionEvent<{ body: { data: string } }>;
    const context = {} as ActionContext;
    const error = new Error('Action failed');
    const middlewareFn = middleware.handle();
    const mockHandler = jest.fn().mockRejectedValue(error);

    await expect(middlewareFn(mockHandler)(event, context)).resolves.toEqual(Response.error(error));
    expect(mockHandler).toHaveBeenCalledWith(event, context);
  });
});
