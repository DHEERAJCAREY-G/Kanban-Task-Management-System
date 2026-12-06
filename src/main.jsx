import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { io } from 'socket.io-client';
import {
  addWorkspace,
  pushToast,
  remove,
  setActiveWorkspaceId,
  setAuthChecked,
  setInvitations,
  setLoadingTasks,
  setLoadingWorkspaces,
  setTasks,
  setUser,
  setWorkspaceDetail,
  setWorkspaces,
  store,
  upsert,
} from './store';
import { api, APP_BASE, setUnauthorizedHandler, SOCKET_PATH, SOCKET_URL, socketToken } from './api';
import Sidebar from './components/Sidebar';
import ToastContainer from './components/ToastContainer';
import TaskModal from './components/TaskModal';
import { CreateWorkspaceModal, InviteMemberModal } from './components/WorkspaceModals';
import { LogoIcon, MenuIcon } from './components/Icons';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import BoardPage from './pages/BoardPage';
import AnalyticsPage from './pages/AnalyticsPage';
import TeamPage from './pages/TeamPage';
import SettingsPage from './pages/SettingsPage';
import './index.css';

function Shell() {
  const user = useSelector((s) => s.user);
  const authChecked = useSelector((s) => s.authChecked);
  const workspaces = useSelector((s) => s.workspaces);
  const activeWorkspaceId = useSelector((s) => s.activeWorkspaceId);
  const members = useSelector((s) => s.workspaceMembers);
  const invitations = useSelector((s) => s.invitations);
  const dispatch = useDispatch();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [createWsOpen, setCreateWsOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [taskModalState, setTaskModalState] = useState(null);
  const [pageError, setPageError] = useState('');

  const socketRef = useRef(null);
  const activeWorkspaceRef = useRef(activeWorkspaceId);
  activeWorkspaceRef.current = activeWorkspaceId;

  const activeWorkspace = workspaces.find((w) => String(w.id) === String(activeWorkspaceId)) || null;

  const notify = useCallback(
    (message, type = 'info') => {
      dispatch(pushToast({ message, type }));
    },
    [dispatch]
  );

  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      dispatch(pushToast({ type: 'error', message: msg || 'Session expired. Please sign in.' }));
      dispatch(setUser(null));
    });
    return () => setUnauthorizedHandler(null);
  }, [dispatch]);

  const loadWorkspacesAndInvites = useCallback(async () => {
    dispatch(setLoadingWorkspaces(true));
    try {
      const [wsList, invList] = await Promise.all([
        api.workspaces(),
        api.invitations().catch(() => []),
      ]);
      dispatch(setWorkspaces(wsList));
      dispatch(setInvitations(invList));
      setPageError('');
    } catch (err) {
      setPageError(err.message);
    } finally {
      dispatch(setLoadingWorkspaces(false));
    }
  }, [dispatch]);

  const loadWorkspaceData = useCallback(
    async (workspaceId) => {
      if (!workspaceId) return;
      dispatch(setLoadingTasks(true));
      try {
        const [wsDetail, taskList] = await Promise.all([
          api.workspace(workspaceId),
          api.tasks(workspaceId),
        ]);
        dispatch(setWorkspaceDetail(wsDetail));
        dispatch(setTasks(taskList));
        setPageError('');
      } catch (err) {
        setPageError(err.message);
      } finally {
        dispatch(setLoadingTasks(false));
      }
    },
    [dispatch]
  );

  useEffect(() => {
    if (!user) return;
    loadWorkspacesAndInvites();
  }, [user, loadWorkspacesAndInvites]);

  useEffect(() => {
    if (!user || !activeWorkspaceId) return;
    loadWorkspaceData(activeWorkspaceId);
  }, [user, activeWorkspaceId, loadWorkspaceData]);

  useEffect(() => {
    if (!user) return;

    const socket = io(SOCKET_URL, {
      path: SOCKET_PATH,
      withCredentials: true,
      auth: { token: socketToken() },
    });
    socketRef.current = socket;

    const onConnect = () => {
      if (activeWorkspaceRef.current) {
        socket.emit('join_workspace', { workspaceId: activeWorkspaceRef.current });
        loadWorkspaceData(activeWorkspaceRef.current);
      }
    };

    const onCreated = (task) => {
      if (!task?.workspaceId || String(task.workspaceId) === String(activeWorkspaceRef.current)) {
        dispatch(upsert(task));
      }
    };

    const onUpdated = (task) => {
      if (!task?.workspaceId || String(task.workspaceId) === String(activeWorkspaceRef.current)) {
        dispatch(upsert(task));
      }
    };

    const onDeleted = (payload) => {
      const id = payload?.id ?? payload;
      const wsId = payload?.workspaceId;
      if (!wsId || String(wsId) === String(activeWorkspaceRef.current)) {
        dispatch(remove(id));
      }
    };

    const onConnectError = () => {
      notify('Real-time connection unavailable', 'error');
    };

    socket.on('connect', onConnect);
    socket.on('task_created', onCreated);
    socket.on('task_updated', onUpdated);
    socket.on('task_deleted', onDeleted);
    socket.on('connect_error', onConnectError);

    return () => {
      socket.off('connect', onConnect);
      socket.off('task_created', onCreated);
      socket.off('task_updated', onUpdated);
      socket.off('task_deleted', onDeleted);
      socket.off('connect_error', onConnectError);
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user, dispatch, loadWorkspaceData, notify]);

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !socket.connected || !activeWorkspaceId) return;
    socket.emit('join_workspace', { workspaceId: activeWorkspaceId });
    return () => {
      if (socket.connected) {
        socket.emit('leave_workspace', { workspaceId: activeWorkspaceId });
      }
    };
  }, [activeWorkspaceId]);

  if (!authChecked) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#FFF9F0]">
        <div className="flex items-center gap-3 rounded-2xl border border-[#EDE4D6] bg-white px-5 py-3 shadow-sm">
          <span className="inline-flex h-8 w-8 animate-pulse items-center justify-center rounded-xl bg-[#E5DDF8] text-[#3E2F6B]">
            <LogoIcon />
          </span>
          <span className="text-sm font-semibold text-[#29283A]">Restoring workspace…</span>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="flex min-h-dvh bg-[#FFF9F0] text-[#29283A]">
      <Sidebar
        user={user}
        workspaces={workspaces}
        activeWorkspaceId={activeWorkspaceId}
        membersCount={members.length}
        pendingInvitesCount={invitations.length}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectWorkspace={(id) => dispatch(setActiveWorkspaceId(id))}
        onOpenCreateWorkspace={() => setCreateWsOpen(true)}
        onLogout={async () => {
          try {
            await api.logout();
          } finally {
            dispatch(setUser(null));
          }
        }}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-[#EDE4D6] bg-[#FFFDF9]/90 px-4 py-3 backdrop-blur-xs sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              className="rounded-xl border border-[#EDE4D6] bg-white p-2 text-[#29283A] hover:bg-[#FFF3EC] lg:hidden"
            >
              <MenuIcon />
            </button>
            <span className="truncate text-sm font-bold text-[#29283A]">
              {activeWorkspace ? activeWorkspace.name : 'Select or create a workspace'}
            </span>
          </div>
          <div className="truncate text-xs text-[#6B6880]">
            Signed in as <span className="font-bold text-[#29283A]">{user.name || user.email}</span>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          {pageError && (
            <div
              role="alert"
              className="mb-5 rounded-2xl border border-[#F5AFA3] bg-[#FFF0EE] px-4 py-3 text-sm font-medium text-[#8A2B21]"
            >
              {pageError}
            </div>
          )}

          <Routes>
            <Route
              path="dashboard"
              element={
                <DashboardPage
                  onOpenCreateWorkspace={() => setCreateWsOpen(true)}
                  onOpenNewTask={(status = 'Pending') =>
                    setTaskModalState({ title: '', status, priority: 'Medium' })
                  }
                  onEditTask={(t) => setTaskModalState(t)}
                />
              }
            />
            <Route
              path="my-tasks"
              element={
                <BoardPage
                  myTasksOnly
                  onOpenNewTask={(status = 'Pending') =>
                    setTaskModalState({ title: '', status, priority: 'Medium' })
                  }
                  onEditTask={(t) => setTaskModalState(t)}
                  onOpenCreateWorkspace={() => setCreateWsOpen(true)}
                />
              }
            />
            <Route
              path="tasks"
              element={
                <BoardPage
                  onOpenNewTask={(status = 'Pending') =>
                    setTaskModalState({ title: '', status, priority: 'Medium' })
                  }
                  onEditTask={(t) => setTaskModalState(t)}
                  onOpenCreateWorkspace={() => setCreateWsOpen(true)}
                />
              }
            />
            <Route
              path="analytics"
              element={<AnalyticsPage onOpenCreateWorkspace={() => setCreateWsOpen(true)} />}
            />
            <Route
              path="team"
              element={
                <TeamPage
                  onOpenInviteMember={() => setInviteOpen(true)}
                  onOpenCreateWorkspace={() => setCreateWsOpen(true)}
                  onRefreshWorkspace={() => activeWorkspaceId && loadWorkspaceData(activeWorkspaceId)}
                  onRefreshInvitations={loadWorkspacesAndInvites}
                />
              }
            />
            <Route
              path="settings"
              element={<SettingsPage onOpenCreateWorkspace={() => setCreateWsOpen(true)} />}
            />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </main>
      </div>

      <CreateWorkspaceModal
        open={createWsOpen}
        onClose={() => setCreateWsOpen(false)}
        onCreated={(ws) => dispatch(addWorkspace(ws))}
        onNotify={notify}
      />

      <InviteMemberModal
        open={inviteOpen}
        workspace={activeWorkspace}
        onClose={() => setInviteOpen(false)}
        onInvited={() => activeWorkspaceId && loadWorkspaceData(activeWorkspaceId)}
        onNotify={notify}
      />

      <TaskModal
        open={Boolean(taskModalState)}
        task={taskModalState}
        currentUser={user}
        workspace={activeWorkspace}
        members={members}
        onClose={() => setTaskModalState(null)}
        onTaskSaved={(saved) => dispatch(upsert(saved))}
        onNotify={notify}
      />
    </div>
  );
}

function AppBootstrap() {
  const dispatch = useDispatch();

  useEffect(() => {
    let active = true;
    api
      .me()
      .then((user) => {
        if (active) dispatch(setUser(user));
      })
      .catch(() => {
        if (active) dispatch(setAuthChecked(true));
      });
    return () => {
      active = false;
    };
  }, [dispatch]);

  return (
    <BrowserRouter basename={APP_BASE || undefined}>
      <Routes>
        <Route path="/login" element={<AuthPage key="login" />} />
        <Route path="/register" element={<AuthPage key="register" register />} />
        <Route path="/*" element={<Shell />} />
      </Routes>
      <ToastContainer />
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')).render(
  <Provider store={store}>
    <AppBootstrap />
  </Provider>
);
