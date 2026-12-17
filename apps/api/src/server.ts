import type { IncomingMessage, ServerResponse } from 'node:http';
import Fastify, { type FastifyInstance } from 'fastify';
import { GameController } from './controllers/game-controller.js';
import { ServerConfig } from './config/server-config.js';
import {
  MemoryCountryCacheRepository,
  UpstashCountryCacheRepository,
} from './repositories/country-cache-repository.js';
import { CountryCatalogService } from './services/country-catalog-service.js';
import { GameRoundService } from './services/game-round-service.js';
import { RequestRateLimiter } from './services/request-rate-limiter.js';
import { RestCountriesClient } from './services/rest-countries-client.js';

export class ApiServer {
  private static vercelApp: FastifyInstance | undefined;

  static create(requireDurableCache = false) {
    const config = ServerConfig.fromEnvironment(process.env, requireDurableCache);
    const app = Fastify({ logger: true, trustProxy: true });
    const cache = config.cacheUrl
      ? new UpstashCountryCacheRepository(config.cacheUrl, config.cacheToken)
      : new MemoryCountryCacheRepository();
    const countrySource = new RestCountriesClient(config.apiKey);
    const catalog = new CountryCatalogService(countrySource, cache);
    const rounds = new GameRoundService(catalog);
    const rateLimiter = new RequestRateLimiter(cache);

    new GameController(rounds, rateLimiter).register(app);
    return app;
  }

  static async handle(request: IncomingMessage, response: ServerResponse) {
    let app: FastifyInstance;
    try {
      app = ApiServer.vercelApp ??= ApiServer.create(true);
      await app.ready();
    } catch (error) {
      console.error('API startup failed:', error instanceof Error ? error.message : error);
      response.writeHead(503, { 'content-type': 'application/json' });
      response.end(JSON.stringify({ error: 'service_unavailable', message: 'API startup failed.' }));
      return;
    }

    app.server.emit('request', request, response);
  }
}

export default ApiServer.handle;
