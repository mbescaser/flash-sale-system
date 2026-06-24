/** @jest-config-loader ts-node */
import { Config } from 'jest';

import JestConfig from './jest.config';

const config: Config = {
  ...JestConfig,
  testPathIgnorePatterns: [
    'src/core',
    'dist',
    '\\.esbuild',
    '\\.gitlab-ci-local',
  ],
};

export default config;
