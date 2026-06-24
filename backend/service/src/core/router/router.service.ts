import { Inject, Injectable, Scope } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { RouteEvent, RouteContext, RouterServiceOptions, RouteMethods, RouteResponse } from './router.types';
import { ROUTER_SERVICE_OPTIONS } from './router.constants';
import { EntrypointService } from '../helpers/entrypoint/entrypoint.service';
import { Middlewares } from './router.decorators';
import { Response } from '../helpers/entrypoint/utils/response';

@Injectable()
export class RouterService extends EntrypointService {
  private RouteHandlers = new Map<string, RouteMethods>();

  constructor(
    @Inject(Reflector) reflector: Reflector,
    @Inject(ROUTER_SERVICE_OPTIONS) options: RouterServiceOptions,
  ) {
    super(reflector);

    this.globalMiddlewares = options.globalMiddlewares ?? [];
  }

  registerRoute(path: string, methods: RouteMethods) {
    if (this.RouteHandlers.has(path)) {
      const existingMethods = this.RouteHandlers.get(path);

      // Check for method conflicts
      const newMethods = Object.keys(methods) as Array<keyof RouteMethods>;
      const existingMethodNames = Object.keys(existingMethods || {});
      const conflicts = newMethods.filter((method) => existingMethodNames.includes(method));

      if (conflicts.length > 0) {
        throw new Error(
          `Route '${path}' already has handlers for methods: ${conflicts.join(', ')}. Cannot register duplicate methods.`,
        );
      }

      // Merge with existing methods
      this.RouteHandlers.set(path, { ...existingMethods, ...methods });
    } else {
      this.RouteHandlers.set(path, methods);
    }
  }

  async routeRequest<T extends RouteEvent, U extends RouteContext>(event: T, context: U): Promise<RouteResponse> {
    if (!this.app) {
      throw new Error('App is not set');
    }

    const routeMethods = this.RouteHandlers.get(event.path);

    if (routeMethods) {
      const handlerClass = routeMethods[event.httpMethod as keyof RouteMethods];

      if (handlerClass) {
        const scope = this.getProviderScope(handlerClass);
        const handlerInstance = scope === Scope.DEFAULT
          ? this.app.get(handlerClass)
          : await this.app.resolve(handlerClass);

        if (handlerInstance) {
          const middlewares = this.reflector.get(Middlewares, handlerClass) || [];
          const composedMiddleware = await this.composeMiddleware<T, RouteResponse, U>(middlewares);
          const handlerWithMiddleware = composedMiddleware(handlerInstance.handle.bind(handlerInstance));

          return await handlerWithMiddleware(event, context);
        }
      }
    }

    return Response.http(404, { message: 'Not found' });
  }

  getAvailableRoutes() {
    const routes: Array<{ path: string; methods: string[] }> = [];

    for (const [path, methods] of this.RouteHandlers.entries()) {
      routes.push({
        path,
        methods: Object.keys(methods),
      });
    }

    return routes;
  }

  hasRoute(path: string, method?: keyof RouteMethods) {
    const routeMethods = this.RouteHandlers.get(path);

    if (!routeMethods) {
      return false;
    }

    if (method) {
      return !!routeMethods[method];
    }

    return true;
  }

  getRouteMethods(path: string): string[] {
    const routeMethods = this.RouteHandlers.get(path);

    return routeMethods ? Object.keys(routeMethods) : [];
  }
}
