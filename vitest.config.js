import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'mock-modules',
      enforce: 'pre',
      resolveId(id, importer) {
        if (id === '@tanstack/react-query') {
          return '\0' + id;
        }
        if (id === 'antd') {
          return '\0' + id;
        }
        // Handle react/jsx-runtime imports - check if it's being imported as a file path
        if (id === 'react/jsx-runtime' || id.endsWith('react/jsx-runtime')) {
          const jsPath = resolve('node_modules/react/jsx-runtime.js');
          return jsPath;
        }
        if (id === 'react/jsx-dev-runtime' || id.endsWith('react/jsx-dev-runtime')) {
          const jsPath = resolve('node_modules/react/jsx-dev-runtime.js');
          return jsPath;
        }
        return null;
      },
      load(id) {
        // Also handle loading react/jsx-runtime if it comes through as a file path
        if (
          id === resolve('node_modules/react/jsx-runtime.js') ||
          id.includes('react/jsx-runtime')
        ) {
          return null; // Let vite handle it normally
        }
        if (
          id === resolve('node_modules/react/jsx-dev-runtime.js') ||
          id.includes('react/jsx-dev-runtime')
        ) {
          return null; // Let vite handle it normally
        }
        if (id === '\0@tanstack/react-query') {
          return `
            export const useQuery = () => ({
              data: undefined,
              isLoading: false,
              isError: false,
              error: null,
              refetch: () => Promise.resolve(),
            });
            export const useMutation = () => ({
              mutate: () => {},
              mutateAsync: () => Promise.resolve(),
              isLoading: false,
              isError: false,
              error: null,
            });
            export class QueryClient {
              constructor() {
                this.setQueryData = () => {};
                this.getQueryData = () => {};
                this.invalidateQueries = () => {};
                this.refetchQueries = () => {};
              }
            }
            export const QueryClientProvider = ({ children }) => children;
          `;
        }
        if (id === '\0antd') {
          return `
            import React from 'react';
            export const Select = ({ children, ...props }) => React.createElement('select', props, children);
            export const DatePicker = (props) => React.createElement('input', { type: 'date', ...props });
            export const Spin = ({ children, ...props }) => React.createElement('div', props, children);
          `;
        }
      },
    },
  ],
  resolve: {
    alias: {
      '~': resolve('src/'),
      __tests__: resolve('src/__tests__'),
      'joi-browser': resolve('node_modules/joi'),
      'react/jsx-runtime$': resolve('node_modules/react/jsx-runtime.js'),
      'react/jsx-dev-runtime$': resolve('node_modules/react/jsx-dev-runtime.js'),
    },
  },
  css: {
    modules: {
      classNameStrategy: 'non-scoped',
    },
  },

  optimizeDeps: {
    include: ['react/jsx-runtime', 'react/jsx-dev-runtime'],
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/setupTests.js'],
    testTimeout: 30000, // 30 seconds timeout
    pool: 'threads',
    poolOptions: {
      threads: {
        singleThread: false,
        useAtomics: true,
      },
    },
    maxThreads: 4,
    minThreads: 1,
    // Used by `vitest --coverage` (yarn test:coverage and CI). lcov feeds SonarCloud,
    // json-summary feeds scripts/test-coverage-report.js.
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'lcov', 'json-summary'],
      reportsDirectory: 'coverage',
      // Still write the report when a test fails, so the CI summary shows what happened
      reportOnFailure: true,
      include: ['src/**/*.{js,jsx}'],
      exclude: [
        'src/**/*.{test,spec}.{js,jsx}',
        'src/**/__tests__/**',
        'src/**/__mocks__/**',
        'src/setupTests.js',
      ],
      // Floor set a little below the real numbers (Dec 1, 2026: lines/statements 37%,
      // functions 42%, branches 71.4%) so coverage cannot quietly drop.
      // Raise these as coverage goes up; never lower them to make a PR pass.
      thresholds: {
        lines: 35,
        statements: 35,
        functions: 40,
        branches: 69,
      },
    },
  },
});
