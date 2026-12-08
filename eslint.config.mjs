import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Nondestructive backup trees (node_modules rebuild + .next cache moves
    // during v0.67.56 repairs). Without these, `npx eslint .` Babel-parses
    // thousands of vendored files and never finishes - this was the real
    // reason the lint gate had to run soft.
    'node_modules.bak*/**',
    '.next.bak*/**',
  ]),
  {
    // Intentional raw <img> surfaces (v0.67.86): every one of these renders
    // ARBITRARY dynamic image URLs - MLS/IDX listing photos (signed, ephemeral
    // CDN URLs), CMS blog imageUrl, website-builder block content (base64/data
    // URLs), and upload previews (blob:/data: URLs). next/image's optimizer
    // cannot serve any of those categories: blob/data URLs break outright and
    // signed MLS URLs fail the optimizer's fetch+cache round-trip. Raw <img>
    // is the architecturally correct element here. Scope: exactly these files;
    // the rule stays ON everywhere else so new surfaces default to <Image />.
    files: [
      'src/app/\\(websites\\)/\\[domain\\]/blog/\\[slug\\]/page.tsx',
      'src/app/\\(websites\\)/\\[domain\\]/blog/page.tsx',
      'src/app/dashboard/listings/page.tsx',
      'src/components/calculators/InvestmentCalculators.tsx',
      'src/components/dashboard/WebsiteBuilder.tsx',
      'src/components/idx/IDXSearchWidget.tsx',
      'src/components/portal/PortalListings.tsx',
      'src/components/websites/AICreatorTab.tsx',
      'src/components/websites/PhotoGalleryWithIntent.tsx',
      'src/components/websites/SocialAgentTab.tsx',
    ],
    rules: {
      '@next/next/no-img-element': 'off',
    },
  },
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/no-unused-vars": "off",
      "@typescript-eslint/no-unused-expressions": "off",
      "react-hooks/purity": "off",
      "react-hooks/set-state-in-effect": "off"
    }
  },
  {
    // Node maintenance/deploy scripts are CommonJS by design (run directly
    // with `node scripts/...`, no bundler/ESM loader). require() is correct
    // there; the TS rule targets typed source, not ops scripts.
    files: ['scripts/**/*.js', 'deploy/**/*.js', '**/*.cjs'],
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  // Submodule working trees (incl. their .next build output) lint in their
  // own repos; the root config must not crawl them.
  globalIgnores(['apps/**']),
]);

export default eslintConfig;
