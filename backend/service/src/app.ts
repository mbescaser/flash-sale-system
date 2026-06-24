import { NestFactory } from '@nestjs/core';
import pMemoize from 'p-memoize';

import { AppModule } from './app.module';

export const createApp = pMemoize(async () => {
  const app = await NestFactory.createApplicationContext(AppModule);

  await app.init();

  return app;
});
