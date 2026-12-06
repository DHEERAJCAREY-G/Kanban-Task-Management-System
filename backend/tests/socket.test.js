import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { io as createClient } from 'socket.io-client';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-secret-for-unit-suite';

const { createApp } = await import('../app.js');
const { initSocket, setSocketWorkspaceAuthorizer, emitToWorkspace } = await import(
  '../src/config/socket.js'
);
const { signToken } = await import('../src/utils/jwt.js');

let server;
let baseUrl;
let ioServer;

test.before(async () => {
  const app = createApp();
  server = http.createServer(app);
  ioServer = initSocket(server, { corsOrigins: ['http://localhost:5173'] });
  setSocketWorkspaceAuthorizer(async (workspaceId, userId) => {
    return workspaceId === 'ws-allowed' && userId === 'user-1';
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

test.after(async () => {
  setSocketWorkspaceAuthorizer(null);
  ioServer.close();
  await new Promise((resolve) => server.close(resolve));
});

test('Socket.io rejects unauthenticated connections', async () => {
  const client = createClient(baseUrl, {
    transports: ['websocket'],
    reconnection: false,
  });

  await new Promise((resolve, reject) => {
    client.on('connect', () => {
      client.disconnect();
      reject(new Error('Expected unauthenticated socket to be rejected'));
    });
    client.on('connect_error', (err) => {
      assert.match(err.message, /Authentication error/i);
      client.disconnect();
      resolve();
    });
  });
});

test('Socket.io enforces workspace membership and isolates broadcasts to authorized rooms', async () => {
  const user1Token = signToken({ userId: 'user-1', email: 'u1@example.com' });
  const user2Token = signToken({ userId: 'user-2', email: 'u2@example.com' });

  const client1 = createClient(baseUrl, {
    transports: ['websocket'],
    auth: { token: user1Token },
    reconnection: false,
  });
  const client2 = createClient(baseUrl, {
    transports: ['websocket'],
    auth: { token: user2Token },
    reconnection: false,
  });

  await Promise.all([
    new Promise((resolve) => client1.on('connect', resolve)),
    new Promise((resolve) => client2.on('connect', resolve)),
  ]);

  try {
    const deniedAck = await new Promise((resolve) => {
      client2.emit('join_workspace', { workspaceId: 'ws-allowed' }, resolve);
    });
    assert.equal(deniedAck.ok, false);
    assert.match(deniedAck.message, /Forbidden/i);

    const allowedAck = await new Promise((resolve) => {
      client1.emit('join_workspace', { workspaceId: 'ws-allowed' }, resolve);
    });
    assert.equal(allowedAck.ok, true);

    let client2Received = false;
    client2.on('task_created', () => {
      client2Received = true;
    });

    const createdPromise = new Promise((resolve) => {
      client1.once('task_created', resolve);
    });
    const updatedPromise = new Promise((resolve) => {
      client1.once('task_updated', resolve);
    });
    const deletedPromise = new Promise((resolve) => {
      client1.once('task_deleted', resolve);
    });

    emitToWorkspace('ws-allowed', 'task_created', { id: 't1', workspaceId: 'ws-allowed' });
    emitToWorkspace('ws-allowed', 'task_updated', {
      id: 't1',
      workspaceId: 'ws-allowed',
      status: 'Done',
    });
    emitToWorkspace('ws-allowed', 'task_deleted', { id: 't1', workspaceId: 'ws-allowed' });

    const [created, updated, deleted] = await Promise.all([
      createdPromise,
      updatedPromise,
      deletedPromise,
    ]);
    assert.equal(created.id, 't1');
    assert.equal(updated.status, 'Done');
    assert.equal(deleted.id, 't1');

    await new Promise((r) => setTimeout(r, 50));
    assert.equal(client2Received, false);
  } finally {
    client1.disconnect();
    client2.disconnect();
  }
});
