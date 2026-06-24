import { ServiceErrorCode } from '@/shared/constants';

export class ServiceError extends Error {
  constructor(readonly message: string, readonly code: ServiceErrorCode, cause?: unknown) {
    super(message, { cause });
    this.name = 'ServiceError';
  }
}
