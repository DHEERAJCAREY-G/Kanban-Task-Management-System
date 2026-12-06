import http from 'node:http';
import app from './app.js';
import { getEnv } from './src/config/env.js';
import { initSocket, setSocketWorkspaceAuthorizer } from './src/config/socket.js';
import { disconnectPrisma } from './src/config/prisma.js';
import { checkWorkspaceMembership } from './src/services/workspace.service.js';

const { port, corsOrigins } = getEnv();

const httpServer = http.createServer(app);
initSocket(httpServer, { corsOrigins });
setSocketWorkspaceAuthorizer(checkWorkspaceMembership);

httpServer.listen(port, () => {
  console.log(`Kanban backend listening on http://localhost:${port}`);
});

async function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  httpServer.close(async () => {
    await disconnectPrisma();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
