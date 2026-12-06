import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-secret-for-unit-suite';

const { createApp } = await import('../app.js');
const { setPrismaClientForTest } = await import('../src/config/prisma.js');
const { initSocket, setSocketWorkspaceAuthorizer } = await import('../src/config/socket.js');
const { checkWorkspaceMembership } = await import('../src/services/workspace.service.js');

function createInMemoryPrismaDouble() {
  const users = [];
  const workspaces = [];
  const members = [];
  const invitations = [];
  const tasks = [];
  const subtasks = [];
  const comments = [];
  const activities = [];

  const selectFields = (obj, select) => {
    if (!obj || !select) return obj ? { ...obj } : null;
    const out = {};
    for (const [k, v] of Object.entries(select)) {
      if (v) out[k] = obj[k];
    }
    return out;
  };

  const hydrateTask = (t) => {
    const assignee = users.find((u) => u.id === t.assigneeId);
    const createdBy = users.find((u) => u.id === t.createdById);
    return {
      ...t,
      assignee: assignee ? { id: assignee.id, name: assignee.name, email: assignee.email } : null,
      createdBy: createdBy ? { id: createdBy.id, name: createdBy.name, email: createdBy.email } : null,
      subtasks: subtasks.filter((s) => s.taskId === t.id).sort((a, b) => a.position - b.position),
      comments: comments
        .filter((c) => c.taskId === t.id)
        .map((c) => {
          const user = users.find((u) => u.id === c.userId);
          return {
            ...c,
            user: user ? { id: user.id, name: user.name, email: user.email } : null,
          };
        }),
      activities: activities
        .filter((a) => a.taskId === t.id)
        .map((a) => {
          const user = users.find((u) => u.id === a.userId);
          return {
            ...a,
            user: user ? { id: user.id, name: user.name, email: user.email } : null,
          };
        }),
    };
  };

  const db = {
    $transaction: async (fn) => fn(db),
    user: {
      findUnique: async ({ where, select }) => {
        const u = users.find((x) => (where.id ? x.id === where.id : x.email === where.email)) || null;
        return select ? selectFields(u, select) : u;
      },
      create: async ({ data, select }) => {
        const u = { id: crypto.randomUUID(), createdAt: new Date(), updatedAt: new Date(), ...data };
        users.push(u);
        return select ? selectFields(u, select) : u;
      },
    },
    workspace: {
      findUnique: async ({ where, include, select }) => {
        const ws = workspaces.find((w) => w.id === where.id) || null;
        if (!ws) return null;
        if (select) return selectFields(ws, select);
        const result = { ...ws };
        if (include?.members) {
          result.members = members
            .filter((m) => m.workspaceId === ws.id)
            .map((m) => ({
              ...m,
              user: selectFields(users.find((u) => u.id === m.userId), { id: true, name: true, email: true }),
            }));
        }
        if (include?.invitations) {
          result.invitations = invitations.filter((i) => i.workspaceId === ws.id && i.status === 'Pending');
        }
        if (include?.activities) {
          result.activities = activities.filter((a) => a.workspaceId === ws.id).slice(-15);
        }
        return result;
      },
      create: async ({ data }) => {
        const ws = {
          id: crypto.randomUUID(),
          name: data.name,
          description: data.description || '',
          ownerId: data.ownerId,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        workspaces.push(ws);
        if (data.members?.create) {
          const m = {
            id: crypto.randomUUID(),
            workspaceId: ws.id,
            userId: data.members.create.userId,
            role: data.members.create.role,
            joinedAt: new Date(),
          };
          members.push(m);
        }
        return {
          ...ws,
          members: members
            .filter((m) => m.workspaceId === ws.id)
            .map((m) => ({
              ...m,
              user: selectFields(users.find((u) => u.id === m.userId), { id: true, name: true, email: true }),
            })),
        };
      },
      update: async ({ where, data }) => {
        const ws = workspaces.find((w) => w.id === where.id);
        Object.assign(ws, data, { updatedAt: new Date() });
        return ws;
      },
      delete: async ({ where }) => {
        const idx = workspaces.findIndex((w) => w.id === where.id);
        if (idx >= 0) workspaces.splice(idx, 1);
      },
    },
    workspaceMember: {
      findUnique: async ({ where, include }) => {
        const key = where.workspaceId_userId;
        const m =
          members.find((x) => x.workspaceId === key.workspaceId && x.userId === key.userId) || null;
        if (!m) return null;
        if (include?.user) {
          return {
            ...m,
            user: selectFields(users.find((u) => u.id === m.userId), include.user.select),
          };
        }
        return m;
      },
      findMany: async ({ where, include }) => {
        const list = members.filter((m) =>
          where.userId ? m.userId === where.userId : m.workspaceId === where.workspaceId
        );
        return list.map((m) => ({
          ...m,
          ...(include?.workspace
            ? {
                workspace: {
                  ...workspaces.find((w) => w.id === m.workspaceId),
                  _count: {
                    members: members.filter((x) => x.workspaceId === m.workspaceId).length,
                    tasks: tasks.filter((x) => x.workspaceId === m.workspaceId).length,
                  },
                },
              }
            : {}),
          ...(include?.user
            ? { user: selectFields(users.find((u) => u.id === m.userId), include.user.select) }
            : {}),
        }));
      },
      create: async ({ data, include }) => {
        const m = { id: crypto.randomUUID(), joinedAt: new Date(), ...data };
        members.push(m);
        if (include?.user) {
          return {
            ...m,
            user: selectFields(users.find((u) => u.id === m.userId), include.user.select),
          };
        }
        return m;
      },
      update: async ({ where, data, include }) => {
        const m = members.find((x) => x.id === where.id);
        Object.assign(m, data);
        if (include?.user) {
          return {
            ...m,
            user: selectFields(users.find((u) => u.id === m.userId), include.user.select),
          };
        }
        return m;
      },
      count: async ({ where }) =>
        members.filter((m) => m.workspaceId === where.workspaceId && (!where.role || m.role === where.role)).length,
      delete: async ({ where }) => {
        const idx = members.findIndex((m) => m.id === where.id);
        if (idx >= 0) members.splice(idx, 1);
      },
    },
    invitation: {
      findFirst: async ({ where }) => {
        if (where.OR) {
          const vals = where.OR.map((o) => o.token || o.id);
          return invitations.find((i) => vals.includes(i.token) || vals.includes(i.id)) || null;
        }
        return (
          invitations.find(
            (i) => i.workspaceId === where.workspaceId && i.email === where.email && i.status === where.status
          ) || null
        );
      },
      findMany: async ({ where }) =>
        invitations
          .filter((i) => i.email === where.email && i.status === where.status)
          .map((i) => ({
            ...i,
            workspace: workspaces.find((w) => w.id === i.workspaceId),
            invitedBy: selectFields(users.find((u) => u.id === i.invitedById), { id: true, name: true, email: true }),
          })),
      create: async ({ data }) => {
        const inv = {
          id: crypto.randomUUID(),
          token: crypto.randomUUID(),
          status: 'Pending',
          createdAt: new Date(),
          ...data,
        };
        invitations.push(inv);
        return { ...inv, workspace: workspaces.find((w) => w.id === inv.workspaceId) };
      },
      update: async ({ where, data }) => {
        const inv = invitations.find((i) => i.id === where.id);
        Object.assign(inv, data);
        return inv;
      },
      updateMany: async ({ where, data }) => {
        for (const i of invitations) {
          if (i.workspaceId === where.workspaceId && i.email === where.email && i.status === where.status) {
            Object.assign(i, data);
          }
        }
      },
    },
    task: {
      findUnique: async ({ where }) => {
        const t = tasks.find((x) => x.id === where.id);
        return t ? hydrateTask(t) : null;
      },
      findMany: async ({ where }) =>
        tasks
          .filter((t) => {
            if (where.workspaceId && t.workspaceId !== where.workspaceId) return false;
            if (where.status && t.status !== where.status) return false;
            if (where.id?.not && t.id === where.id.not) return false;
            return true;
          })
          .sort((a, b) => a.position - b.position)
          .map(hydrateTask),
      create: async ({ data }) => {
        const t = { id: crypto.randomUUID(), createdAt: new Date(), updatedAt: new Date(), ...data };
        tasks.push(t);
        return hydrateTask(t);
      },
      update: async ({ where, data }) => {
        const t = tasks.find((x) => x.id === where.id);
        Object.assign(t, data, { updatedAt: new Date() });
        return hydrateTask(t);
      },
      delete: async ({ where }) => {
        const idx = tasks.findIndex((x) => x.id === where.id);
        if (idx >= 0) tasks.splice(idx, 1);
      },
    },
    subtask: {
      count: async ({ where }) => subtasks.filter((s) => s.taskId === where.taskId).length,
      findFirst: async ({ where }) =>
        subtasks.find((s) => s.id === where.id && s.taskId === where.taskId) || null,
      create: async ({ data }) => {
        const s = { id: crypto.randomUUID(), createdAt: new Date(), updatedAt: new Date(), ...data };
        subtasks.push(s);
        return s;
      },
      update: async ({ where, data }) => {
        const s = subtasks.find((x) => x.id === where.id);
        Object.assign(s, data, { updatedAt: new Date() });
        return s;
      },
      delete: async ({ where }) => {
        const idx = subtasks.findIndex((s) => s.id === where.id);
        if (idx >= 0) subtasks.splice(idx, 1);
      },
    },
    comment: {
      findFirst: async ({ where }) =>
        comments.find((c) => c.id === where.id && c.taskId === where.taskId) || null,
      create: async ({ data }) => {
        const c = { id: crypto.randomUUID(), createdAt: new Date(), updatedAt: new Date(), ...data };
        comments.push(c);
        const user = users.find((u) => u.id === c.userId);
        return { ...c, user: user ? { id: user.id, name: user.name, email: user.email } : null };
      },
      update: async ({ where, data }) => {
        const c = comments.find((x) => x.id === where.id);
        Object.assign(c, data, { updatedAt: new Date() });
        const user = users.find((u) => u.id === c.userId);
        return { ...c, user: user ? { id: user.id, name: user.name, email: user.email } : null };
      },
      delete: async ({ where }) => {
        const idx = comments.findIndex((c) => c.id === where.id);
        if (idx >= 0) comments.splice(idx, 1);
      },
    },
    activity: {
      create: async ({ data }) => {
        const a = { id: crypto.randomUUID(), createdAt: new Date(), ...data };
        activities.push(a);
        return a;
      },
    },
  };
  return db;
}

let server;
let baseUrl;
let ioServer;

test.before(async () => {
  setPrismaClientForTest(createInMemoryPrismaDouble());
  const app = createApp();
  server = http.createServer(app);
  ioServer = initSocket(server, { corsOrigins: ['http://localhost:5173'] });
  setSocketWorkspaceAuthorizer(checkWorkspaceMembership);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;
});

test.after(async () => {
  setPrismaClientForTest(null);
  setSocketWorkspaceAuthorizer(null);
  ioServer.close();
  await new Promise((resolve) => server.close(resolve));
});

test('End-to-end API flow: auth, workspaces, RBAC, task CRUD, reordering, subtasks, comments, analytics', async () => {
  const regAdmin = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Yashwanth', email: 'yash@team.dev', password: 'password123' }),
  });
  assert.equal(regAdmin.status, 201);
  const adminAuth = await regAdmin.json();
  assert.ok(adminAuth.token);
  assert.equal(adminAuth.user.passwordHash, undefined);

  const dupReg = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Dup', email: 'yash@team.dev', password: 'password123' }),
  });
  assert.equal(dupReg.status, 409);

  const regMember = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Dheeraj', email: 'dheeraj@team.dev', password: 'password123' }),
  });
  assert.equal(regMember.status, 201);
  const memberAuth = await regMember.json();

  const meRes = await fetch(`${baseUrl}/auth/me`, {
    headers: { Authorization: `Bearer ${adminAuth.token}` },
  });
  assert.equal(meRes.status, 200);

  const wsRes = await fetch(`${baseUrl}/workspaces`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminAuth.token}`,
    },
    body: JSON.stringify({ name: 'Hackathon Core' }),
  });
  assert.equal(wsRes.status, 201);
  const workspace = await wsRes.json();

  const nonMemberTasks = await fetch(`${baseUrl}/workspaces/${workspace.id}/tasks`, {
    headers: { Authorization: `Bearer ${memberAuth.token}` },
  });
  assert.equal(nonMemberTasks.status, 403);

  const inviteRes = await fetch(`${baseUrl}/workspaces/${workspace.id}/members`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminAuth.token}`,
    },
    body: JSON.stringify({ email: 'dheeraj@team.dev', role: 'Member' }),
  });
  assert.equal(inviteRes.status, 201);

  const memberAttemptInvite = await fetch(`${baseUrl}/workspaces/${workspace.id}/members`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${memberAuth.token}`,
    },
    body: JSON.stringify({ email: 'someone@team.dev', role: 'Member' }),
  });
  assert.equal(memberAttemptInvite.status, 403);

  const t1Res = await fetch(`${baseUrl}/tasks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminAuth.token}`,
    },
    body: JSON.stringify({
      workspaceId: workspace.id,
      title: 'Design pastel board',
      status: 'Pending',
      priority: 'High',
      dueDate: '2026-12-01',
      assigneeId: memberAuth.user.id,
    }),
  });
  assert.equal(t1Res.status, 201);
  const t1 = await t1Res.json();

  const t2Res = await fetch(`${baseUrl}/tasks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminAuth.token}`,
    },
    body: JSON.stringify({
      workspaceId: workspace.id,
      title: 'Wire Socket.io rooms',
      status: 'Processing',
      priority: 'Medium',
      assigneeId: adminAuth.user.id,
    }),
  });
  assert.equal(t2Res.status, 201);
  const t2 = await t2Res.json();

  const subRes = await fetch(`${baseUrl}/tasks/${t1.id}/subtasks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${memberAuth.token}`,
    },
    body: JSON.stringify({ title: 'Add peach column palette' }),
  });
  assert.equal(subRes.status, 201);
  const subBody = await subRes.json();

  const toggleRes = await fetch(`${baseUrl}/tasks/${t1.id}/subtasks/${subBody.subtask.id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${memberAuth.token}`,
    },
    body: JSON.stringify({ done: true }),
  });
  assert.equal(toggleRes.status, 200);

  const commentRes = await fetch(`${baseUrl}/tasks/${t1.id}/comments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${memberAuth.token}`,
    },
    body: JSON.stringify({ text: 'Looks crisp!' }),
  });
  assert.equal(commentRes.status, 201);

  const moveRes = await fetch(`${baseUrl}/tasks/${t2.id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminAuth.token}`,
    },
    body: JSON.stringify({ status: 'Done', order: 0 }),
  });
  assert.equal(moveRes.status, 200);
  const moved = await moveRes.json();
  assert.equal(moved.status, 'Done');
  assert.ok(moved.completedAt);

  const analyticsRes = await fetch(`${baseUrl}/workspaces/${workspace.id}/analytics`, {
    headers: { Authorization: `Bearer ${memberAuth.token}` },
  });
  assert.equal(analyticsRes.status, 200);
  const analytics = await analyticsRes.json();
  assert.equal(analytics.totalTasks, 2);
  assert.equal(analytics.pendingTasks, 1);
  assert.equal(analytics.completedTasks, 1);
  assert.equal(analytics.completionPercentage, 50);
  assert.equal(analytics.overdueTasks, 1);
  assert.equal(analytics.taskDistributionByAssignee.length, 2);
  assert.equal(analytics.priorityDistribution.length, 3);
});
