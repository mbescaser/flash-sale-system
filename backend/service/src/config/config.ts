export const config = () => ({
  database: {
    host: String(process.env.DATABASE_HOST),
    port: Number(process.env.DATABASE_PORT),
    username: String(process.env.DATABASE_USERNAME),
    password: String(process.env.DATABASE_PASSWORD),
    name: String(process.env.DATABASE_NAME),
  },
  redis: {
    url: String(process.env.REDIS_URL),
  },
  service: {
    name: String(process.env.SERVICE_NAME),
  },
});

export type Config = ReturnType<typeof config>;
