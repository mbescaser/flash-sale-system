import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';

import { Config, config } from './config/config';
import { ActionModule } from './core/action/action.module';
import { RouterModule } from './core/router/router.module';
import { CacheModule } from './shared/cache/cache.module';
import { DatabaseModule } from './shared/database/database.module';
import { RepositoriesModule } from './shared/repositories/repositories.module';
import { FlashSalesModule } from './features/flash-sales/flash-sales.module';
import { PurchasesModule } from './features/purchases/purchases.module';
import { ErrorMiddleware } from './shared/middlewares/error.middleware';
import { JsonBodyParserMiddleware } from './shared/middlewares/json-body-parser.middleware';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      skipProcessEnv: true,
      load: [config],
    }),
    ActionModule.forRoot({
      globalMiddlewares: [new ErrorMiddleware()],
    }),
    RouterModule.forRoot({
      globalMiddlewares: [new JsonBodyParserMiddleware()],
    }),
    DatabaseModule.forRootAsync({
      useFactory: (configService: ConfigService<Config, true>) => {
        const databaseConfig = configService.get('database', { infer: true });

        return databaseConfig;
      },
      inject: [ConfigService],
    }),
    CacheModule.forRootAsync({
      useFactory: (configService: ConfigService<Config, true>) => {
        const redisConfig = configService.get('redis', { infer: true });

        return redisConfig;
      },
      inject: [ConfigService],
    }),
    RepositoriesModule,
    FlashSalesModule,
    PurchasesModule,
  ],
})
export class AppModule {}
