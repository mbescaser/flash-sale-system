import { ServiceError } from '@/core/errors/service.error';
import { ValidationError } from '@/core/errors/validation.error';

export type SuccessResponse = {
  status: typeof Response.STATUS.SUCCESS;
};

export type SuccessResponseWithData<T = any> = {
  status: typeof Response.STATUS.SUCCESS;
  data: T;
};

export type ErrorResponse = {
  status: typeof Response.STATUS.ERROR;
  message: string;
  name?: string;
  errors?: Record<string, string[]>;
  code?: string;
};

export type HttpResponse<_T = any> = {
  statusCode: number;
  headers?: Record<string, string>;
  body: string | null;
};

export class Response {
  static STATUS = {
    SUCCESS: 'success',
    ERROR: 'error',
  } as const;

  static success(): SuccessResponse;
  static success<T>(data: T): SuccessResponseWithData<T>;
  static success<T>(data?: T) {
    return { status: Response.STATUS.SUCCESS, data };
  }

  static error(error: unknown): ErrorResponse {
    if (error instanceof ValidationError) {
      return {
        status: Response.STATUS.ERROR,
        name: error.name,
        message: error.message,
        errors: error.errors,
      };
    }

    if (error instanceof ServiceError) {
      return {
        status: Response.STATUS.ERROR,
        name: error.name,
        message: error.message,
        code: error.code,
      };
    }

    if (error instanceof Error) {
      return {
        status: Response.STATUS.ERROR,
        message: error.message,
      };
    }

    return {
      status: Response.STATUS.ERROR,
      message: 'Something went wrong, failed to interpret error',
    };
  }

  static http<T = any>(statusCode: number, body?: T | null, headers?: Record<string, string>): HttpResponse<T> {
    const defaultHeaders = { 'Content-Type': 'application/json' };

    return {
      statusCode,
      headers: { ...defaultHeaders, ...headers },
      body: body ? JSON.stringify(body) : null,
    };
  }
}
