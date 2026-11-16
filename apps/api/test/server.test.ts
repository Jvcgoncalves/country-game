import { once } from 'node:events';
import { Server } from 'node:http';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('exposes the HTTP listener to Vercel without blocking import or calling upstream services', async () => {
  vi.stubEnv('VERCEL', '1');
  vi.stubEnv('REST_COUNTRIES_API_KEY', 'server-test-key');
  vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://cache.example.com');
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'server-test-token');
  const upstream = vi.fn(() => { throw new Error('Unexpected upstream request.'); });
  vi.stubGlobal('fetch', upstream);

  // Vercel intercepts listen during import and binds the captured server afterward.
  const listener = vi.spyOn(Server.prototype, 'listen').mockImplementationOnce(function (this: Server) {
    return this;
  });
  const app = (await import('../src/server.js')).default;

  try {
    await vi.waitFor(() => expect(listener).toHaveBeenCalledOnce());
    listener.mockRestore();
    const listening = once(app.server, 'listening');
    app.server.listen(0, '127.0.0.1');
    await listening;

    for (const url of ['/', '/api/health']) {
      const response = await app.inject({ method: 'GET', url });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ status: 'ok' });
    }
    expect(upstream).not.toHaveBeenCalled();
  } finally {
    await app.close();
  }
});
