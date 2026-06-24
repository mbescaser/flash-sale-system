import { Reflector, NestContainer } from '@nestjs/core';
import { INestApplicationContext, Scope } from '@nestjs/common';
import { Module } from '@nestjs/core/injector/module';

import { EntrypointContext, EntrypointEvent, EntrypointMiddlewareHandler } from './entrypoint.types';
import { compose } from './utils/middleware';

export abstract class EntrypointService {
  protected app?: INestApplicationContext;

  protected globalMiddlewares: EntrypointMiddlewareHandler[] = [];

  constructor(protected reflector: Reflector) {}

  setApp(app: INestApplicationContext) {
    this.app = app;
  }

  protected getProviderScope(provider: EntrypointMiddlewareHandler['dependencies'][number]) {
    if (!this.app) {
      throw new Error('App is not set');
    }

    const container = (this.app as unknown as { container: NestContainer }).container;
    const modules = container.getModules();

    for (const [token, wrapper] of this.iterateAllWrappers(modules)) {
      if (token === provider || wrapper.metatype === provider) {
        return wrapper.scope ?? Scope.DEFAULT;
      }
    }

    return Scope.DEFAULT;
  }

  protected async composeMiddleware<
    TEvent = EntrypointEvent,
    TResult = any,
    TContext = EntrypointContext,
  >(handlerMiddlewares: EntrypointMiddlewareHandler[]) {
    if (!this.app) {
      throw new Error('Root module ref is not set');
    }

    const app = this.app;
    const middlewares = [...this.globalMiddlewares, ...handlerMiddlewares];

    middlewares.forEach((middleware) => {
      this.validateMiddlewareDependencies(middleware);
    });

    const injectedMiddlewares = await Promise.all(middlewares.map(async (middleware) => {
      const parameterCount = middleware.handle.length;
      const dependencies = middleware.dependencies
        .slice(0, parameterCount);
      const instances = await Promise.all(dependencies.map(async (dependency) => {
        const scope = this.getProviderScope(dependency);

        if (scope === Scope.DEFAULT) {
          return app.get<typeof dependency>(dependency);
        }

        return await app.resolve<typeof dependency>(dependency);
      }));

      return Object.assign(middleware, {
        handle: middleware.handle.bind(middleware, ...instances),
      });
    }));

    return compose<TEvent, TResult, TContext>(
      ...injectedMiddlewares.map((middleware) => middleware.handle()),
    );
  }

  private validateMiddlewareDependencies(middlewareInstance: EntrypointMiddlewareHandler) {
    if (!middlewareInstance.handle || typeof middlewareInstance.handle !== 'function') {
      throw new Error(`Middleware ${middlewareInstance.constructor.name} must have a 'handle' method`);
    }

    const dependencyCount = middlewareInstance.dependencies.length;
    const parameterCount = middlewareInstance.handle.length;

    if (dependencyCount < parameterCount) {
      const dependencyNames = middlewareInstance.dependencies.map((dependency) => {
        if (typeof dependency === 'function') {
          return dependency.name;
        }

        if (typeof dependency === 'symbol') {
          return dependency.toString();
        }

        return dependency;
      }).join(', ');

      throw new Error(
        `Middleware ${middlewareInstance.constructor.name} has ${dependencyCount} dependencies but handle method expects ${parameterCount} parameters. `
        + `Dependencies: [${dependencyNames}]. `
        + `Please ensure the handle method signature matches the dependencies array.`,
      );
    }
  }

  private* iterateAllWrappers(modules: Map<string, Module>) {
    for (const module of modules.values()) {
      yield* module.providers.entries();
      yield* module.injectables.entries();
    }
  }
}
