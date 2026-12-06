import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-secret-for-unit-suite';

const { createApp } = await import('../app.js');
const { signToken } = await import('../src/utils/jwt.js');
const { disconnectPrisma } = await import('../src/config/prisma.js');

let server;
let baseUrl;

test.before(async () => {
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}/api`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await disconnectPrisma();
});

test('GET /api/health returns 200 connected (or 503 disconnected when DATABASE_URL is absent)', async () => {
  const res = await fetch(`${baseUrl}/health`);
  const body = await res.json();
  if (process.env.DATABASE_URL) {
    assert.equal(res.status, 200);
    assert.equal(body.status, 'ok');
    assert.equal(body.database, 'connected');
  } else {
    assert.equal(res.status, 503);
    assert.equal(body.status, 'error');
    assert.equal(body.database, 'disconnected');
  }
});

test('POST /api/auth/logout returns 200', async () => {
  const res = await fetch(`${baseUrl}/auth/logout`, { method: 'POST' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.message, 'Logged out successfully');
});

test('POST /api/auth/register validates input before hitting DB', async () => {
  const res = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Yashwanth', email: 'not-an-email', password: '123' }),
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.match(body.message, /email/i);
});

test('Protected endpoints reject missing or invalid JWT with 401', async () => {
  const endpoints = [
    ['GET', '/workspaces'],
    ['POST', '/workspaces'],
    ['GET', '/workspaces/ws-1/members'],
    ['GET', '/workspaces/ws-1/tasks'],
    ['POST', '/tasks'],
    ['GET', '/tasks/task-1'],
    ['PUT', '/tasks/task-1'],
    ['DELETE', '/tasks/task-1'],
    ['GET', '/tasks/task-1/subtasks'],
    ['GET', '/tasks/task-1/comments'],
    ['GET', '/workspaces/ws-1/analytics'],
  ];

  for (const [method, path] of endpoints) {
    const res = await fetch(`${baseUrl}${path}`, { method });
    assert.equal(res.status, 401, `Expected 401 for ${method} ${path}`);
    const body = await res.json();
    assert.ok(body.message);
  }

  const badTokenRes = await fetch(`${baseUrl}/workspaces`, {
    headers: { Authorization: 'Bearer invalid.jwt.token' },
  });
  assert.equal(badTokenRes.status, 401);
});

test('Valid JWT passes auth middleware and Zod validates task payload', async () => {
  const token = signToken({ userId: 'user-1', email: 'yash@example.com', name: 'Yash' });

  const badTaskRes = await fetch(`${baseUrl}/tasks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      workspaceId: 'ws-1',
      title: 'Test task',
      status: 'InvalidStatus',
    }),
  });
  assert.equal(badTaskRes.status, 400);
  const badBody = await badTaskRes.json();
  assert.match(badBody.message, /status/i);

  const validTaskRes = await fetch(`${baseUrl}/tasks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      workspaceId: '00000000-0000-0000-0000-000000000000',
      title: 'Test task',
      status: 'Pending',
      priority: 'High',
      dueDate: '2026-12-20',
    }),
  });
  assert.equal(validTaskRes.status, process.env.DATABASE_URL ? 404 : 503);
  const resBody = await validTaskRes.json();
  assert.ok(resBody.message);
});

test('Unknown API route returns 404 JSON error', async () => {
  const res = await fetch(`${baseUrl}/non-existent-route`);
  assert.equal(res.status, 404);
  const body = await res.json();
  assert.match(body.message, /Route not found/i);
});
