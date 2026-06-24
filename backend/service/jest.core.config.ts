/** @jest-config-loader ts-node */
import { Config } from 'jest';

import JestConfig from './jest.config';

const config: Config = {
  ...JestConfig,
  testRegex: 'src/core/.*\\.test\\.ts$',
};

export default config;
