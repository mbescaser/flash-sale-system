import { ActionContext, ActionEvent, ActionMiddlewareHandler, ActionPromiseHandler } from '@/core/action/action.types';
import { Response } from '@/core/helpers/entrypoint/utils/response';

export class ErrorMiddleware implements ActionMiddlewareHandler {
  dependencies = [];

  handle() {
    return (handler: ActionPromiseHandler<ActionEvent>) => {
      return async (event: ActionEvent, context: ActionContext) => {
        try {
          return await handler(event, context);
        } catch (error) {
          return Response.error(error);
        }
      };
    };
  }
}
