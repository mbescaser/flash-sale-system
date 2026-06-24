import { z } from 'zod';

import { ActionEvent, ActionContext } from '@/core/action/action.types';
import { ValidationError } from '@/core/errors/validation.error';
import { ValidationMiddleware } from '@/shared/middlewares/validation.middleware';

describe('ValidationMiddleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should pass through valid body', async () => {
    const schema = z.object({
      id: z.string(),
      name: z.string(),
    });
    const middleware = new ValidationMiddleware(schema);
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
      body: {
        id: '123',
        name: 'John Doe',
      },
      action: 'test-action',
    } as ActionEvent<{ body: { id: string; name: string } }>;
    const context = {} as ActionContext;
    const middlewareFn = middleware.handle();
    const mockHandler = jest.fn().mockResolvedValue({ success: true });

    const result = await middlewareFn(mockHandler)(event, context);

    expect(result).toEqual({ success: true });
    expect(mockHandler).toHaveBeenCalledWith(
      expect.objectContaining({
        body: {
          id: '123',
          name: 'John Doe',
        },
      }),
      context,
    );
  });

  it('should throw error for invalid body', async () => {
    const schema = z.object({
      id: z.string(),
      emailAddress: z.email(),
    });
    const middleware = new ValidationMiddleware(schema);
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
      body: {
        id: '123',
        emailAddress: 'invalid-email-address',
      },
      action: 'test-action',
    } as ActionEvent<{ body: { id: string; emailAddress: string } }>;
    const context = {} as ActionContext;
    const middlewareFn = middleware.handle();
    const mockHandler = jest.fn();

    try {
      await middlewareFn(mockHandler)(event, context);

      expect(false).toBe(true);
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      expect(error).toMatchObject({
        message: expect.any(String),
        errors: {
          emailAddress: ['Invalid email address'],
        },
      });
    }

    expect(mockHandler).not.toHaveBeenCalled();
  });
});
