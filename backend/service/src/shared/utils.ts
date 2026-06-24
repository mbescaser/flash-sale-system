import { camelCase, isPlainObject, snakeCase } from 'lodash';
import type { CamelCasedPropertiesDeep, Primitive, SnakeCasedPropertiesDeep } from 'type-fest';

export function toCamelCasePropertiesDeep<T extends Record<PropertyKey, any>>(
  object: T,
): CamelCasedPropertiesDeep<T>;
export function toCamelCasePropertiesDeep<T extends any[]>(
  object: T,
): CamelCasedPropertiesDeep<T>;
export function toCamelCasePropertiesDeep<T extends Primitive>(object: T): T;
export function toCamelCasePropertiesDeep<
  T extends Record<PropertyKey, any> | any[] | Primitive,
>(object: T): CamelCasedPropertiesDeep<T> | T {
  if (Array.isArray(object)) {
    return object.map(toCamelCasePropertiesDeep) as CamelCasedPropertiesDeep<T>;
  }

  if (!!object && isPlainObject(object)) {
    return Object.fromEntries(
      Object.entries(object).map(([key, value]) => {
        return [camelCase(key), toCamelCasePropertiesDeep(value)];
      }),
    ) as CamelCasedPropertiesDeep<T>;
  }

  return object;
}

export function toSnakeCasePropertiesDeep<T extends Record<PropertyKey, any>>(
  object: T,
): SnakeCasedPropertiesDeep<T>;
export function toSnakeCasePropertiesDeep<T extends any[]>(
  object: T,
): SnakeCasedPropertiesDeep<T>;
export function toSnakeCasePropertiesDeep<T extends Primitive>(object: T): T;
export function toSnakeCasePropertiesDeep<
  T extends Record<PropertyKey, any> | any[] | Primitive,
>(object: T): SnakeCasedPropertiesDeep<T> | T {
  if (Array.isArray(object)) {
    return object.map(toSnakeCasePropertiesDeep) as SnakeCasedPropertiesDeep<T>;
  }

  if (!!object && isPlainObject(object)) {
    return Object.fromEntries(
      Object.entries(object).map(([key, value]) => {
        return [snakeCase(key), toSnakeCasePropertiesDeep(value)];
      }),
    ) as SnakeCasedPropertiesDeep<T>;
  }

  return object;
}
