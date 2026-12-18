import {defineConfig, globalIgnores} from 'eslint/config';
import js from '@eslint/js';
import globals from 'globals';

export default defineConfig(
    globalIgnores([
        'dist.js'
    ]),

    {
        files: ['**/*.{js,mjs}'],
        extends: [js.configs.recommended],
        rules: {
            'no-unused-vars': ['error', {
                args: 'none',
                caughtErrors: 'none',
                varsIgnorePattern: '^_',
                ignoreRestSiblings: true
            }]
        }
    },

    {
        files: ['*.js', 'test/**'],
        languageOptions: {
            sourceType: 'commonjs',
            globals: globals.node
        }
    },
    {
        files: ['**/*.mjs'],
        languageOptions: {
            sourceType: 'module',
            globals: globals.nodeBuiltin
        }
    },

    {
        files: ['src/**/*.js'],
        languageOptions: {
            sourceType: 'commonjs',
            globals: globals.browser
        }
    }
);
