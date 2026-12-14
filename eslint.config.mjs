import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';

const config = [
  {
    ignores: [
      '**/.next/**',
      '**/out/**',
      '**/dist/**',
      '**/node_modules/**',
      '.yarn/**',
      'packages/database/src/generated/**',
    ],
  },
  ...nextCoreWebVitals.map((entry) => ({
    ...entry,
    files: entry.files || ['apps/web/**/*.{js,jsx,ts,tsx}'],
  })),
  {
    files: ['apps/web/**/*.{js,jsx,ts,tsx}'],
    rules: {
      '@next/next/no-img-element': 'off',
      '@next/next/no-html-link-for-pages': 'off',
      '@next/next/no-page-custom-font': 'off',
      'react-hooks/set-state-in-effect': 'warn',
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/public/**', '../public/**', '../../public/**', '../../../public/**'],
              message: 'Do not import runtime application code from public/. Move shared modules under src/lib/.',
            },
            {
              group: ['@codetoscale/database', '**/packages/database/**'],
              message: 'Frontend must never import server-only database packages directly. Use @codetoscale/contracts and the Fastify API.',
            },
          ],
        },
      ],
    },
  },
];

export default config;
