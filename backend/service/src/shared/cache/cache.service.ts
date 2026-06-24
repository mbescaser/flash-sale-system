import { Inject, Injectable } from '@nestjs/common';
import { createClient, RedisClientType } from 'redis';

import { PersistenceError } from '@/core/errors/persistence.error';

import { CACHE_SERVICE_OPTIONS } from './cache.constants';
import { CacheServiceOptions } from './cache.types';

@Injectable()
export class CacheService {
  private client: RedisClientType;

  private connectPromise?: Promise<unknown>;

  constructor(
    @Inject(CACHE_SERVICE_OPTIONS)
    private options: CacheServiceOptions,
  ) {
    this.client = createClient({ url: this.options.url });
    this.client.on('error', () => {});
  }

  private async ensureConnected() {
    if (this.client.isReady) {
      return;
    }

    if (!this.connectPromise) {
      this.connectPromise = this.client.connect().catch((error) => {
        this.connectPromise = undefined;
        throw new PersistenceError('Cache connection failed', { cause: error });
      });
    }

    await this.connectPromise;
  }

  async get<T>(key: string): Promise<T | null> {
    await this.ensureConnected();

    const value = await this.client.get(key);

    return value ? JSON.parse(value) as T : null;
  }

  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    await this.ensureConnected();

    const serialized = JSON.stringify(value);

    if (ttlSeconds) {
      await this.client.set(key, serialized, { EX: ttlSeconds });
    } else {
      await this.client.set(key, serialized);
    }
  }

  async del(key: string): Promise<void> {
    await this.ensureConnected();

    await this.client.del(key);
  }

  async sAdd(key: string, member: string): Promise<boolean> {
    await this.ensureConnected();

    const added = await this.client.sAdd(key, member);

    return added === 1;
  }

  async sIsMember(key: string, member: string): Promise<boolean> {
    await this.ensureConnected();

    const isMember = await this.client.sIsMember(key, member);

    return isMember === 1;
  }

  async sRem(key: string, member: string): Promise<boolean> {
    await this.ensureConnected();

    const removed = await this.client.sRem(key, member);

    return removed === 1;
  }
}
