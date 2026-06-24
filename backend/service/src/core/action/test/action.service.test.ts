import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { APIGatewayProxyEvent, Context } from 'aws-lambda';

import { ActionService } from '@/core/action/action.service';
import { ActionHandler, ActionMiddlewareHandler, ActionResponse, ActionEvent, ActionContext } from '@/core/action/action.types';
import { Response } from '@/core/helpers/entrypoint/utils/response';

import { ACTIONS_SERVICE_OPTIONS } from '../action.constants';

// Mock middleware for testing global middleware functionality
class MockMiddleware implements ActionMiddlewareHandler {
  dependencies = [];

  constructor(private mockData: any = { processed: true }) {}

  handle() {
    return (handler: any) => {
      return async (event: any, context: any) => {
        // Add middleware data to event
        const modifiedEvent = { ...event, middlewareData: this.mockData };

        return await handler(modifiedEvent, context);
      };
    };
  }
}

class MockActionHandler implements ActionHandler {
  constructor(private mockResult?: any) {}

  handle(): Promise<ActionResponse> {
    if (this.mockResult) {
      return Promise.resolve(Response.success(this.mockResult));
    }

    return Promise.resolve(Response.success({ message: 'success' }));
  }
}

class MockErrorActionHandler implements ActionHandler {
  handle(): Promise<ActionResponse> {
    throw new Error('Handler error');
  }
}

describe('ActionService', () => {
  let module: TestingModule;
  let service: ActionService;
  let reflector: jest.Mocked<Reflector>;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      providers: [
        ActionService,
        {
          provide: ACTIONS_SERVICE_OPTIONS,
          useValue: {
            middlewares: [],
          },
        },
        {
          provide: Reflector,
          useValue: {
            get: jest.fn(),
          },
        },
      ],
    }).compile();
    service = module.get(ActionService);
    reflector = module.get(Reflector);
    service.setApp(module);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('registerAction', () => {
    it('should register an action successfully', () => {
      const action = 'test-action';
      const handlerClass = MockActionHandler;

      service.registerAction(action, handlerClass);

      expect(service.hasAction(action)).toBe(true);
      expect(service.getAvailableActions()).toContain(action);
    });

    it('should throw error when registering duplicate action', () => {
      const action = 'test-action';
      const handlerClass1 = MockActionHandler;
      const handlerClass2 = MockErrorActionHandler;

      service.registerAction(action, handlerClass1);

      expect(() => {
        service.registerAction(action, handlerClass2);
      }).toThrow(`Action '${action}' is already registered with handler '${handlerClass1.name}'. Cannot register duplicate action with handler '${handlerClass2.name}'.`);
    });
  });

  describe('routeAction', () => {
    const mockEvent: APIGatewayProxyEvent & { action: string } = {
      action: 'test-action',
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
      resource: '',
      body: null,
    };
    const mockContext: Context = {
      callbackWaitsForEmptyEventLoop: false,
      functionName: 'test-function',
      functionVersion: '1',
      invokedFunctionArn: 'test-arn',
      memoryLimitInMB: '128',
      awsRequestId: 'test-request-id',
      logGroupName: 'test-log-group',
      logStreamName: 'test-log-stream',
      getRemainingTimeInMillis: () => 1000,
      done: jest.fn(),
      fail: jest.fn(),
      succeed: jest.fn(),
    };

    it('should route action successfully', async () => {
      const action = 'test-action';
      const handlerClass = MockActionHandler;
      const mockHandlerInstance = new MockActionHandler({ test: 'data' });

      service.registerAction(action, handlerClass);
      jest.spyOn(module, 'get').mockReturnValue(mockHandlerInstance as any);

      const result = await service.routeAction(mockEvent, mockContext);

      expect(module.get).toHaveBeenCalledWith(handlerClass);
      expect(result).toEqual(Response.success({ test: 'data' }));
    });

    it('should return error response when action not found', async () => {
      const event = { action: 'non-existent-action' } as ActionEvent;
      const context = {} as ActionContext;

      const result = await service.routeAction(event, context);

      expect(result).toEqual(Response.error(new Error('Action not found')));
    });

    it('should return error response when action handler not found', async () => {
      const action = 'test-action';
      const handlerClass = MockActionHandler;
      const event = { action: 'test-action' } as ActionEvent;
      const context = {} as ActionContext;

      service.registerAction(action, handlerClass);
      jest.spyOn(module, 'get').mockReturnValue(undefined as any);

      const result = await service.routeAction(event, context);

      expect(result).toEqual(Response.error(new Error('Action not found')));
    });

    it('should handle handler error gracefully', async () => {
      const action = 'test-action';
      const handlerClass = MockErrorActionHandler;
      const mockHandlerInstance = new MockErrorActionHandler();

      service.registerAction(action, handlerClass);
      jest.spyOn(module, 'get').mockReturnValue(mockHandlerInstance as any);

      try {
        await service.routeAction(mockEvent, mockContext);
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Handler error');
      }
    });

    it('should apply global middleware when configured', async () => {
      const action = 'test-action';
      const handlerClass = MockActionHandler;
      const mockHandlerInstance = new MockActionHandler({ test: 'data' });
      // Create a service with global middleware
      const globalMiddleware = new MockMiddleware({ global: true });
      const serviceWithGlobalMiddleware = new ActionService(
        reflector,
        { globalMiddlewares: [globalMiddleware] },
      );

      serviceWithGlobalMiddleware.setApp(module);
      serviceWithGlobalMiddleware.registerAction(action, handlerClass);
      jest.spyOn(module, 'get').mockReturnValue(mockHandlerInstance as any);

      const result = await serviceWithGlobalMiddleware.routeAction(mockEvent, mockContext);

      expect(result).toEqual(Response.success({ test: 'data' }));
    });
  });

  describe('getAvailableActions', () => {
    it('should return empty array when no actions are registered', () => {
      expect(service.getAvailableActions()).toEqual([]);
    });

    it('should return all registered actions', () => {
      const actions = ['action1', 'action2', 'action3'];

      actions.forEach((action) => {
        service.registerAction(action, MockActionHandler);
      });

      const availableActions = service.getAvailableActions();

      expect(availableActions).toHaveLength(3);
      expect(availableActions).toEqual(expect.arrayContaining(actions));
    });
  });

  describe('hasAction', () => {
    it('should return false for unregistered action', () => {
      expect(service.hasAction('unregistered-action')).toBe(false);
    });

    it('should return true for registered action', () => {
      const action = 'test-action';

      service.registerAction(action, MockActionHandler);

      expect(service.hasAction(action)).toBe(true);
    });
  });
});
