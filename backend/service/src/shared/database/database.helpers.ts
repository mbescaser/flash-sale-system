import {
  Compilable,
  DummyDriver,
  Kysely,
  PostgresAdapter,
  PostgresIntrospector,
  PostgresQueryCompiler,
} from 'kysely';

import { DB } from './database-generated.types';
import { QueryConfig } from './database.types';

export const queryBuilder = new Kysely<DB>({
  dialect: {
    createAdapter: () => new PostgresAdapter(),
    createDriver: () => new DummyDriver(),
    createIntrospector: (db) => new PostgresIntrospector(db),
    createQueryCompiler: () => new PostgresQueryCompiler(),
  },
});

type ToQueryConfig = {
  <Q extends Compilable>(query: Q): QueryConfig;
  <Q extends Compilable>(query: Q, name: string): QueryConfig;
};

export const toQueryConfig: ToQueryConfig = (
  query,
  name?: string,
): QueryConfig => {
  const compiledQuery = query.compile();

  return {
    name,
    text: compiledQuery.sql,
    values: compiledQuery.parameters as QueryConfig['values'],
  };
};
