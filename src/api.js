import axios from 'axios';

function detectAppBase() {
  const base = import.meta.env.BASE_URL || '/';
  if (base && base !== '/' && base !== './') {
    return base.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined') {
    const match = window.location.pathname.match(/^(.*?\/(?:abs)?proxy\/\d+)(?:\/|$)/);
    if (match) {
      return match[1];
    }
  }
  return '';
}

export const APP_BASE = detectAppBase();
export const API_URL = import.meta.env.VITE_API_URL || `${APP_BASE}/api`;
export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL ||
  (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:8080');
export const SOCKET_PATH = import.meta.env.VITE_SOCKET_PATH || `${APP_BASE}/socket.io`;

const http = axios.create({
  baseURL: API_URL,
  withCredentials: true,
});

let token = null;
let onUnauthorized = null;

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

export const socketToken = () => token;

http.interceptors.request.use((config) => {
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

http.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const message = error.response?.data?.message || error.message || 'Request failed';
    const isAuthProbe =
      error.config?.url?.includes('/auth/login') || error.config?.url?.includes('/auth/me');
    if (status === 401 && onUnauthorized && !isAuthProbe) {
      token = null;
      onUnauthorized(message);
    }
    const normalized = new Error(message);
    normalized.status = status;
    normalized.response = error.response;
    return Promise.reject(normalized);
  }
);

export const api = {
  async me() {
    const res = (await http.get('/auth/me')).data;
    return res.user;
  },

  async login(data) {
    const res = (await http.post('/auth/login', data)).data;
    token = res.token || null;
    return res.user;
  },

  async register(data) {
    const res = (await http.post('/auth/register', data)).data;
    if (res.token) token = res.token;
    return res;
  },

  async logout() {
    try {
      await http.post('/auth/logout');
    } finally {
      token = null;
    }
  },

  async workspaces() {
    const res = (await http.get('/workspaces')).data;
    return Array.isArray(res) ? res : res.workspaces || [];
  },

  async createWorkspace(data) {
    const res = (await http.post('/workspaces', data)).data;
    return res.workspace || res;
  },

  async workspace(id) {
    const res = (await http.get(`/workspaces/${id}`)).data;
    return res.workspace || res;
  },

  async updateWorkspace(id, data) {
    const res = (await http.put(`/workspaces/${id}`, data)).data;
    return res.workspace || res;
  },

  async deleteWorkspace(id) {
    return (await http.delete(`/workspaces/${id}`)).data;
  },

  async inviteMember(workspaceId, data) {
    const res = (await http.post(`/workspaces/${workspaceId}/members`, data)).data;
    return res.member || res;
  },

  async sendInvitation(workspaceId, data) {
    return (await http.post(`/workspaces/${workspaceId}/invitations`, data)).data;
  },

  async invitations() {
    return (await http.get('/invitations')).data;
  },

  async acceptInvitation(tokenOrId) {
    return (await http.post(`/invitations/${tokenOrId}/accept`)).data;
  },

  async updateMemberRole(workspaceId, memberUserId, role) {
    return (await http.patch(`/workspaces/${workspaceId}/members/${memberUserId}`, { role })).data;
  },

  async removeMember(workspaceId, memberUserId) {
    return (await http.delete(`/workspaces/${workspaceId}/members/${memberUserId}`)).data;
  },

  async tasks(workspaceId, params = {}) {
    const res = (await http.get(`/workspaces/${workspaceId}/tasks`, { params })).data;
    return Array.isArray(res) ? res : res.tasks || [];
  },

  async getTask(id) {
    const res = (await http.get(`/tasks/${id}`)).data;
    return res.task || res;
  },

  async createTask(payload) {
    const body = {
      workspaceId: payload.workspaceId,
      title: payload.title,
      description: payload.description ?? '',
      status: payload.status || 'Pending',
      priority: payload.priority || 'Medium',
      dueDate: payload.dueDate || null,
      assigneeId: payload.assigneeId || null,
      ...(payload.order !== undefined ? { order: payload.order } : {}),
    };
    const res = (await http.post('/tasks', body)).data;
    return res.task || res;
  },

  async updateTask(id, payload) {
    const body = {};
    if (payload.title !== undefined) body.title = payload.title;
    if (payload.description !== undefined) body.description = payload.description;
    if (payload.status !== undefined) body.status = payload.status;
    if (payload.priority !== undefined) body.priority = payload.priority;
    if (payload.dueDate !== undefined) body.dueDate = payload.dueDate || null;
    if (payload.assigneeId !== undefined) body.assigneeId = payload.assigneeId || null;
    if (payload.order !== undefined) body.order = payload.order;
    const res = (await http.put(`/tasks/${id}`, body)).data;
    return res.task || res;
  },

  async remove(id) {
    await http.delete(`/tasks/${id}`);
  },

  async addSubtask(taskId, data) {
    return (await http.post(`/tasks/${taskId}/subtasks`, data)).data;
  },

  async toggleSubtask(taskId, subtaskId, done) {
    return (await http.put(`/tasks/${taskId}/subtasks/${subtaskId}`, { done })).data;
  },

  async deleteSubtask(taskId, subtaskId) {
    return (await http.delete(`/tasks/${taskId}/subtasks/${subtaskId}`)).data;
  },

  async addComment(taskId, data) {
    return (await http.post(`/tasks/${taskId}/comments`, data)).data;
  },

  async updateComment(taskId, commentId, text) {
    return (await http.put(`/tasks/${taskId}/comments/${commentId}`, { text })).data;
  },

  async deleteComment(taskId, commentId) {
    return (await http.delete(`/tasks/${taskId}/comments/${commentId}`)).data;
  },

  async analytics(workspaceId) {
    return (await http.get(`/workspaces/${workspaceId}/analytics`)).data;
  },
};
