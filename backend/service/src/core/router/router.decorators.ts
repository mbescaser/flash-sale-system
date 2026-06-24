import { Reflector } from '@nestjs/core';

import { RouteMiddlewareHandler } from './router.types';

export const Middlewares = Reflector.createDecorator<RouteMiddlewareHandler[]>();
