import { Response } from '@/core/helpers/entrypoint/utils/response';
import { RouteContext, RouteEvent, RouteMiddlewareHandler, RoutePromiseHandler } from '@/core/router/router.types';

type JsonBodyParserMiddlewareInputEvent = RouteEvent;
type JsonBodyParserMiddlewareOutputEvent = RouteEvent<{ body: unknown }>;

export class JsonBodyParserMiddleware implements RouteMiddlewareHandler {
  dependencies = [];

  handle() {
    return (handler: RoutePromiseHandler<JsonBodyParserMiddlewareOutputEvent>) => {
      return async (event: JsonBodyParserMiddlewareInputEvent, context: RouteContext) => {
        if (typeof event.body !== 'string') {
          return await handler(event, context);
        }

        let body: unknown;

        try {
          body = JSON.parse(event.body);
        } catch {
          return Response.http(400, { message: 'Invalid JSON body' });
        }

        return await handler({ ...event, body }, context);
      };
    };
  }
}
