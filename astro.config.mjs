// @ts-check
import { defineConfig, envField } from 'astro/config';
import { loadEnv } from 'vite';
import vue from '@astrojs/vue';
import tailwindcss from '@tailwindcss/vite';
import node from '@astrojs/node';
import clerk from '@clerk/astro';
import { esUY } from '@clerk/localizations/es-UY';
import { AUTH_CONFIG } from './src/config/domain/auth.config.ts';
import { HTTP_CONFIG } from './src/config/domain/http.config.ts';
import { SITE } from './src/config/ui/site.config.ts';

// Only PUBLIC_* reaches the config: loading every key would pull server secrets
// (CLERK_SECRET_KEY) into the build process without need.
const { PUBLIC_SITE_URL } = loadEnv(
  process.env.NODE_ENV ?? 'development',
  process.cwd(),
  'PUBLIC_'
);
const siteUrl = PUBLIC_SITE_URL || SITE.url;

export default defineConfig({
  site: siteUrl,
  integrations: [
    vue(),
    clerk({
      // es-UY matches the site's voseo voice; Clerk has no es-419 bundle.
      localization: esUY,
      signInUrl: AUTH_CONFIG.routes.signIn,
      signUpUrl: AUTH_CONFIG.routes.signUp,
      signInFallbackRedirectUrl: AUTH_CONFIG.fallbackRedirect,
      signUpFallbackRedirectUrl: AUTH_CONFIG.fallbackRedirect,
      afterSignOutUrl: AUTH_CONFIG.afterSignOut,
    }),
  ],
  output: 'server',
  i18n: {
    defaultLocale: SITE.locale,
    locales: [SITE.locale],
    routing: { prefixDefaultLocale: false },
  },
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  env: {
    schema: {
      PUBLIC_API_BASE_URL: envField.string({
        context: 'client',
        access: 'public',
        default: HTTP_CONFIG.defaultBaseUrl,
      }),
      PUBLIC_API_TIMEOUT_MS: envField.number({
        context: 'client',
        access: 'public',
        default: HTTP_CONFIG.defaultTimeoutMs,
      }),
      PUBLIC_CATALOG_SOURCE: envField.enum({
        context: 'client',
        access: 'public',
        values: [HTTP_CONFIG.catalogSource.fixture, HTTP_CONFIG.catalogSource.api],
        default: HTTP_CONFIG.catalogSource.fixture,
      }),
      // Empty/absent turns the chat island off: the site works without Centrifugo.
      PUBLIC_CENTRIFUGO_URL: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
      }),
      // Server-only. Signs connection JWTs; must match Centrifugo's hmac key.
      CENTRIFUGO_TOKEN_SECRET: envField.string({
        context: 'server',
        access: 'secret',
        optional: true,
      }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
  },
  adapter: node({ mode: 'standalone' }),
  server: { host: true, port: 4321 },
  devToolbar: { enabled: true },
});
