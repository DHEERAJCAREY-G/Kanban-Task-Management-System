/**
 * Normalizes a Date or ISO/YYYY-MM-DD string to a YYYY-MM-DD UTC date string.
 */
export function toUtcDateString(value) {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  }
  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

/**
 * Computes workspace analytics metrics from a list of tasks.
 * Overdue strictly compares YYYY-MM-DD against the current UTC date and excludes Done tasks.
 */
export function computeWorkspaceAnalytics(tasks = [], now = new Date()) {
  const todayUtc = now.toISOString().slice(0, 10);
  const totalTasks = tasks.length;

  let pendingTasks = 0;
  let processingTasks = 0;
  let completedTasks = 0;
  const priorityCounts = { High: 0, Medium: 0, Low: 0 };
  const overdueTaskItems = [];
  const completedByDate = new Map();
  const assigneeCounts = new Map();

  for (const task of tasks) {
    if (task.status === 'Pending') pendingTasks += 1;
    else if (task.status === 'Processing') processingTasks += 1;
    else if (task.status === 'Done') completedTasks += 1;

    if (task.priority && Object.hasOwn(priorityCounts, task.priority)) {
      priorityCounts[task.priority] += 1;
    }

    const dueDateStr = toUtcDateString(task.dueDate);
    if (task.status !== 'Done' && dueDateStr && dueDateStr < todayUtc) {
      overdueTaskItems.push({
        id: task.id,
        title: task.title,
        dueDate: dueDateStr,
        status: task.status,
        priority: task.priority,
      });
    }

    if (task.status === 'Done') {
      const completedDate =
        toUtcDateString(task.completedAt) ||
        toUtcDateString(task.updatedAt) ||
        toUtcDateString(task.createdAt);
      if (completedDate) {
        completedByDate.set(completedDate, (completedByDate.get(completedDate) || 0) + 1);
      }
    }

    const assigneeId = task.assignee?.id ?? task.assigneeId ?? null;
    const assigneeName = task.assignee?.name || task.assignee?.email || 'Unassigned';
    const key = assigneeId ? String(assigneeId) : '__unassigned__';
    const current = assigneeCounts.get(key) || {
      assigneeId,
      name: assigneeName,
      count: 0,
    };
    current.count += 1;
    assigneeCounts.set(key, current);
  }

  const completionPercentage =
    totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

  const tasksCompletedOverTime = Array.from(completedByDate.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  const taskDistributionByAssignee = Array.from(assigneeCounts.values()).sort((a, b) => {
    if (a.assigneeId === null && b.assigneeId !== null) return 1;
    if (b.assigneeId === null && a.assigneeId !== null) return -1;
    return b.count - a.count || a.name.localeCompare(b.name);
  });

  const priorityDistribution = [
    { name: 'High', count: priorityCounts.High },
    { name: 'Medium', count: priorityCounts.Medium },
    { name: 'Low', count: priorityCounts.Low },
  ];

  return {
    totalTasks,
    pendingTasks,
    processingTasks,
    completedTasks,
    completionPercentage,
    overdueTasks: overdueTaskItems.length,
    overdueTaskItems,
    tasksCompletedOverTime,
    taskDistributionByAssignee,
    priorityDistribution,
  };
}
