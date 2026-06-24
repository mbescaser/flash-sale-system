import { ServiceError } from '@/core/errors/service.error';
import { ValidationError } from '@/core/errors/validation.error';
import { Response } from '@/core/helpers/entrypoint/utils/response';
import { SERVICE_ERROR_CODES } from '@/shared/constants';

describe('Response', () => {
  describe('success', () => {
    it('should return success response without data', () => {
      expect(Response.success()).toEqual({
        status: Response.STATUS.SUCCESS,
        data: undefined,
      });
    });

    it('should return success response with data', () => {
      const data = { id: '1', value: 'example' };

      expect(Response.success(data)).toEqual({
        status: Response.STATUS.SUCCESS,
        data,
      });
    });
  });

  describe('error', () => {
    it('should map ValidationError to error response', () => {
      const error = new ValidationError('Validation failed', {
        field: ['Required'],
      });

      expect(Response.error(error)).toEqual({
        status: Response.STATUS.ERROR,
        name: 'ValidationError',
        message: 'Validation failed',
        errors: {
          field: ['Required'],
        },
      });
    });

    it('should map ServiceError to error response', () => {
      const error = new ServiceError('Resource not found', SERVICE_ERROR_CODES.FLASH_SALE_NOT_FOUND);

      expect(Response.error(error)).toEqual({
        status: Response.STATUS.ERROR,
        name: 'ServiceError',
        message: 'Resource not found',
        code: SERVICE_ERROR_CODES.FLASH_SALE_NOT_FOUND,
      });
    });

    it('should map plain Error to error response', () => {
      const error = new Error('Unexpected failure');

      expect(Response.error(error)).toEqual({
        status: Response.STATUS.ERROR,
        message: 'Unexpected failure',
      });
    });

    it('should return fallback error response for non-Error values', () => {
      expect(Response.error(null)).toEqual({
        status: Response.STATUS.ERROR,
        message: 'Something went wrong, failed to interpret error',
      });

      expect(Response.error('unexpected failure')).toEqual({
        status: Response.STATUS.ERROR,
        message: 'Something went wrong, failed to interpret error',
      });
    });
  });

  describe('http', () => {
    it('should return http response with json body and default headers', () => {
      const body = { status: 'success', data: { id: '1' } };

      expect(Response.http(200, body)).toEqual({
        statusCode: 200,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    });

    it('should merge custom headers with defaults', () => {
      expect(Response.http(400, { message: 'Invalid request' }, { 'X-Request-Id': 'abc' })).toEqual({
        statusCode: 400,
        headers: {
          'Content-Type': 'application/json',
          'X-Request-Id': 'abc',
        },
        body: JSON.stringify({ message: 'Invalid request' }),
      });
    });

    it('should return null body when body is omitted or null', () => {
      expect(Response.http(204, null)).toEqual({
        statusCode: 204,
        headers: { 'Content-Type': 'application/json' },
        body: null,
      });

      expect(Response.http(204)).toEqual({
        statusCode: 204,
        headers: { 'Content-Type': 'application/json' },
        body: null,
      });
    });
  });
});
