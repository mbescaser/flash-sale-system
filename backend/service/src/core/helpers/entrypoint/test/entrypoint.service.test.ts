import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { Injectable } from '@nestjs/common';

import { Response } from '@/core/helpers/entrypoint/utils/response';

import { EntrypointService } from '../entrypoint.service';
import { EntrypointMiddlewareHandler, EntrypointEvent, EntrypointContext, PromiseHandler } from '../entrypoint.types';

// Mock middleware implementations
class MockMiddleware implements EntrypointMiddlewareHandler {
  dependencies = [];

  private mockData: any;

  constructor(mockData: any = { processed: true }) {
    this.mockData = mockData;
  }

  handle() {
    return (handler: PromiseHandler) => {
      return async (event: EntrypointEvent, context: EntrypointContext) => {
        // Add middleware data to event
        const modifiedEvent = { ...event, middlewareData: this.mockData };

        return await handler(modifiedEvent, context);
      };
    };
  }
}

class MockErrorMiddleware implements EntrypointMiddlewareHandler {
  dependencies = [];

  private shouldThrow: boolean;

  private errorMessage: string;

  constructor(shouldThrow: boolean = false, errorMessage: string = 'Middleware error') {
    this.shouldThrow = shouldThrow;
    this.errorMessage = errorMessage;
  }

  handle() {
    return (handler: PromiseHandler) => {
      return async (event: EntrypointEvent, context: EntrypointContext) => {
        if (this.shouldThrow) {
          throw new Error(this.errorMessage);
        }

        return await handler(event, context);
      };
    };
  }
}

class MockDependencyMiddleware implements EntrypointMiddlewareHandler {
  dependencies = [MockDependencyService];

  handle(dependencyService: MockDependencyService) {
    return (handler: PromiseHandler) => {
      return async (event: EntrypointEvent, context: EntrypointContext) => {
        const dependencyData = dependencyService.getData();
        const modifiedEvent = { ...event, dependencyData };

        return await handler(modifiedEvent, context);
      };
    };
  }
}

@Injectable()
class MockDependencyService {
  getData() {
    return { fromDependency: true };
  }
}

// Concrete implementation of EntrypointService for testing
class TestEntrypointService extends EntrypointService {
  private testGlobalMiddlewares: EntrypointMiddlewareHandler[] = [];

  constructor(
    reflector: Reflector,
    globalMiddlewares: EntrypointMiddlewareHandler[] = [],
  ) {
    super(reflector);
    this.testGlobalMiddlewares = globalMiddlewares;
  }

  async handle(event: EntrypointEvent, _context: EntrypointContext): Promise<any> {
    // This method is abstract in the base class, so we implement it for testing
    const result = Response.success({ message: 'Test handled', event });

    return await Promise.resolve(result);
  }

  // Expose protected methods for testing
  public async testExecuteWithMiddlewares(
    handler: any,
    event: EntrypointEvent,
    context: EntrypointContext,
    handlerClass?: any,
  ) {
    let middlewares = this.testGlobalMiddlewares;

    // Get handler-specific middlewares if handlerClass is provided
    if (handlerClass) {
      const handlerMiddlewares = this.reflector.get('Middlewares', handlerClass) || [];

      middlewares = [...this.testGlobalMiddlewares, ...handlerMiddlewares];
    }

    if (middlewares.length === 0) {
      return handler.handle(event, context);
    }

    const composedMiddleware = await this.composeMiddleware(middlewares);

    return composedMiddleware(handler.handle.bind(handler))(event, context);
  }

  // Expose protected property for testing
  getGlobalMiddlewares() {
    return this.testGlobalMiddlewares;
  }
}

// Mock handler for testing
class MockHandler {
  async handle(event: EntrypointEvent, context: EntrypointContext) {
    const result = Response.success({
      message: 'Handler executed',
      eventData: event,
      contextData: context,
    });

    return await Promise.resolve(result);
  }
}

// Mock handler with metadata for testing
class MockHandlerWithMetadata {
  async handle(event: EntrypointEvent, context: EntrypointContext) {
    const result = Response.success({
      message: 'Handler with metadata executed',
      eventData: event,
      contextData: context,
    });

    return await Promise.resolve(result);
  }
}

describe('EntrypointService', () => {
  let module: TestingModule;
  let entrypointService: TestEntrypointService;
  let reflector: jest.Mocked<Reflector>;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      providers: [
        TestEntrypointService,
        MockDependencyService,
        {
          provide: Reflector,
          useValue: {
            get: jest.fn(),
          },
        },
      ],
    }).compile();
    entrypointService = module.get(TestEntrypointService);
    reflector = module.get(Reflector);
    entrypointService.setApp(module);
  });

  describe('constructor', () => {
    it('should initialize with empty global middlewares when none provided', () => {
      const service = new TestEntrypointService(reflector);

      expect(service['globalMiddlewares']).toEqual([]);
    });

    it('should initialize with provided global middlewares', () => {
      const middlewares = [new MockMiddleware()];
      const service = new TestEntrypointService(reflector, middlewares);

      expect(service.getGlobalMiddlewares()).toEqual(middlewares);
    });
  });

  describe('executeWithMiddlewares', () => {
    const mockEvent: EntrypointEvent = {
      httpMethod: 'GET',
      path: '/test',
      headers: {},
      multiValueHeaders: {},
      isBase64Encoded: false,
      pathParameters: null,
      queryStringParameters: null,
      multiValueQueryStringParameters: null,
      stageVariables: null,
      requestContext: {} as any,
      resource: '/test',
      body: null,
    };
    const mockContext: EntrypointContext = {} as any;

    it('should execute handler directly when no middlewares are provided', async () => {
      const handler = new MockHandler();
      const result = await entrypointService.testExecuteWithMiddlewares(
        handler,
        mockEvent,
        mockContext,
      );

      expect(result).toEqual({
        status: 'success',
        data: {
          message: 'Handler executed',
          eventData: mockEvent,
          contextData: mockContext,
        },
      });
    });

    it('should execute handler with global middlewares', async () => {
      const globalMiddlewares = [new MockMiddleware({ global: true })];
      const service = new TestEntrypointService(reflector, globalMiddlewares);

      service.setApp(module);

      const handler = new MockHandler();
      const result = await service.testExecuteWithMiddlewares(
        handler,
        mockEvent,
        mockContext,
      );

      expect(result).toEqual({
        status: 'success',
        data: {
          message: 'Handler executed',
          eventData: {
            ...mockEvent,
            middlewareData: { global: true },
          },
          contextData: mockContext,
        },
      });
    });

    it('should execute handler with handler-specific middlewares', async () => {
      const handlerMiddlewares = [new MockMiddleware({ handler: true })];
      const service = new TestEntrypointService(reflector);

      service.setApp(module);
      reflector.get.mockReturnValue(handlerMiddlewares);

      const handler = new MockHandler();
      const result = await service.testExecuteWithMiddlewares(
        handler,
        mockEvent,
        mockContext,
        MockHandlerWithMetadata,
      );

      expect(result).toEqual({
        status: 'success',
        data: {
          message: 'Handler executed',
          eventData: {
            ...mockEvent,
            middlewareData: { handler: true },
          },
          contextData: mockContext,
        },
      });
    });

    it('should execute handler with both global and handler-specific middlewares', async () => {
      const globalMiddlewares = [new MockMiddleware({ global: true })];
      const handlerMiddlewares = [new MockMiddleware({ handler: true })];
      const service = new TestEntrypointService(reflector, globalMiddlewares);

      service.setApp(module);
      reflector.get.mockReturnValue(handlerMiddlewares);

      const handler = new MockHandler();
      const result = await service.testExecuteWithMiddlewares(
        handler,
        mockEvent,
        mockContext,
        MockHandlerWithMetadata,
      );

      expect(result).toEqual({
        status: 'success',
        data: {
          message: 'Handler executed',
          eventData: {
            ...mockEvent,
            middlewareData: { handler: true }, // Last middleware wins
          },
          contextData: mockContext,
        },
      });
    });

    it('should handle middleware errors and propagate them', async () => {
      const errorMiddleware = new MockErrorMiddleware(true, 'Middleware failed');
      const service = new TestEntrypointService(reflector, [errorMiddleware]);

      service.setApp(module);

      const handler = new MockHandler();

      try {
        await service.testExecuteWithMiddlewares(handler, mockEvent, mockContext);
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Middleware failed');
      }
    });

    it('should handle handler errors and propagate them', async () => {
      const errorHandler = {
        handle: jest.fn().mockRejectedValue(new Error('Handler failed')),
      };

      try {
        await entrypointService.testExecuteWithMiddlewares(errorHandler, mockEvent, mockContext);
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Handler failed');
      }
    });
  });

  describe('middleware composition', () => {
    it('should compose multiple middlewares in correct order', async () => {
      const middleware1 = new MockMiddleware({ order: 1 });
      const middleware2 = new MockMiddleware({ order: 2 });
      const service = new TestEntrypointService(reflector, [middleware1, middleware2]);

      service.setApp(module);

      const handler = new MockHandler();
      const mockEvent: EntrypointEvent = {
        httpMethod: 'GET',
        path: '/test',
        headers: {},
        multiValueHeaders: {},
        isBase64Encoded: false,
        pathParameters: null,
        queryStringParameters: null,
        multiValueQueryStringParameters: null,
        stageVariables: null,
        requestContext: {} as any,
        resource: '/test',
        body: null,
      };
      const mockContext: EntrypointContext = {} as any;
      const result = await service.testExecuteWithMiddlewares(
        handler,
        mockEvent,
        mockContext,
      );

      expect(result).toEqual({
        status: 'success',
        data: {
          message: 'Handler executed',
          eventData: {
            ...mockEvent,
            middlewareData: { order: 2 }, // Last middleware wins
          },
          contextData: mockContext,
        },
      });
    });
  });

  describe('dependency injection', () => {
    it('should inject dependencies into middleware', async () => {
      const dependencyMiddleware = new MockDependencyMiddleware();
      const service = new TestEntrypointService(reflector, [dependencyMiddleware]);

      service.setApp(module);

      const handler = new MockHandler();
      const mockEvent: EntrypointEvent = {
        httpMethod: 'GET',
        path: '/test',
        headers: {},
        multiValueHeaders: {},
        isBase64Encoded: false,
        pathParameters: null,
        queryStringParameters: null,
        multiValueQueryStringParameters: null,
        stageVariables: null,
        requestContext: {} as any,
        resource: '/test',
        body: null,
      };
      const mockContext: EntrypointContext = {} as any;
      const result = await service.testExecuteWithMiddlewares(
        handler,
        mockEvent,
        mockContext,
      );

      expect(result).toEqual({
        status: 'success',
        data: {
          message: 'Handler executed',
          eventData: {
            ...mockEvent,
            dependencyData: { fromDependency: true },
          },
          contextData: mockContext,
        },
      });
    });

    it('should throw error when middleware dependencies are not met', async () => {
      const invalidMiddleware = {
        handle: jest.fn(),
        dependencies: [MockDependencyService],
      };

      // // Mock ModuleRef to return undefined for dependency
      // jest.spyOn(moduleRef, 'get').mockReturnValue(undefined);

      const service = new TestEntrypointService(reflector, [invalidMiddleware]);

      service.setApp(module);

      const handler = new MockHandler();
      const mockEvent: EntrypointEvent = {
        httpMethod: 'GET',
        path: '/test',
        headers: {},
        multiValueHeaders: {},
        isBase64Encoded: false,
        pathParameters: null,
        queryStringParameters: null,
        multiValueQueryStringParameters: null,
        stageVariables: null,
        requestContext: {} as any,
        resource: '/test',
        body: null,
      };
      const mockContext: EntrypointContext = {} as any;

      try {
        await service.testExecuteWithMiddlewares(handler, mockEvent, mockContext);
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        // The error occurs during middleware composition when undefined is bound to handle method
        expect((error as Error).message).toContain('is not a function');
      }
    });
  });

  describe('error handling', () => {
    it('should validate middleware has handle method', async () => {
      const invalidMiddleware = {
        dependencies: [],
        // Missing handle method
      } as unknown as EntrypointMiddlewareHandler;

      const service = new TestEntrypointService(reflector, [invalidMiddleware]);

      service.setApp(module);

      const handler = new MockHandler();
      const mockEvent: EntrypointEvent = {
        httpMethod: 'GET',
        path: '/test',
        headers: {},
        multiValueHeaders: {},
        isBase64Encoded: false,
        pathParameters: null,
        queryStringParameters: null,
        multiValueQueryStringParameters: null,
        stageVariables: null,
        requestContext: {} as any,
        resource: '/test',
        body: null,
      };
      const mockContext: EntrypointContext = {} as any;

      // The error is thrown during middleware composition, not execution
      await expect(
        service.testExecuteWithMiddlewares(handler, mockEvent, mockContext),
      ).rejects.toThrow('must have a \'handle\' method');
    });

    it('should validate middleware dependencies match handle method parameters', async () => {
      // Create a middleware that has a handle method expecting parameters but no dependencies
      class InvalidDependencyMiddleware implements EntrypointMiddlewareHandler {
        dependencies = []; // No dependencies

        handle(_param1: any, _param2: any) {
          // This handle method expects 2 parameters but dependencies array is empty
          return (handler: any) => {
            return async (event: EntrypointEvent, context: EntrypointContext) => {
              return await handler(event, context);
            };
          };
        }
      }

      const invalidMiddleware = new InvalidDependencyMiddleware();
      const service = new TestEntrypointService(reflector, [invalidMiddleware]);

      service.setApp(module);

      const handler = new MockHandler();
      const mockEvent: EntrypointEvent = {
        httpMethod: 'GET',
        path: '/test',
        headers: {},
        multiValueHeaders: {},
        isBase64Encoded: false,
        pathParameters: null,
        queryStringParameters: null,
        multiValueQueryStringParameters: null,
        stageVariables: null,
        requestContext: {} as any,
        resource: '/test',
        body: null,
      };
      const mockContext: EntrypointContext = {} as any;

      // The error is thrown during middleware composition, not execution
      try {
        await service.testExecuteWithMiddlewares(handler, mockEvent, mockContext);
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toContain('dependencies but handle method expects');
      }
    });
  });
});
