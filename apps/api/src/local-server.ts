import app from './server.js';
import { ServerConfig } from './config/server-config.js';

await app.listen({ host: '0.0.0.0', port: ServerConfig.localPortFromEnvironment() });
