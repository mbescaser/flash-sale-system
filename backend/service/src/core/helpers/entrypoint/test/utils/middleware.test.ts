import { AsyncLocalStorage } from 'async_hooks';

import { EntrypointEvent, EntrypointContext, MiddlewareFunction, PromiseHandler } from '@/core/helpers/entrypoint/entrypoint.types';
import { compose } from '@/core/helpers/entrypoint/utils/middleware';

describe('compose with AsyncLocalStorage', () => {
  const context1Storage = new AsyncLocalStorage<{ counter: number; name: string }>();
  const context2Storage = new AsyncLocalStorage<{ counter: number; name: string }>();
  const createCounterMiddleware = (storage: AsyncLocalStorage<{ counter: number; name: string }>): MiddlewareFunction<EntrypointEvent, EntrypointContext> => {
    return (handler: PromiseHandler<EntrypointEvent, EntrypointContext>) => {
      return async (_event: EntrypointEvent, _context: EntrypointContext) => {
        const currentContext = storage.getStore();

        if (currentContext) {
          currentContext.counter++;
          console.log(`${currentContext.name} middleware executed, counter: ${currentContext.counter}`);
        }

        return await handler(_event, _context);
      };
    };
  };
  const createNamedMiddleware = (name: string): MiddlewareFunction<EntrypointEvent, EntrypointContext> => {
    return (handler: PromiseHandler<EntrypointEvent, EntrypointContext>) => {
      return async (_event: EntrypointEvent, _context: EntrypointContext) => {
        console.log(`${name} middleware executing`);

        const result = await handler(_event, _context);

        console.log(`${name} middleware completed`);

        return result;
      };
    };
  };
  const createMockHandler = (storage: AsyncLocalStorage<{ counter: number; name: string }>) => {
    return async (_event: EntrypointEvent, _context: EntrypointContext) => {
      const currentContext = storage.getStore();

      if (currentContext) {
        currentContext.counter++;
        console.log(`${currentContext.name} handler executed, counter: ${currentContext.counter}`);
      }

      return Promise.resolve({ status: 'success', data: { message: 'Handler completed' } });
    };
  };

  describe('single context execution', () => {
    it('should maintain AsyncLocalStorage context through middleware chain', async () => {
      const middleware1 = createCounterMiddleware(context1Storage);
      const middleware2 = createCounterMiddleware(context1Storage);
      const mockHandler = createMockHandler(context1Storage);
      const composedHandler = compose(middleware1, middleware2)(mockHandler as any);
      const result = await context1Storage.run({ counter: 0, name: 'Context1' }, async () => {
        const event = {} as EntrypointEvent;
        const context = {} as EntrypointContext;

        return await composedHandler(event, context);
      });

      expect(result).toEqual({ status: 'success', data: { message: 'Handler completed' } });
    });

    it('should execute middleware in LTR order (first to last)', async () => {
      const firstMiddleware = createNamedMiddleware('First');
      const secondMiddleware = createNamedMiddleware('Second');
      const thirdMiddleware = createNamedMiddleware('Third');
      const mockHandler = (_event: EntrypointEvent, _context: EntrypointContext) => {
        console.log('Handler executing');

        return Promise.resolve({ status: 'success', data: { message: 'Handler completed' } } as any);
      };
      const composedHandler = compose(firstMiddleware, secondMiddleware, thirdMiddleware)(mockHandler);
      const executionLog: string[] = [];
      const originalConsoleLog = console.log;

      console.log = jest.fn((message: string) => {
        executionLog.push(message);
      });

      try {
        const event = {} as EntrypointEvent;
        const context = {} as EntrypointContext;

        await composedHandler(event, context);

        // Should execute in LTR order: First → Second → Third → Handler
        expect(executionLog).toHaveLength(7); // 3 middleware executing + 3 middleware completed + 1 handler
        expect(executionLog[0]).toBe('First middleware executing');
        expect(executionLog[1]).toBe('Second middleware executing');
        expect(executionLog[2]).toBe('Third middleware executing');
        expect(executionLog[3]).toBe('Handler executing');
        expect(executionLog[4]).toBe('Third middleware completed');
        expect(executionLog[5]).toBe('Second middleware completed');
        expect(executionLog[6]).toBe('First middleware completed');
      } finally {
        console.log = originalConsoleLog;
      }
    });

    it('should increment counter in correct order through middleware chain', async () => {
      const middleware1 = createCounterMiddleware(context1Storage);
      const middleware2 = createCounterMiddleware(context1Storage);
      const mockHandler = createMockHandler(context1Storage);
      const composedHandler = compose(middleware1, middleware2)(mockHandler as any);
      const executionLog: string[] = [];
      const originalConsoleLog = console.log;

      console.log = jest.fn((message: string) => {
        executionLog.push(message);
      });

      try {
        await context1Storage.run({ counter: 0, name: 'Context1' }, async () => {
          const event = {} as EntrypointEvent;
          const context = {} as EntrypointContext;

          return await composedHandler(event, context);
        });

        expect(executionLog).toHaveLength(3);
        expect(executionLog[0]).toContain('Context1 middleware executed, counter: 1');
        expect(executionLog[1]).toContain('Context1 middleware executed, counter: 2');
        expect(executionLog[2]).toContain('Context1 handler executed, counter: 3');
      } finally {
        console.log = originalConsoleLog;
      }
    });
  });

  describe('multiple context execution', () => {
    it('should maintain separate AsyncLocalStorage contexts', async () => {
      const middleware1 = createCounterMiddleware(context1Storage);
      const middleware2 = createCounterMiddleware(context2Storage);
      const mockHandler = createMockHandler(context1Storage);
      const composedHandler = compose(middleware1, middleware2)(mockHandler as any);
      const context1Log: string[] = [];
      const context2Log: string[] = [];

      await context1Storage.run({ counter: 0, name: 'Context1' }, async () => {
        const originalConsoleLog = console.log;

        console.log = jest.fn((message: string) => {
          if (message.includes('Context1')) {
            context1Log.push(message);
          }
        });

        try {
          const event = {} as EntrypointEvent;
          const context = {} as EntrypointContext;

          await composedHandler(event, context);
        } finally {
          console.log = originalConsoleLog;
        }
      });

      await context2Storage.run({ counter: 0, name: 'Context2' }, async () => {
        const originalConsoleLog = console.log;

        console.log = jest.fn((message: string) => {
          if (message.includes('Context2')) {
            context2Log.push(message);
          }
        });

        try {
          const event = {} as EntrypointEvent;
          const context = {} as EntrypointContext;

          await composedHandler(event, context);
        } finally {
          console.log = originalConsoleLog;
        }
      });

      expect(context1Log).toHaveLength(2);
      expect(context2Log).toHaveLength(1);
      expect(context1Log[0]).toContain('Context1 middleware executed, counter: 1');
      expect(context1Log[1]).toContain('Context1 handler executed, counter: 2');
      expect(context2Log[0]).toContain('Context2 middleware executed, counter: 1');
    });

    it('should not interfere between different AsyncLocalStorage instances', async () => {
      const middleware1 = createCounterMiddleware(context1Storage);
      const middleware2 = createCounterMiddleware(context2Storage);
      const mockHandler = createMockHandler(context1Storage);
      const composedHandler = compose(middleware1, middleware2)(mockHandler as any);
      const allLogs: string[] = [];

      await Promise.all([
        context1Storage.run({ counter: 0, name: 'Context1' }, async () => {
          const originalConsoleLog = console.log;

          console.log = jest.fn((message: string) => {
            allLogs.push(message);
          });

          try {
            const event = {} as EntrypointEvent;
            const context = {} as EntrypointContext;

            await composedHandler(event, context);
          } finally {
            console.log = originalConsoleLog;
          }
        }),
        context2Storage.run({ counter: 0, name: 'Context2' }, async () => {
          const originalConsoleLog = console.log;

          console.log = jest.fn((message: string) => {
            allLogs.push(message);
          });

          try {
            const event = {} as EntrypointEvent;
            const context = {} as EntrypointContext;

            await composedHandler(event, context);
          } finally {
            console.log = originalConsoleLog;
          }
        }),
      ]);

      const context1Logs = allLogs.filter((log) => log.includes('Context1'));
      const context2Logs = allLogs.filter((log) => log.includes('Context2'));

      expect(context1Logs).toHaveLength(2);
      expect(context2Logs).toHaveLength(1);
      expect(context1Logs[0]).toContain('Context1 middleware executed, counter: 1');
      expect(context1Logs[1]).toContain('Context1 handler executed, counter: 2');
      expect(context2Logs[0]).toContain('Context2 middleware executed, counter: 1');
    });
  });

  describe('context isolation', () => {
    it('should not leak context between different executions', async () => {
      const middleware = createCounterMiddleware(context1Storage);
      const mockHandler = createMockHandler(context1Storage);
      const composedHandler = compose(middleware)(mockHandler as any);
      const firstExecutionLog: string[] = [];
      const secondExecutionLog: string[] = [];

      await context1Storage.run({ counter: 0, name: 'Context1' }, async () => {
        const originalConsoleLog = console.log;

        console.log = jest.fn((message: string) => {
          firstExecutionLog.push(message);
        });

        try {
          const event = {} as EntrypointEvent;
          const context = {} as EntrypointContext;

          await composedHandler(event, context);
        } finally {
          console.log = originalConsoleLog;
        }
      });

      await context1Storage.run({ counter: 0, name: 'Context1' }, async () => {
        const originalConsoleLog = console.log;

        console.log = jest.fn((message: string) => {
          secondExecutionLog.push(message);
        });

        try {
          const event = {} as EntrypointEvent;
          const context = {} as EntrypointContext;

          await composedHandler(event, context);
        } finally {
          console.log = originalConsoleLog;
        }
      });

      expect(firstExecutionLog[0]).toContain('Context1 middleware executed, counter: 1');
      expect(firstExecutionLog[1]).toContain('Context1 handler executed, counter: 2');
      expect(secondExecutionLog[0]).toContain('Context1 middleware executed, counter: 1');
      expect(secondExecutionLog[1]).toContain('Context1 handler executed, counter: 2');
    });
  });
});
