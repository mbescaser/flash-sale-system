import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiError, apiFetch } from './api-client';

const API_URL = 'http://localhost:3000';

describe('apiFetch', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('returns parsed JSON on success', async () => {
    vi.stubEnv('VITE_API_URL', API_URL);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ id: 'fs-1' }),
      }),
    );

    await expect(apiFetch('/flash-sales')).resolves.toEqual({ id: 'fs-1' });
    expect(fetch).toHaveBeenCalledWith(`${API_URL}/flash-sales`, {
      headers: { 'Content-Type': 'application/json' },
    });
  });

  it('returns undefined for 204 responses', async () => {
    vi.stubEnv('VITE_API_URL', API_URL);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 204,
        json: () => Promise.reject(new Error('No body')),
      }),
    );

    await expect(apiFetch('/resource')).resolves.toBeUndefined();
  });

  it('throws ApiError with message from response body', async () => {
    vi.stubEnv('VITE_API_URL', API_URL);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 409,
        statusText: 'Conflict',
        json: () =>
          Promise.resolve({
            message: 'User already purchased this product in this flash sale',
          }),
      }),
    );

    await expect(apiFetch('/purchase')).rejects.toMatchObject({
      name: 'ApiError',
      status: 409,
      message: 'User already purchased this product in this flash sale',
    });
  });

  it('falls back to statusText when error body has no message', async () => {
    vi.stubEnv('VITE_API_URL', API_URL);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
        json: () => Promise.reject(new Error('Invalid JSON')),
      }),
    );

    try {
      await apiFetch('/flash-sales');
      expect.unreachable('Expected apiFetch to throw');
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({
        status: 500,
        message: 'Internal Server Error',
      });
    }
  });

  it('merges custom headers and request init', async () => {
    vi.stubEnv('VITE_API_URL', API_URL);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve({}),
      }),
    );

    await apiFetch('/flash-sales/fs-1', {
      method: 'PUT',
      body: JSON.stringify({ startsAt: 'a', endsAt: 'b' }),
      headers: { 'X-Custom': 'yes' },
    });

    expect(fetch).toHaveBeenCalledWith(`${API_URL}/flash-sales/fs-1`, {
      method: 'PUT',
      body: JSON.stringify({ startsAt: 'a', endsAt: 'b' }),
      headers: {
        'Content-Type': 'application/json',
        'X-Custom': 'yes',
      },
    });
  });
});
