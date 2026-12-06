import test from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET = 'test-only-secret-for-unit-suite';

const { hashPassword, comparePassword } = await import('../src/utils/password.js');
const { signToken, verifyToken } = await import('../src/utils/jwt.js');
const { computeWorkspaceAnalytics } = await import('../src/utils/analytics.js');

test('bcrypt password hashing and comparison work securely', async () => {
  const hash = await hashPassword('secret123');
  assert.notEqual(hash, 'secret123');
  assert.equal(await comparePassword('secret123', hash), true);
  assert.equal(await comparePassword('wrongpass', hash), false);
});

test('JWT signing and verification preserve user claims', () => {
  const token = signToken({ userId: 'u-1', email: 'dev@example.com' });
  const decoded = verifyToken(token);
  assert.equal(decoded.userId, 'u-1');
  assert.equal(decoded.email, 'dev@example.com');
});

test('computeWorkspaceAnalytics handles empty workspace cleanly', () => {
  const result = computeWorkspaceAnalytics([], new Date('2026-12-06T12:00:00Z'));
  assert.deepEqual(result, {
    totalTasks: 0,
    pendingTasks: 0,
    processingTasks: 0,
    completedTasks: 0,
    completionPercentage: 0,
    overdueTasks: 0,
    overdueTaskItems: [],
    tasksCompletedOverTime: [],
    taskDistributionByAssignee: [],
    priorityDistribution: [
      { name: 'High', count: 0 },
      { name: 'Medium', count: 0 },
      { name: 'Low', count: 0 },
    ],
  });
});

test('computeWorkspaceAnalytics computes counts, overdue UTC, completion %, time series, and assignees', () => {
  const now = new Date('2026-12-06T12:00:00Z');
  const tasks = [
    {
      id: '1',
      title: 'Overdue pending',
      status: 'Pending',
      priority: 'High',
      dueDate: '2026-12-05',
      assigneeId: 'u1',
      assignee: { id: 'u1', name: 'Dheeraj' },
    },
    {
      id: '2',
      title: 'Due today processing',
      status: 'Processing',
      priority: 'Medium',
      dueDate: '2026-12-06',
      assigneeId: 'u2',
      assignee: { id: 'u2', name: 'Yashwanth' },
    },
    {
      id: '3',
      title: 'Done past due (not overdue)',
      status: 'Done',
      priority: 'Low',
      dueDate: '2026-12-01',
      completedAt: '2026-12-04T10:00:00Z',
      assigneeId: 'u1',
      assignee: { id: 'u1', name: 'Dheeraj' },
    },
    {
      id: '4',
      title: 'Done today unassigned',
      status: 'Done',
      priority: 'Medium',
      dueDate: null,
      completedAt: '2026-12-06T09:00:00Z',
      assigneeId: null,
    },
  ];

  const result = computeWorkspaceAnalytics(tasks, now);
  assert.equal(result.totalTasks, 4);
  assert.equal(result.pendingTasks, 1);
  assert.equal(result.processingTasks, 1);
  assert.equal(result.completedTasks, 2);
  assert.equal(result.completionPercentage, 50);
  assert.equal(result.overdueTasks, 1);
  assert.equal(result.overdueTaskItems[0].id, '1');
  assert.deepEqual(result.tasksCompletedOverTime, [
    { date: '2026-12-04', count: 1 },
    { date: '2026-12-06', count: 1 },
  ]);
  assert.deepEqual(result.taskDistributionByAssignee, [
    { assigneeId: 'u1', name: 'Dheeraj', count: 2 },
    { assigneeId: 'u2', name: 'Yashwanth', count: 1 },
    { assigneeId: null, name: 'Unassigned', count: 1 },
  ]);
});
