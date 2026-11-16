import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { loadEnv, type UserConfig } from 'vite';

export class WebBuildConfig {
  static redirects(domain: string) {
    const hostname = domain.trim();
    if (!/^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z\d](?:[a-z\d-]*[a-z\d])?$/i.test(hostname)) {
      throw new Error('VERCEL_API_DOMAIN must be an API hostname without scheme or path.');
    }
    return `/api/* https://${hostname}/api/:splat 200\n/* / 302\n`;
  }

  static create(command: string, mode: string): UserConfig {
    const root = fileURLToPath(new URL('../', import.meta.url));
    const environment = loadEnv(mode, root, 'VERCEL_API_DOMAIN');
    const redirects = command === 'build'
      ? WebBuildConfig.redirects(environment.VERCEL_API_DOMAIN ?? '')
      : '';

    return {
      root,
      envDir: root,
      plugins: [react(), tailwindcss(), {
        name: 'netlify-api-proxy',
        generateBundle() {
          this.emitFile({ type: 'asset', fileName: '_redirects', source: redirects });
        },
      }],
      server: {
        port: 5173,
        proxy: {
          '/api': { target: 'http://localhost:3001', changeOrigin: true },
        },
      },
    };
  }
}
