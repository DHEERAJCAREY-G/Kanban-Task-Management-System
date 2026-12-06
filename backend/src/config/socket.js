import { Server } from 'socket.io';
import { verifyToken } from '../utils/jwt.js';

let ioInstance = null;
let workspaceAuthorizer = null;

function parseCookieToken(cookieHeader = '') {
  const parts = String(cookieHeader).split(';');
  for (const part of parts) {
    const [rawKey, ...rest] = part.trim().split('=');
    if (rawKey === 'token') {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
}

export function extractSocketToken(socket) {
  if (socket.handshake.auth?.token) {
    return socket.handshake.auth.token;
  }
  const authHeader = socket.handshake.headers?.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return parseCookieToken(socket.handshake.headers?.cookie);
}

export function workspaceRoom(workspaceId) {
  return `workspace:${workspaceId}`;
}

export function setSocketWorkspaceAuthorizer(authorizerFn) {
  workspaceAuthorizer = authorizerFn;
}

export function initSocket(httpServer, { corsOrigins }) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin || corsOrigins.includes('*') || corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`CORS origin denied: ${origin}`));
      },
      credentials: true,
    },
  });

  ioInstance.use((socket, next) => {
    const token = extractSocketToken(socket);
    if (!token) {
      return next(new Error('Authentication error: token required'));
    }
    try {
      const decoded = verifyToken(token);
      if (!decoded?.userId) {
        return next(new Error('Authentication error: invalid token'));
      }
      socket.user = {
        id: decoded.userId,
        email: decoded.email,
        name: decoded.name,
      };
      return next();
    } catch {
      return next(new Error('Authentication error: invalid or expired token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    socket.on('join_workspace', async (payload, ack) => {
      const workspaceId = typeof payload === 'object' ? payload?.workspaceId : payload;
      if (!workspaceId) {
        ack?.({ ok: false, message: 'Workspace ID is required' });
        return;
      }

      try {
        if (!workspaceAuthorizer) {
          ack?.({
            ok: false,
            message: 'Workspace authorization is unavailable until database schema is configured',
          });
          return;
        }
        const authorized = await workspaceAuthorizer(workspaceId, socket.user.id);
        if (!authorized) {
          ack?.({ ok: false, message: 'Forbidden: not a member of this workspace' });
          return;
        }
        await socket.join(workspaceRoom(workspaceId));
        ack?.({ ok: true, workspaceId });
      } catch (err) {
        ack?.({ ok: false, message: err.message || 'Failed to join workspace room' });
      }
    });

    socket.on('leave_workspace', async (payload) => {
      const workspaceId = typeof payload === 'object' ? payload?.workspaceId : payload;
      if (workspaceId) {
        await socket.leave(workspaceRoom(workspaceId));
      }
    });
  });

  return ioInstance;
}

export function getIO() {
  return ioInstance;
}

export function emitToWorkspace(workspaceId, event, payload) {
  if (!ioInstance || !workspaceId) return;
  ioInstance.to(workspaceRoom(workspaceId)).emit(event, payload);
}
