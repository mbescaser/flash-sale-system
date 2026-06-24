import { Test, TestingModule } from '@nestjs/testing';
import { createClient } from 'redis';

import { CACHE_SERVICE_OPTIONS } from '@/shared/cache/cache.constants';
import { CacheServiceOptions } from '@/shared/cache/cache.types';
import { CacheService } from '@/shared/cache/cache.service';

const mockOn = jest.fn();
const mockConnect = jest.fn();
const mockGet = jest.fn();
const mockSet = jest.fn();
const mockDel = jest.fn();
const mockSAdd = jest.fn();
const mockSIsMember = jest.fn();
const mockSRem = jest.fn();

jest.mock('redis', () => ({
  createClient: jest.fn(),
}));

describe('CacheService', () => {
  const mockCacheOptions: CacheServiceOptions = {
    url: 'redis://localhost:6379',
  };
  const cacheKey = 'entity:1';
  const setKey = 'set:members';
  const member = 'member-1';
  let service: CacheService;

  beforeEach(async () => {
    jest.clearAllMocks();

    mockConnect.mockResolvedValue(undefined);

    (createClient as jest.Mock).mockReturnValue({
      on: mockOn,
      connect: mockConnect,
      get: mockGet,
      set: mockSet,
      del: mockDel,
      sAdd: mockSAdd,
      sIsMember: mockSIsMember,
      sRem: mockSRem,
      isReady: false,
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CacheService,
        {
          provide: CACHE_SERVICE_OPTIONS,
          useValue: mockCacheOptions,
        },
      ],
    }).compile();

    service = module.get(CacheService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    it('should create redis client with correct options', () => {
      expect(createClient).toHaveBeenCalledWith({ url: mockCacheOptions.url });
      expect(mockOn).toHaveBeenCalledWith('error', expect.any(Function));
    });
  });

  describe('get', () => {
    it('should connect and return parsed value when key exists', async () => {
      mockGet.mockResolvedValue(JSON.stringify({ id: '1' }));

      const result = await service.get<{ id: string }>(cacheKey);

      expect(mockConnect).toHaveBeenCalled();
      expect(mockGet).toHaveBeenCalledWith(cacheKey);
      expect(result).toEqual({ id: '1' });
    });

    it('should return null when key does not exist', async () => {
      mockGet.mockResolvedValue(null);

      const result = await service.get(cacheKey);

      expect(result).toBeNull();
    });
  });

  describe('set', () => {
    it('should connect and set value without ttl', async () => {
      await service.set(cacheKey, { id: '1' });

      expect(mockConnect).toHaveBeenCalled();
      expect(mockSet).toHaveBeenCalledWith(cacheKey, JSON.stringify({ id: '1' }));
    });

    it('should set value with ttl', async () => {
      await service.set(cacheKey, { id: '1' }, 60);

      expect(mockSet).toHaveBeenCalledWith(
        cacheKey,
        JSON.stringify({ id: '1' }),
        { EX: 60 },
      );
    });
  });

  describe('del', () => {
    it('should connect and delete key', async () => {
      await service.del(cacheKey);

      expect(mockConnect).toHaveBeenCalled();
      expect(mockDel).toHaveBeenCalledWith(cacheKey);
    });
  });

  describe('sAdd', () => {
    it('should return true when member is newly added', async () => {
      mockSAdd.mockResolvedValue(1);

      const result = await service.sAdd(setKey, member);

      expect(mockConnect).toHaveBeenCalled();
      expect(mockSAdd).toHaveBeenCalledWith(setKey, member);
      expect(result).toBe(true);
    });

    it('should return false when member already exists', async () => {
      mockSAdd.mockResolvedValue(0);

      const result = await service.sAdd(setKey, member);

      expect(result).toBe(false);
    });
  });

  describe('sIsMember', () => {
    it('should return true when member exists in set', async () => {
      mockSIsMember.mockResolvedValue(1);

      const result = await service.sIsMember(setKey, member);

      expect(mockConnect).toHaveBeenCalled();
      expect(mockSIsMember).toHaveBeenCalledWith(setKey, member);
      expect(result).toBe(true);
    });

    it('should return false when member does not exist in set', async () => {
      mockSIsMember.mockResolvedValue(0);

      const result = await service.sIsMember(setKey, member);

      expect(result).toBe(false);
    });
  });

  describe('sRem', () => {
    it('should return true when member is removed', async () => {
      mockSRem.mockResolvedValue(1);

      const result = await service.sRem(setKey, member);

      expect(mockConnect).toHaveBeenCalled();
      expect(mockSRem).toHaveBeenCalledWith(setKey, member);
      expect(result).toBe(true);
    });

    it('should return false when member does not exist in set', async () => {
      mockSRem.mockResolvedValue(0);

      const result = await service.sRem(setKey, member);

      expect(result).toBe(false);
    });
  });
});
