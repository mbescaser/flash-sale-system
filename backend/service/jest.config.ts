import { Config } from 'jest';

const config: Config = {
  moduleFileExtensions: [
    'js',
    'json',
    'ts',
  ],
  testRegex: '.*\\.test\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  transformIgnorePatterns: [
    'node_modules/(?!(@middy/|nanoid|p-limit|yocto-queue|kysely))',
  ],
  collectCoverageFrom: [
    '**/*.(t|j)s',
  ],
  coverageDirectory: '<rootDir>/coverage',
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@/features/(.*)$': '<rootDir>/src/features/$1',
    '^@/shared/(.*)$': '<rootDir>/src/shared/$1',
    '^@/core/(.*)$': '<rootDir>/src/core/$1',
    '^@/config/(.*)$': '<rootDir>/src/config/$1',
  },
  setupFilesAfterEnv: [
    '<rootDir>/src/setup-test.ts',
  ],
  testPathIgnorePatterns: [
    '\\.esbuild',
    '\\.gitlab-ci-local',
  ],
};

export default config;
