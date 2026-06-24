import { EntrypointEvent, EntrypointContext, MiddlewareFunction, PromiseHandler } from '../entrypoint.types';

export function compose<TEvent = EntrypointEvent, TResult = any, TContext = EntrypointContext>(
  ...middlewareFunctions: MiddlewareFunction<TEvent, TResult, TContext>[]
) {
  return (handler: PromiseHandler<TEvent, TResult, TContext>) => {
    return async (event: TEvent, context: TContext): Promise<TResult> => {
      const chainMiddlewares = (
        middlewares: MiddlewareFunction<TEvent, TResult, TContext>[],
        currentHandler: PromiseHandler<TEvent, TResult, TContext>,
      ): PromiseHandler<TEvent, TResult, TContext> => {
        if (middlewares.length === 0) {
          return currentHandler;
        }

        const [lastMiddleware, ...restOfMiddlewares] = middlewares;
        const nextHandler = lastMiddleware(currentHandler);

        return chainMiddlewares(restOfMiddlewares, nextHandler);
      };

      const finalHandler = chainMiddlewares(middlewareFunctions.toReversed(), handler);

      return await finalHandler(event, context);
    };
  };
}

export function composeHandler<TEvent = EntrypointEvent, TResult = any, TContext = EntrypointContext>(
  handler: PromiseHandler<TEvent, TResult, TContext>,
  ...middlewareFunctions: MiddlewareFunction<TEvent, TResult, TContext>[]
): PromiseHandler<TEvent, TResult, TContext> {
  const chainMiddlewares = (
    middlewares: MiddlewareFunction<TEvent, TResult, TContext>[],
    currentHandler: PromiseHandler<TEvent, TResult, TContext>,
  ): PromiseHandler<TEvent, TResult, TContext> => {
    if (middlewares.length === 0) {
      return currentHandler;
    }

    const [lastMiddleware, ...restOfMiddlewares] = middlewares;
    const nextHandler = lastMiddleware(currentHandler);

    return chainMiddlewares(restOfMiddlewares, nextHandler);
  };

  return chainMiddlewares(middlewareFunctions.toReversed(), handler);
}
