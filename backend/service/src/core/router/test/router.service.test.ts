import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';

import { RouterService } from '@/core/router/router.service';
import { RouteHandler, RouteMethods, RouteResponse } from '@/core/router/router.types';
import { Response } from '@/core/helpers/entrypoint/utils/response';

import { ROUTER_SERVICE_OPTIONS } from '../router.constants';

class MockRouteHandler implements RouteHandler {
  constructor(private mockResult?: any) {}

  handle(): Promise<RouteResponse> {
    if (this.mockResult) {
      return Promise.resolve(Response.http(200, this.mockResult));
    }

    return Promise.resolve(Response.http(200, { message: 'success' }));
  }
}

class MockErrorRouteHandler implements RouteHandler {
  handle(): Promise<RouteResponse> {
    throw new Error('Handler error');
  }
}

describe('RouterService', () => {
  let module: TestingModule;
  let service: RouterService;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      providers: [
        RouterService,
        MockRouteHandler,
        MockErrorRouteHandler,
        {
          provide: Reflector,
          useValue: {
            get: jest.fn(),
          },
        },
        {
          provide: ROUTER_SERVICE_OPTIONS,
          useValue: {
            globalMiddlewares: [],
          },
        },
      ],
    }).compile();

    service = module.get(RouterService);
    service.setApp(module);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('registerRoute', () => {
    it('should register a route successfully', () => {
      const path = '/test-route';
      const methods: RouteMethods = {
        GET: MockRouteHandler,
        POST: MockRouteHandler,
      };

      service.registerRoute(path, methods);

      expect(service.hasRoute(path)).toBe(true);
      expect(service.getAvailableRoutes()).toContainEqual({
        path,
        methods: ['GET', 'POST'],
      });
    });

    it('should merge methods for existing routes', () => {
      const path = '/test-route';
      const initialMethods: RouteMethods = {
        GET: MockRouteHandler,
      };
      const additionalMethods: RouteMethods = {
        POST: MockRouteHandler,
        PUT: MockRouteHandler,
      };

      service.registerRoute(path, initialMethods);
      service.registerRoute(path, additionalMethods);

      const availableRoutes = service.getAvailableRoutes();
      const route = availableRoutes.find((r) => r.path === path);

      expect(route).toBeDefined();
      expect(route?.methods).toHaveLength(3);
      expect(route?.methods).toEqual(expect.arrayContaining(['GET', 'POST', 'PUT']));
    });

    it('should throw error when registering duplicate methods', () => {
      const path = '/test-route';
      const initialMethods: RouteMethods = {
        GET: MockRouteHandler,
      };
      const duplicateMethods: RouteMethods = {
        GET: MockErrorRouteHandler, // Same method, different handler
      };

      service.registerRoute(path, initialMethods);

      expect(() => {
        service.registerRoute(path, duplicateMethods);
      }).toThrow(`Route '/test-route' already has handlers for methods: GET. Cannot register duplicate methods.`);
    });
  });

  describe('routeRequest', () => {
    const mockEvent = {
      path: '/test-route',
      httpMethod: 'GET',
      headers: {},
      multiValueHeaders: {},
      isBase64Encoded: false,
      pathParameters: null,
      queryStringParameters: null,
      multiValueQueryStringParameters: null,
      stageVariables: null,
      requestContext: {} as any,
      resource: '',
      body: null,
    };
    const mockContext = {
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

    it('should route request successfully', async () => {
      const path = '/test-route';
      const methods: RouteMethods = {
        GET: MockRouteHandler,
      };
      const mockHandlerInstance = new MockRouteHandler({ test: 'data' });

      service.registerRoute(path, methods);
      jest.spyOn(module, 'get').mockReturnValue(mockHandlerInstance as any);

      const result = await service.routeRequest(mockEvent, mockContext);

      expect(module.get).toHaveBeenCalledWith(MockRouteHandler);
      expect(result).toEqual(Response.http(200, { test: 'data' }));
    });

    it('should return 404 for unknown route', async () => {
      const unknownPath = '/unknown-route';
      const eventWithUnknownPath = { ...mockEvent, path: unknownPath };
      const result = await service.routeRequest(eventWithUnknownPath, mockContext);

      expect(result).toEqual(Response.http(404, { message: 'Not found' }));
    });

    it('should return 404 for unsupported HTTP method', async () => {
      const path = '/test-route';
      const methods: RouteMethods = {
        GET: MockRouteHandler,
      };
      const eventWithUnsupportedMethod = { ...mockEvent, httpMethod: 'POST' };

      service.registerRoute(path, methods);

      const result = await service.routeRequest(eventWithUnsupportedMethod, mockContext);

      expect(result).toEqual(Response.http(404, { message: 'Not found' }));
    });

    it('should return 404 when handler instance cannot be retrieved', async () => {
      const path = '/test-route';
      const methods: RouteMethods = {
        GET: MockRouteHandler,
      };

      service.registerRoute(path, methods);
      jest.spyOn(module, 'get').mockReturnValue(null as any);

      const result = await service.routeRequest(mockEvent, mockContext);

      expect(result).toEqual(Response.http(404, { message: 'Not found' }));
    });

    it('should handle handler error gracefully', async () => {
      const path = '/test-route';
      const methods: RouteMethods = {
        GET: MockErrorRouteHandler,
      };
      const mockHandlerInstance = new MockErrorRouteHandler();

      service.registerRoute(path, methods);
      jest.spyOn(module, 'get').mockReturnValue(mockHandlerInstance as any);

      try {
        await service.routeRequest(mockEvent, mockContext);
        expect(false).toBe(true); // Should not reach here
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toBe('Handler error');
      }
    });
  });

  describe('getAvailableRoutes', () => {
    it('should return empty array when no routes are registered', () => {
      expect(service.getAvailableRoutes()).toEqual([]);
    });

    it('should return all registered routes with their methods', () => {
      const routes = [
        { path: '/route1', methods: { GET: MockRouteHandler } },
        { path: '/route2', methods: { POST: MockRouteHandler, PUT: MockRouteHandler } },
        { path: '/route3', methods: { DELETE: MockRouteHandler } },
      ];

      routes.forEach((route) => {
        service.registerRoute(route.path, route.methods);
      });

      const availableRoutes = service.getAvailableRoutes();

      expect(availableRoutes).toHaveLength(3);
      expect(availableRoutes).toEqual(
        expect.arrayContaining([
          { path: '/route1', methods: ['GET'] },
          { path: '/route2', methods: ['POST', 'PUT'] },
          { path: '/route3', methods: ['DELETE'] },
        ]),
      );
    });
  });

  describe('hasRoute', () => {
    it('should return false for unregistered route', () => {
      expect(service.hasRoute('/unregistered-route')).toBe(false);
    });

    it('should return true for registered route', () => {
      const path = '/test-route';
      const methods: RouteMethods = {
        GET: MockRouteHandler,
      };

      service.registerRoute(path, methods);

      expect(service.hasRoute(path)).toBe(true);
    });

    it('should return true for specific method on registered route', () => {
      const path = '/test-route';
      const methods: RouteMethods = {
        GET: MockRouteHandler,
        POST: MockRouteHandler,
      };

      service.registerRoute(path, methods);

      expect(service.hasRoute(path, 'GET')).toBe(true);
      expect(service.hasRoute(path, 'POST')).toBe(true);
    });

    it('should return false for specific method not on registered route', () => {
      const path = '/test-route';
      const methods: RouteMethods = {
        GET: MockRouteHandler,
      };

      service.registerRoute(path, methods);

      expect(service.hasRoute(path, 'POST')).toBe(false);
    });
  });

  describe('getRouteMethods', () => {
    it('should return empty array for unregistered route', () => {
      expect(service.getRouteMethods('/unregistered-route')).toEqual([]);
    });

    it('should return all methods for registered route', () => {
      const path = '/test-route';
      const methods: RouteMethods = {
        GET: MockRouteHandler,
        POST: MockRouteHandler,
        PUT: MockRouteHandler,
      };

      service.registerRoute(path, methods);

      const routeMethods = service.getRouteMethods(path);

      expect(routeMethods).toHaveLength(3);
      expect(routeMethods).toEqual(expect.arrayContaining(['GET', 'POST', 'PUT']));
    });
  });

  describe('global middlewares', () => {
    it('should initialize with global middlewares from options', async () => {
      const mockMiddleware = jest.fn();
      const options = {
        globalMiddlewares: [mockMiddleware],
      };
      const testingModule = await Test.createTestingModule({
        providers: [
          RouterService,
          {
            provide: Reflector,
            useValue: { get: jest.fn() },
          },
          {
            provide: ROUTER_SERVICE_OPTIONS,
            useValue: options,
          },
        ],
      }).compile();
      const serviceWithGlobalMiddlewares = testingModule.get(RouterService);

      expect((serviceWithGlobalMiddlewares as any).globalMiddlewares).toEqual([mockMiddleware]);
    });

    it('should use empty array when no global middlewares provided', () => {
      expect((service as any).globalMiddlewares).toEqual([]);
    });
  });
});
