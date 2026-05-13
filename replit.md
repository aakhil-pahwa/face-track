# FaceGuard Systems — Face Recognition Attendance System

A complete web-based face recognition attendance and security management platform for schools and institutions.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/face-attendance run dev` — run the frontend (port 18477)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL`, `SESSION_SECRET`

## Default Admin Credentials
- Username: `admin`
- Password: `admin123`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, TailwindCSS, face-api.js (@vladmandic/face-api), Recharts
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- Auth: bcryptjs + signed cookies
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- DB schema: `lib/db/src/schema/` — users, attendance, admin, security_logs, settings
- API contract: `lib/api-spec/openapi.yaml`
- Generated hooks: `lib/api-client-react/src/generated/`
- Generated Zod schemas: `lib/api-zod/src/generated/`
- API routes: `artifacts/api-server/src/routes/`
- Frontend pages: `artifacts/face-attendance/src/pages/`

## Architecture decisions

- Face recognition is done entirely in the browser using face-api.js (TensorFlow.js backend) — no server-side ML libraries needed
- Face descriptors are 128-float arrays stored as JSON strings in PostgreSQL
- Recognition matching uses Euclidean distance with a 0.6 threshold
- Admin sessions use signed cookies (SESSION_SECRET) with 24-hour expiry
- Settings are stored in DB (single-row table) so they persist across restarts

## Product

- **Admin Login** — Secure admin authentication at `/`
- **Dashboard** — Today's stats, weekly chart, recent check-ins, security alerts
- **Live Scanner** (`/attendance`) — Webcam with real-time face detection overlay, auto-recognize, check-in/out
- **User Registry** (`/users`) — Manage all registered persons, toggle active/inactive, delete
- **Enroll New Person** (`/users/register`) — Webcam face capture + form, stores biometric descriptor
- **Security Logs** (`/security`) — Unknown face alerts with snapshot thumbnails and timestamps
- **Reports** (`/reports`) — Filter by date/role, export to CSV
- **Settings** (`/settings`) — School name, start/end times, late threshold

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- face-api.js models are loaded from jsdelivr CDN on first use — requires internet access
- Always run `pnpm --filter @workspace/api-spec run codegen` after changing `lib/api-spec/openapi.yaml`
- Always run `pnpm --filter @workspace/db run push` after changing DB schema files

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
