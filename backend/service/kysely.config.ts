import { defineConfig, getKnexTimestampPrefix } from 'kysely-ctl';
import { Pool } from 'pg';

export default defineConfig({
  dialect: 'pg',
  dialectConfig: {
    pool: new Pool({
      connectionString:
        process.env.DATABASE_URL
        ?? 'postgresql://app:app@127.0.0.1:5432/app',
    }),
  },
  migrations: {
    migrationFolder: './src/shared/database/migrations',
    getMigrationPrefix: getKnexTimestampPrefix,
  },
});
