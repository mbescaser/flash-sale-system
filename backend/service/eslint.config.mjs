import eslint from '@eslint/js';
import stylistic from '@stylistic/eslint-plugin';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import eslintImport from 'eslint-plugin-import';
import checkFile from 'eslint-plugin-check-file';

export default tseslint.config(
  {
    ignores: ['eslint.config.mjs'],
  },
  {
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommendedTypeChecked,
      stylistic.configs.recommended,
    ],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.jest,
      },
      sourceType: 'commonjs',
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      stylistic,
    },
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': ['error', {
        "args": "all",
        "argsIgnorePattern": "^_",
        "varsIgnorePattern": "^_",
        "caughtErrorsIgnorePattern": "^_",
        "ignoreRestSiblings": true,
      }],
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-floating-promises': 'warn',
      '@typescript-eslint/no-unsafe-argument': 'warn',
      'lines-between-class-members': 'off',
      'stylistic/max-len': ['warn',
        {
          code: 100,
          ignoreStrings: true,
          ignoreTemplateLiterals: true,
          ignoreUrls: true,
        },
      ],
      'stylistic/lines-between-class-members': [
        'error',
        'always',
        {
          exceptAfterOverload: true
        }
      ],
      "no-shadow": "off",
      "@typescript-eslint/no-shadow": "error",
    },
  },
  stylistic.configs.customize({
    indent: 2,
    quotes: 'single',
    semi: true,
    arrowParens: true,
    quoteProps: 'as-needed',
    jsx: false,
    braceStyle: '1tbs',
  }),
  {
    files: ['**/*.ts'],
    plugins: {
      'check-file': checkFile,
      import: eslintImport,
    },
    settings: {
      'import/resolver': {
        typescript: {},
      },
    },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../../*'],
              message: 'Usage of relative grandparent and beyond imports is not allowed, use absolute imports instead.',
            },
          ],
        },
      ],
      'import/no-restricted-paths': [
        'error',
        {
          zones: [
            // Core system tests can import utils/test
            {
              target: './src/core',
              from: './src/**/*/utils/test.ts',
              except: ['./src/core/**/test'],
              message: 'Core system tests can import utils/test files.',
            },
            // Block production code from importing test utilities
            {
              target: './src',
              from: './src/**/*/utils/test.ts',
              except: ['./src/core/**/test'],
              message: 'Production code cannot import test utilities. Only core test files can import utils/test.',
            },
          ],
        },
      ],
      'check-file/filename-naming-convention': [
        'error',
        {
          '**/*.ts': 'KEBAB_CASE',
        },
        {
          ignoreMiddleExtensions: true,
        },
      ],
      'import/order': [
        'error',
        {
          groups: [
            'builtin',
            'external',
            'internal',
            ['parent', 'sibling', 'index'],
          ],
          pathGroups: [
            {
              pattern: '@/core/**',
              group: 'internal',
              position: 'before',
            },
            {
              pattern: '@/config/**',
              group: 'internal',
              position: 'after',
            },
            {
              pattern: '@/shared/**',
              group: 'internal',
              position: 'after',
            },
            {
              pattern: '@/features/**',
              group: 'internal',
              position: 'after',
            },
            {
              pattern: '@/**',
              group: 'internal',
              position: 'after',
            },
          ],
          'newlines-between': 'always',
          distinctGroup: false,
        },
      ],
      'padding-line-between-statements': [
        'error',
        {
          blankLine: 'always',
          prev: '*',
          next: 'return'
        },
        {
          blankLine: 'always',
          prev: '*',
          next: 'break'
        },
        {
          blankLine: 'always',
          prev: '*',
          next: 'continue'
        },
        {
          blankLine: 'always',
          prev: [
            'const',
            'let',
            'var'
          ],
          next: '*'
        },
        {
          blankLine: 'any',
          prev: [
            'const',
            'let',
            'var'
          ],
          next: [
            'const',
            'let',
            'var'
          ]
        },
        {
          blankLine: 'always',
          prev: 'expression',
          next: [
            'const',
            'let',
            'var',
            'function',
            'class',
            'if',
            'switch',
            'try',
            'for',
            'while',
            'do',
            'export',
          ],
        },
        {
          blankLine: 'always',
          prev: [
            'if',
            'for',
            'while',
            'do',
            'switch',
            'try',
            'block',
          ],
          next: [
            'const',
            'let',
            'var',
            'function',
            'class',
            'if',
            'switch',
            'try',
            'for',
            'while',
            'do',
            'export',
          ],
        },
      ],
    },
  },
  {
    files: ['**/migrations/*.ts'],
    rules: {
      'check-file/filename-naming-convention': 'off',
    },
  },
  {
    files: ['**/*.test.ts'],
    rules: {
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/unbound-method': 'off',
    },
  },
);
