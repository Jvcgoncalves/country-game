import { once } from 'node:events';
import { createServer } from 'node:http';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.resetModules();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it.each([
  { apiKey: 'server-test-key', status: 200, body: { status: 'ok' } },
  { apiKey: '', status: 503, body: { error: 'service_unavailable', message: 'API startup failed.' } },
])('serves Vercel health routes with HTTP $status without upstream requests', async ({ apiKey, status, body }) => {
  const httpRequest = globalThis.fetch;
  vi.stubEnv('PORT', 'unused-by-vercel');
  vi.stubEnv('REST_COUNTRIES_API_KEY', apiKey);
  vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://cache.example.com');
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'server-test-token');
  const upstream = vi.fn(() => { throw new Error('Unexpected upstream request.'); });
  vi.stubGlobal('fetch', upstream);
  const startupLog = vi.spyOn(console, 'error').mockImplementation(() => {});

  const { default: handler } = await import('../src/server.js');
  const server = createServer(handler);

  try {
    const listening = once(server, 'listening');
    server.listen(0, '127.0.0.1');
    await listening;
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Expected the API to listen on a TCP port.');
    }

    for (const url of ['/', '/api/health']) {
      const response = await httpRequest(`http://127.0.0.1:${address.port}${url}`, {
        signal: AbortSignal.timeout(2000),
      });
      expect(response.status).toBe(status);
      expect(await response.json()).toEqual(body);
    }
    expect(upstream).not.toHaveBeenCalled();
    if (!apiKey) {
      expect(startupLog).toHaveBeenCalledWith(
        'API startup failed:',
        'REST_COUNTRIES_API_KEY must be set on the API server.',
      );
    }
  } finally {
    const closed = once(server, 'close');
    server.close();
    await closed;
  }
});
