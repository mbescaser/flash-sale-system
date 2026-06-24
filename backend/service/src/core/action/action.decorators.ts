import { Reflector } from '@nestjs/core';

import { ActionMiddlewareHandler } from './action.types';

export const Middlewares = Reflector.createDecorator<ActionMiddlewareHandler[]>();
