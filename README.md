# TaskFlow — Kanban Task Management System

TaskFlow is a full-stack, real-time Kanban task management workspace built with React, Redux Toolkit, Tailwind CSS, Express.js, PostgreSQL, Prisma ORM, and Socket.io.

## Features

- **Authentication & Session Persistence**: Registration, login, logout, password hashing with `bcrypt`, JWT authentication, and `HttpOnly` cookie session restoration (`GET /api/auth/me`).
- **Multi-Workspace Collaboration & RBAC**: Create, switch, update, and delete workspaces; invite members; accept invitations; and enforce `Admin` and `Member` roles across every protected endpoint.
- **Kanban Board & Drag-and-Drop**: Three workflow columns (`Pending`, `Processing`, `Done`) powered by `@hello-pangea/dnd` with PostgreSQL-transactional position persistence, priorities (`Low`, `Medium`, `High`), due dates, assignees, search, filtering, and sorting.
- **Subtasks, Comments & Activity History**: Interactive subtask checklists with progress indicators, task discussions with author metadata, and workspace/task activity timelines.
- **Real-Time Updates**: Workspace-scoped Socket.io rooms with JWT handshake authentication broadcasting `task_created`, `task_updated`, `task_deleted`, and `comment_created`.
- **Analytics Dashboard**: Recharts visualizations backed by live PostgreSQL aggregations (`totalTasks`, `pendingTasks`, `processingTasks`, `completedTasks`, `completionPercentage`, `overdueTasks`, `tasksCompletedOverTime`, `taskDistributionByAssignee`, and `priorityDistribution`).

## Tech Stack

- **Frontend**: React 19, Vite 6, Redux Toolkit, React Router 7, Tailwind CSS 4, `@hello-pangea/dnd`, Recharts, Axios, `socket.io-client`
- **Backend**: Node.js, Express.js, Socket.io, JWT (`jsonwebtoken`), `bcrypt`, Zod, Helmet, CORS
- **Database**: PostgreSQL, Prisma ORM 6 (`@prisma/client`)

## Project Structure

```text
Kanban-Task-Management-System/
├── .env.example                 # Frontend environment variable template
├── index.html
├── package.json                 # Root frontend & combined dev scripts
├── scripts/
│   └── dev.mjs                  # Combined frontend + backend dev runner
├── src/
│   ├── api.js                   # Axios client & API endpoints
│   ├── store.js                 # Redux Toolkit store & reducers
│   ├── main.jsx                 # App bootstrap, routing & Socket.io sync
│   ├── components/              # Sidebar, TaskCard, TaskModal, WorkspaceModals, ConfirmDialog, ToastContainer
│   └── pages/                   # AuthPage, DashboardPage, BoardPage, AnalyticsPage, TeamPage, SettingsPage
└── backend/
    ├── .env.example             # Backend environment variable template
    ├── app.js                   # Express app, middleware & error handling
    ├── server.js                # HTTP server & Socket.io initialization
    ├── package.json
    ├── prisma/
    │   ├── schema.prisma        # User, Workspace, WorkspaceMember, Invitation, Task, Subtask, Comment, Activity
    │   └── migrations/          # Prisma SQL migrations
    ├── src/
    │   ├── config/              # env, prisma, socket
    │   ├── controllers/         # auth, workspace, task, analytics
    │   ├── middleware/          # auth, workspace, validate, error
    │   ├── routes/              # auth, workspace, task, health & invitations
    │   ├── services/            # Prisma transactions & business logic
    │   ├── utils/               # ApiError, asyncHandler, jwt, password, analytics
    │   └── validators/          # Zod input schemas
    └── tests/                   # Node test runner suite
```

## Setup & Local Development

### Prerequisites

- Node.js 20.19+ or 22+
- PostgreSQL running locally (or reachable via `DATABASE_URL`)

### 1. Install Dependencies

```sh
# Frontend dependencies (from repository root)
npm install

# Backend dependencies
npm --prefix backend install
```

### 2. Configure Environment Variables

Copy the example environment files and fill in your local values (never commit `.env` files):

```sh
cp .env.example .env
cp backend/.env.example backend/.env
```

`backend/.env` variables:
- `PORT=8080`
- `NODE_ENV=development`
- `DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/kanban_db?schema=public`
- `JWT_SECRET=<strong-random-secret>`
- `JWT_EXPIRES_IN=7d`
- `BCRYPT_SALT_ROUNDS=10`
- `CORS_ORIGIN=http://localhost:5173`

### 3. Run Prisma Migrations & Generate Client

```sh
cd backend
npx prisma generate
npx prisma migrate deploy
```

For local development with a fresh database, you can use:

```sh
cd backend && npx prisma migrate dev --name init
```

### 4. Start the Application

Start both servers together from the repository root:

```sh
npm run dev:all
```

Or run them in separate terminals:

```sh
# Terminal 1 — Backend (http://localhost:8080)
cd backend && npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
npm run dev
```

Verify backend & database readiness at:
- **Frontend**: `http://localhost:5173`
- **Backend**: `http://localhost:8080`
- **Health Check**: `GET http://localhost:8080/api/health`

### Running in a Cloud / Online Code Editor

The Vite dev server binds to `0.0.0.0:5173`, allows proxied hostnames, and proxies `/api` and `/socket.io` requests to the backend on `127.0.0.1:8080`, so you only need to preview port **5173**:

1. Make sure you are inside the project folder that contains `package.json` (note that GitHub zip extracts may create a nested `Kanban-Task-Management-System-main/Kanban-Task-Management-System-main` directory).
2. Install dependencies, configure `backend/.env` (with a valid `DATABASE_URL` and `JWT_SECRET`), and run Prisma migrations (`npx prisma generate && npx prisma migrate deploy`).
3. Start the servers:
   - **Subdomain-based editors** (GitHub Codespaces, Gitpod, IDX):
     ```sh
     npm run dev:all
     ```
   - **Path-based proxy editors** (code-server URLs like `https://<host>/proxy/5173/`):
     ```sh
     npm run dev:proxy
     ```
     (Or set `VITE_BASE=/absproxy/5173/` if using `/absproxy/5173/`.)
4. Open the forwarded/proxied preview URL for port **5173** (keep the trailing `/` on `/proxy/5173/`).

## API Endpoints

- **Health**: `GET /api/health`
- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Workspaces & Members**:
  - `POST /api/workspaces`, `GET /api/workspaces`, `GET /api/workspaces/:id`, `PUT /api/workspaces/:id`, `DELETE /api/workspaces/:id`
  - `GET /api/workspaces/:id/members`, `POST /api/workspaces/:id/members`, `PATCH /api/workspaces/:id/members/:memberId`, `DELETE /api/workspaces/:id/members/:memberId`
  - `POST /api/workspaces/:id/invitations`, `GET /api/invitations`, `POST /api/invitations/:token/accept`
- **Tasks, Subtasks & Comments**:
  - `POST /api/tasks`, `GET /api/workspaces/:workspaceId/tasks`, `GET /api/tasks/:id`, `PUT /api/tasks/:id`, `PATCH /api/tasks/:id`, `DELETE /api/tasks/:id`
  - `GET /api/tasks/:id/subtasks`, `POST /api/tasks/:id/subtasks`, `PUT /api/tasks/:id/subtasks/:subtaskId`, `DELETE /api/tasks/:id/subtasks/:subtaskId`
  - `GET /api/tasks/:id/comments`, `POST /api/tasks/:id/comments`, `PUT /api/tasks/:id/comments/:commentId`, `DELETE /api/tasks/:id/comments/:commentId`
- **Analytics**: `GET /api/workspaces/:id/analytics`

## Testing & Production Build

```sh
# Run backend test suite
npm --prefix backend test

# Build frontend for production
npm run build
```
