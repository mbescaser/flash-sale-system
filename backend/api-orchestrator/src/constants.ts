export const SERVICE_FUNCTION_NAME = process.env.SERVICE_FUNCTION_NAME ?? 'service';

export const RESPONSE_STATUS = {
  SUCCESS: 'success',
  ERROR: 'error',
} as const;

export const SERVICE_ERROR_NAMES = {
  VALIDATION_ERROR: 'ValidationError',
  SERVICE_ERROR: 'ServiceError',
} as const;

export type ServiceErrorName = typeof SERVICE_ERROR_NAMES[keyof typeof SERVICE_ERROR_NAMES];

export const SERVICE_ERROR_CODES = {
  PRODUCT_NOT_FOUND: 'PRODUCT_NOT_FOUND',
  FLASH_SALE_NOT_FOUND: 'FLASH_SALE_NOT_FOUND',
  PRODUCT_NOT_IN_FLASH_SALE: 'PRODUCT_NOT_IN_FLASH_SALE',
  FLASH_SALE_UPCOMING: 'FLASH_SALE_UPCOMING',
  FLASH_SALE_ENDED: 'FLASH_SALE_ENDED',
  USER_ALREADY_PURCHASED: 'USER_ALREADY_PURCHASED',
  PRODUCT_OUT_OF_STOCK: 'PRODUCT_OUT_OF_STOCK',
} as const;

export type ServiceErrorCode = typeof SERVICE_ERROR_CODES[keyof typeof SERVICE_ERROR_CODES];

export const API_BASE = `/${process.env.API_PATH ?? 'api'}`;
