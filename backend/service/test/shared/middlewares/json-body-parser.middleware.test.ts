import { RouteEvent, RouteContext } from '@/core/router/router.types';
import { Response } from '@/core/helpers/entrypoint/utils/response';
import { JsonBodyParserMiddleware } from '@/shared/middlewares/json-body-parser.middleware';

describe('JsonBodyParserMiddleware', () => {
  let middleware: JsonBodyParserMiddleware;

  beforeEach(() => {
    jest.clearAllMocks();
    middleware = new JsonBodyParserMiddleware();
  });

  it('should parse JSON string body and pass parsed object', async () => {
    const event = {
      httpMethod: 'POST',
      path: '/test',
      body: '{"name":"John","age":30}',
      headers: { 'Content-Type': 'application/json' },
      multiValueHeaders: {},
      isBase64Encoded: false,
      pathParameters: null,
      queryStringParameters: null,
      multiValueQueryStringParameters: null,
      stageVariables: null,
      requestContext: {} as any,
      resource: '',
    } as RouteEvent;
    const context = {} as RouteContext;
    const mockHandler = jest.fn().mockResolvedValue(Response.http(200));
    const middlewareFn = middleware.handle();
    const result = await middlewareFn(mockHandler)(event, context);

    expect(result).toEqual(Response.http(200));
    expect(mockHandler).toHaveBeenCalledWith(
      expect.objectContaining({
        body: { name: 'John', age: 30 },
      }),
      context,
    );
  });

  it('should pass through non-string body unchanged', async () => {
    const event = {
      httpMethod: 'POST',
      path: '/test',
      body: { name: 'John', age: 30 },
      headers: { 'Content-Type': 'application/json' },
      multiValueHeaders: {},
      isBase64Encoded: false,
      pathParameters: null,
      queryStringParameters: null,
      multiValueQueryStringParameters: null,
      stageVariables: null,
      requestContext: {} as any,
      resource: '',
    } as unknown as RouteEvent;
    const context = {} as RouteContext;
    const mockHandler = jest.fn().mockResolvedValue(Response.http(200));
    const middlewareFn = middleware.handle();
    const result = await middlewareFn(mockHandler)(event, context);

    expect(result).toEqual(Response.http(200));
    expect(mockHandler).toHaveBeenCalledWith(
      expect.objectContaining({
        body: { name: 'John', age: 30 },
      }),
      context,
    );
  });

  it('should pass through null body unchanged', async () => {
    const event = {
      httpMethod: 'POST',
      path: '/test',
      body: null,
      headers: { 'Content-Type': 'application/json' },
      multiValueHeaders: {},
      isBase64Encoded: false,
      pathParameters: null,
      queryStringParameters: null,
      multiValueQueryStringParameters: null,
      stageVariables: null,
      requestContext: {} as any,
      resource: '',
    } as RouteEvent<{ body: null }>;
    const context = {} as RouteContext;
    const mockHandler = jest.fn().mockResolvedValue(Response.http(200));
    const middlewareFn = middleware.handle();
    const result = await middlewareFn(mockHandler)(event, context);

    expect(result).toEqual(Response.http(200));
    expect(mockHandler).toHaveBeenCalledWith(
      expect.objectContaining({
        body: null,
      }),
      context,
    );
  });

  it('should handle empty string body and throw error', async () => {
    const event = {
      httpMethod: 'POST',
      path: '/test',
      body: '',
      headers: { 'Content-Type': 'application/json' },
      multiValueHeaders: {},
      isBase64Encoded: false,
      pathParameters: null,
      queryStringParameters: null,
      multiValueQueryStringParameters: null,
      stageVariables: null,
      requestContext: {} as any,
      resource: '',
    } as RouteEvent;
    const context = {} as RouteContext;
    const mockHandler = jest.fn();
    const middlewareFn = middleware.handle();

    await expect(middlewareFn(mockHandler)(event, context)).resolves.toMatchObject(Response.http(400, { message: 'Invalid JSON body' }));
    expect(mockHandler).not.toHaveBeenCalled();
  });

  it('should handle invalid JSON string and throw error', async () => {
    const event = {
      httpMethod: 'POST',
      path: '/test',
      body: '{"name":"John",}', // Invalid JSON
      headers: { 'Content-Type': 'application/json' },
      multiValueHeaders: {},
      isBase64Encoded: false,
      pathParameters: null,
      queryStringParameters: null,
      multiValueQueryStringParameters: null,
      stageVariables: null,
      requestContext: {} as any,
      resource: '',
    } as RouteEvent;
    const context = {} as RouteContext;
    const mockHandler = jest.fn();
    const middlewareFn = middleware.handle();

    await expect(middlewareFn(mockHandler)(event, context)).resolves.toMatchObject(Response.http(400, { message: 'Invalid JSON body' }));
    expect(mockHandler).not.toHaveBeenCalled();
  });

  it('should preserve all other event properties', async () => {
    const event = {
      httpMethod: 'POST',
      path: '/test',
      body: '{"name":"John"}',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token' },
      pathParameters: { id: '123' },
      queryStringParameters: { limit: '10' },
      multiValueHeaders: {},
      isBase64Encoded: false,
      multiValueQueryStringParameters: null,
      stageVariables: null,
      requestContext: {} as any,
      resource: '',
    } as RouteEvent;
    const context = {} as RouteContext;
    const mockHandler = jest.fn().mockResolvedValue(Response.http(200));
    const middlewareFn = middleware.handle();

    await expect(middlewareFn(mockHandler)(event, context)).resolves.toEqual(Response.http(200));
    expect(mockHandler).toHaveBeenCalledWith(
      expect.objectContaining({
        httpMethod: 'POST',
        path: '/test',
        body: { name: 'John' },
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer token' },
        pathParameters: { id: '123' },
        queryStringParameters: { limit: '10' },
      }),
      context,
    );
  });
});
