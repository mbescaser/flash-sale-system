import { IsEmptyObject } from 'type-fest';

import { ErrorResponse, SuccessResponse, SuccessResponseWithData } from '../helpers/entrypoint/utils/response';
import { EntrypointEvent, EntrypointContext, PromiseHandler, EntrypointMiddlewareHandler } from '../helpers/entrypoint/entrypoint.types';

export type ActionResponse<T = any> = SuccessResponse | SuccessResponseWithData<T> | ErrorResponse;

export interface ActionHandler<T = any> {
  handle(...args: any[]): Promise<ActionResponse<T>>;
}

export type ActionPromiseHandler<T = any> = PromiseHandler<T, ActionResponse, ActionContext>;

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface ActionMiddlewareHandler extends EntrypointMiddlewareHandler<ActionPromiseHandler> {}

export type ActionServiceOptions = {
  globalMiddlewares?: ActionMiddlewareHandler[];
};

export type ActionEvent<T = Record<string, any>> = IsEmptyObject<T> extends false ? Omit<EntrypointEvent, keyof T> & T & { action: string } : Omit<EntrypointEvent, 'body'> & { body?: unknown; action: string };

export type ActionContext = EntrypointContext;
