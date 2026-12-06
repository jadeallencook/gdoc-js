import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettier from 'eslint-config-prettier/flat';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Fedbook's setup minus the Next.js rules (this package has no React):
// recommended JS and TypeScript rules, and Prettier owns formatting.
const eslintConfig = defineConfig([
    js.configs.recommended,
    ...tseslint.configs.recommended,
    {
        rules: {
            // A leading underscore marks a parameter kept for its type or position.
            '@typescript-eslint/no-unused-vars': [
                'error',
                { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
            ],
        },
    },
    {
        // Build scripts run in Node.
        files: ['scripts/**', '*.config.*'],
        languageOptions: { globals: globals.node },
    },
    // Turns off ESLint rules that conflict with Prettier; Prettier owns formatting.
    prettier,
    globalIgnores(['dist/**', 'coverage/**']),
]);

export default eslintConfig;
