import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';

import { API_URL } from './fixtures';
import { resetFlashSaleHandlers } from './msw-handlers';
import { server } from './msw-server';

beforeAll(() => {
  HTMLElement.prototype.hasPointerCapture = vi.fn();
  HTMLElement.prototype.setPointerCapture = vi.fn();
  HTMLElement.prototype.releasePointerCapture = vi.fn();
  HTMLElement.prototype.scrollIntoView = vi.fn();

  vi.stubEnv('VITE_API_URL', API_URL);
  server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetFlashSaleHandlers();
});

afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
});
