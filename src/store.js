import { configureStore, createSlice } from '@reduxjs/toolkit';

function sortTasks(tasks) {
  return [...tasks].sort((a, b) => {
    const orderA =
      typeof a.order === 'number'
        ? a.order
        : typeof a.position === 'number'
          ? a.position
          : Number.MAX_SAFE_INTEGER;
    const orderB =
      typeof b.order === 'number'
        ? b.order
        : typeof b.position === 'number'
          ? b.position
          : Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) return orderA - orderB;
    return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
  });
}

function dedupeTasks(tasks) {
  const map = new Map();
  for (const t of tasks) {
    if (t && t.id !== undefined && t.id !== null) {
      map.set(String(t.id), t);
    }
  }
  return sortTasks(Array.from(map.values()));
}

const slice = createSlice({
  name: 'app',
  initialState: {
    user: null,
    authChecked: false,
    workspaces: [],
    activeWorkspaceId: null,
    workspaceDetail: null,
    workspaceMembers: [],
    invitations: [],
    tasks: [],
    analytics: null,
    loadingWorkspaces: false,
    loadingTasks: false,
    loadingAnalytics: false,
    toasts: [],
  },
  reducers: {
    setUser: (state, action) => {
      state.user = action.payload;
      state.authChecked = true;
      if (!action.payload) {
        state.workspaces = [];
        state.activeWorkspaceId = null;
        state.workspaceDetail = null;
        state.workspaceMembers = [];
        state.invitations = [];
        state.tasks = [];
        state.analytics = null;
      }
    },
    setAuthChecked: (state, action) => {
      state.authChecked = Boolean(action.payload);
    },
    setLoadingWorkspaces: (state, action) => {
      state.loadingWorkspaces = Boolean(action.payload);
    },
    setLoadingTasks: (state, action) => {
      state.loadingTasks = Boolean(action.payload);
    },
    setLoadingAnalytics: (state, action) => {
      state.loadingAnalytics = Boolean(action.payload);
    },
    setWorkspaces: (state, action) => {
      const list = Array.isArray(action.payload) ? action.payload : [];
      state.workspaces = list;
      const stillValid = list.some((w) => String(w.id) === String(state.activeWorkspaceId));
      if (!stillValid) {
        state.activeWorkspaceId = list[0]?.id ?? null;
      }
    },
    addWorkspace: (state, action) => {
      const ws = action.payload;
      if (!ws?.id) return;
      const idx = state.workspaces.findIndex((w) => String(w.id) === String(ws.id));
      if (idx < 0) {
        state.workspaces.push(ws);
      } else {
        state.workspaces[idx] = { ...state.workspaces[idx], ...ws };
      }
      state.activeWorkspaceId = ws.id;
      state.workspaceDetail = ws;
      state.workspaceMembers = ws.members || [];
      state.tasks = [];
      state.analytics = null;
    },
    updateWorkspaceItem: (state, action) => {
      const ws = action.payload;
      if (!ws?.id) return;
      state.workspaces = state.workspaces.map((w) =>
        String(w.id) === String(ws.id) ? { ...w, ...ws } : w
      );
      if (state.workspaceDetail && String(state.workspaceDetail.id) === String(ws.id)) {
        state.workspaceDetail = { ...state.workspaceDetail, ...ws };
      }
    },
    removeWorkspaceItem: (state, action) => {
      const id = action.payload;
      state.workspaces = state.workspaces.filter((w) => String(w.id) !== String(id));
      if (String(state.activeWorkspaceId) === String(id)) {
        state.activeWorkspaceId = state.workspaces[0]?.id ?? null;
        state.workspaceDetail = null;
        state.workspaceMembers = [];
        state.tasks = [];
        state.analytics = null;
      }
    },
    setActiveWorkspaceId: (state, action) => {
      if (String(state.activeWorkspaceId) !== String(action.payload)) {
        state.activeWorkspaceId = action.payload;
        state.workspaceDetail = null;
        state.workspaceMembers = [];
        state.tasks = [];
        state.analytics = null;
      }
    },
    setWorkspaceDetail: (state, action) => {
      state.workspaceDetail = action.payload;
      state.workspaceMembers = action.payload?.members || [];
    },
    setWorkspaceMembers: (state, action) => {
      state.workspaceMembers = Array.isArray(action.payload) ? action.payload : [];
    },
    setInvitations: (state, action) => {
      state.invitations = Array.isArray(action.payload) ? action.payload : [];
    },
    setTasks: (state, action) => {
      state.tasks = dedupeTasks(Array.isArray(action.payload) ? action.payload : []);
    },
    upsert: (state, action) => {
      const incoming = action.payload;
      if (!incoming?.id) return;
      const index = state.tasks.findIndex((t) => String(t.id) === String(incoming.id));
      if (index < 0) {
        state.tasks = sortTasks([...state.tasks, incoming]);
      } else {
        const updated = [...state.tasks];
        updated[index] = { ...updated[index], ...incoming };
        state.tasks = sortTasks(updated);
      }
    },
    remove: (state, action) => {
      const id = action.payload;
      state.tasks = state.tasks.filter((t) => String(t.id) !== String(id));
    },
    setAnalytics: (state, action) => {
      state.analytics = action.payload;
    },
    pushToast: (state, action) => {
      const toast = {
        id: action.payload.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type: action.payload.type || 'info',
        message: action.payload.message,
      };
      state.toasts = [...state.toasts.slice(-3), toast];
    },
    dismissToast: (state, action) => {
      state.toasts = state.toasts.filter((t) => t.id !== action.payload);
    },
  },
});

export const {
  setUser,
  setAuthChecked,
  setLoadingWorkspaces,
  setLoadingTasks,
  setLoadingAnalytics,
  setWorkspaces,
  addWorkspace,
  updateWorkspaceItem,
  removeWorkspaceItem,
  setActiveWorkspaceId,
  setWorkspaceDetail,
  setWorkspaceMembers,
  setInvitations,
  setTasks,
  upsert,
  remove,
  setAnalytics,
  pushToast,
  dismissToast,
} = slice.actions;

export const store = configureStore({ reducer: slice.reducer });
