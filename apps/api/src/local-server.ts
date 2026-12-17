import { ServerConfig } from './config/server-config.js';
import { ApiServer } from './server.js';

const app = ApiServer.create();
await app.listen({ host: '0.0.0.0', port: ServerConfig.localPortFromEnvironment() });
