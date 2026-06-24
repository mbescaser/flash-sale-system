import 'source-map-support/register';
import 'reflect-metadata';

import { ActionService } from './core/action/action.service';
import { Response } from './core/helpers/entrypoint/utils/response';
import { ActionContext, ActionEvent } from './core/action/action.types';
import { createApp } from './app';

export const main = async (event: ActionEvent, context: ActionContext) => {
  context.callbackWaitsForEmptyEventLoop = false;

  const app = await createApp();
  const actionService = app.get(ActionService);

  actionService.setApp(app);

  try {
    return await actionService.routeAction(event, context);
  } catch (error) {
    return Response.error(error);
  }
};
