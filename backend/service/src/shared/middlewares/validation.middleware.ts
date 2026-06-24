import { z } from 'zod';

import { ActionContext, ActionEvent, ActionMiddlewareHandler, ActionPromiseHandler } from '@/core/action/action.types';
import { ValidationError } from '@/core/errors/validation.error';

type ValidationMiddlewareInputEvent = ActionEvent;
type ValidationMiddlewareOutputEvent = ActionEvent<{ body: unknown }>;

export class ValidationMiddleware implements ActionMiddlewareHandler {
  dependencies = [];

  constructor(private schema: z.ZodType) {}

  handle() {
    return (handler: ActionPromiseHandler<ValidationMiddlewareOutputEvent>) => {
      return async (event: ValidationMiddlewareInputEvent, context: ActionContext) => {
        if (!event.body) {
          throw new Error('Body is required');
        }

        try {
          const result = await this.schema.parse(event.body);

          return await handler({ ...event, body: result }, context);
        } catch (error) {
          if (error instanceof z.ZodError) {
            throw new ValidationError('Validation failed', z.flattenError(error).fieldErrors);
          }

          throw error;
        }
      };
    };
  }
}
