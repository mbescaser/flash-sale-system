import { HttpResponse } from '../helpers/entrypoint/utils/response';
import { EntrypointEvent, EntrypointContext, PromiseHandler, EntrypointMiddlewareHandler } from '../helpers/entrypoint/entrypoint.types';

export type RouteResponse<T = any> = HttpResponse<T>;

export interface RouteHandler<T = any> {
  handle(...args: any[]): Promise<RouteResponse<T>>;
}

export type RoutePromiseHandler<T = any> = PromiseHandler<T, RouteResponse, RouteContext>;

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface RouteMiddlewareHandler extends EntrypointMiddlewareHandler<RoutePromiseHandler> {}

export type RouteMethods = {
  GET?: new (...args: any[]) => RouteHandler;
  POST?: new (...args: any[]) => RouteHandler;
  PUT?: new (...args: any[]) => RouteHandler;
  DELETE?: new (...args: any[]) => RouteHandler;
  PATCH?: new (...args: any[]) => RouteHandler;
  HEAD?: new (...args: any[]) => RouteHandler;
  OPTIONS?: new (...args: any[]) => RouteHandler;
};

export type RouterServiceOptions = {
  globalMiddlewares?: RouteMiddlewareHandler[];
};
export type RouteEvent<T = Record<string, any>> = EntrypointEvent<T>;

export type RouteContext = EntrypointContext;
