import { ActionContext, ActionEvent, ActionMiddlewareHandler, ActionPromiseHandler } from '@/core/action/action.types';
import { DatabaseTransactionService } from '@/shared/database/database-transaction.service';

export class DatabaseTransactionMiddleware implements ActionMiddlewareHandler {
  dependencies = [DatabaseTransactionService];

  handle(databaseTransactionService: DatabaseTransactionService) {
    return (handler: ActionPromiseHandler<ActionEvent>) => {
      return async (event: ActionEvent, context: ActionContext) => {
        return await databaseTransactionService.transaction(
          async () => await handler(event, context),
        );
      };
    };
  }
}
