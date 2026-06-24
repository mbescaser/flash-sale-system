import { APIGatewayProxyEvent, Context } from 'aws-lambda';
import { Class, IsEmptyObject } from 'type-fest';

export type EntrypointEvent<T = Record<string, any>> = IsEmptyObject<T> extends false ? Omit<APIGatewayProxyEvent, keyof T> & T : APIGatewayProxyEvent;

export type EntrypointContext = Context;

export type PromiseHandler<T = any, U = any, V = any> = (event: T, context: V) => Promise<U>;

export type MiddlewareFunction<TEvent = EntrypointEvent, TResult = any, TContext = EntrypointContext> = (handler: PromiseHandler<TEvent, TResult, TContext>) => PromiseHandler<TEvent, TResult, TContext>;

export interface EntrypointMiddlewareHandler<T extends PromiseHandler = PromiseHandler> {
  handle(...args: any[]): (handler: T) => T;
  dependencies: (Class<any> | string | symbol)[];
}
