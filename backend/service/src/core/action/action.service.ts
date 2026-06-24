import { Inject, Injectable, Scope } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { ActionHandler, ActionEvent, ActionContext, ActionServiceOptions, ActionResponse } from './action.types';
import { Middlewares } from './action.decorators';
import { ACTIONS_SERVICE_OPTIONS } from './action.constants';
import { EntrypointService } from '../helpers/entrypoint/entrypoint.service';
import { Response } from '../helpers/entrypoint/utils/response';

@Injectable()
export class ActionService extends EntrypointService {
  private actionHandlers = new Map<string, new (...args: any[]) => ActionHandler>();

  constructor(
    @Inject(Reflector) reflector: Reflector,
    @Inject(ACTIONS_SERVICE_OPTIONS) options: ActionServiceOptions,
  ) {
    super(reflector);

    this.globalMiddlewares = options.globalMiddlewares ?? [];
  }

  registerAction(action: string, handlerClass: new (...args: any[]) => ActionHandler) {
    if (this.actionHandlers.has(action)) {
      const existingHandler = this.actionHandlers.get(action);

      throw new Error(
        `Action '${action}' is already registered with handler '${existingHandler?.name}'. Cannot register duplicate action with handler '${handlerClass.name}'.`,
      );
    }

    this.actionHandlers.set(action, handlerClass);
  }

  async routeAction<T extends ActionEvent, U extends ActionContext>(event: T, context: U): Promise<ActionResponse> {
    if (!this.app) {
      throw new Error('App is not set');
    }

    const handlerClass = this.actionHandlers.get(event.action);

    if (handlerClass) {
      const scope = this.getProviderScope(handlerClass);
      const handlerInstance = scope === Scope.DEFAULT
        ? this.app.get(handlerClass)
        : await this.app.resolve(handlerClass);

      if (handlerInstance) {
        const middlewares = this.reflector.get(Middlewares, handlerClass) || [];
        const composedMiddleware = await this.composeMiddleware<T, ActionResponse, U>(middlewares);
        const handlerWithMiddleware = composedMiddleware(handlerInstance.handle.bind(handlerInstance));

        return await handlerWithMiddleware(event, context);
      }
    }

    return Response.error(new Error('Action not found'));
  }

  getAvailableActions() {
    return Array.from(this.actionHandlers.keys());
  }

  hasAction(action: string) {
    return this.actionHandlers.has(action);
  }
}
