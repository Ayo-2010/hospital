# MedCore Hospital

A hospital management platform: a public hospital website, a patient portal, and
role-based workspaces for clinicians and hospital operations.

[![MedCore Hospital homepage](docs/preview.jpg)](https://medcore-lac.vercel.app)

**Live:** https://medcore-lac.vercel.app

> Portfolio project with seeded demo data. It is not a certified clinical system and must not hold real patient information.

## Screenshots

### Homepage
![Homepage](./assets/screenshots/homepage.png)

### Mobile view
![Mobile view](./assets/screenshots/mobile.png)

## The problem

A small hospital usually runs on three disconnected systems: a marketing site that cannot book anything, a phone line that takes appointment requests, and paper or spreadsheet lists that staff re-key into internally. Enterprise hospital software solves this, but it is priced and sized for large institutions.

MedCore joins the three. A visitor can find a department or doctor and request an appointment anonymously. That request becomes a record the patient can see and cancel, the clinician can confirm or complete, and reception, nursing and billing can act on — all guarded by the same role and capability checks instead of separate logins.

## What it is

- **Public site** — departments, services, doctors, careers, health information and emergency guidance.
- **Anonymous booking** — an appointment request form that does not force account creation first.
- **Patient portal** — upcoming and past appointments with self-service cancellation.
- **Clinician workspace** — a doctor's own clinic list with confirm, complete and cancel actions.
- **Operations dashboards** — reception, nursing, laboratory, pharmacy, radiology, surgery, billing, management and administration, each behind role and permission checks.
- **One versioned API** — every screen reads and writes through `/api/v1`, with a consistent response envelope.
- **Auditability** — reads of individual patient and appointment records, and appointment changes, are written to an audit log with IP and user agent.

## Stack

Nuxt 4 and Vue 3 with Nuxt UI 4 and Tailwind CSS 4; PostgreSQL through Prisma 6; Zod validation; sealed, encrypted session cookies; bcrypt password hashing. The full table and setup steps are below.

## What I'd do next

1. **Test the authorization matrix.** Who may read or change an appointment is the highest-risk rule in the product; it deserves table-driven integration tests for owner, clinician, staff and admin.
2. **Replace the in-process rate limiter with Redis.** It is correct for one instance and wrong the moment the app scales horizontally.
3. **Send real notifications.** An anonymous request that nobody is emailed about is a lost patient; add delivery status and a retry path.
4. **Plan the compliance work before real data.** Retention, field-level access, audit export and a documented breach process are prerequisites, not follow-ups.
5. **Consolidate the dashboards.** Nine operational routes repeat table and filter patterns; a shared data layer with pagination and search would cut the maintenance cost.

---

## What's included

- **Public site** — departments, services, doctors, careers, health information,
  emergency guidance, and an anonymous appointment request form.
- **Authentication** — register, sign in, sign out, forgot/reset password, and
  session-based access control.
- **Patient portal** — upcoming and past appointments, with self-service
  cancellation.
- **Clinician workspace** — a doctor's own clinic list with confirm, complete,
  and cancel actions.
- **Operations dashboards** — reception, nursing, laboratory, pharmacy,
  radiology, surgery, billing, management, and administration routes, guarded by
  role and permission checks.
- **REST API** — a single versioned tree at `/api/v1`, backed by PostgreSQL.

## Stack

| Layer      | Choice                                  |
| ---------- | --------------------------------------- |
| Framework  | Nuxt 4 (Vue 3, Nitro)                   |
| UI         | Nuxt UI 4 + Tailwind CSS 4              |
| Database   | PostgreSQL 15+                          |
| ORM        | Prisma 6                                |
| Validation | Zod                                     |
| Sessions   | Encrypted, sealed cookie (`h3`)         |
| Passwords  | bcrypt (cost 12)                        |

## Getting started

### 1. Requirements

- Node.js 22 or newer
- pnpm 10 or newer
- PostgreSQL 15 or newer (or Docker — see below)

### 2. Install dependencies

```bash
pnpm install
```

`postinstall` generates the Prisma client and the Nuxt type stubs.

### 3. Configure the environment

```bash
cp .env.example .env
```

Then set `AUTH_SECRET` to a random string of **at least 32 characters**:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

`DATABASE_URL` should point at an empty database owned by a user that can create
tables.

### 4. Create the schema and seed demo data

```bash
pnpm db:deploy   # apply migrations
pnpm db:seed     # roles, permissions, departments, clinicians, demo patient
```

### 5. Start the app

```bash
pnpm dev
```

The site is served at <http://localhost:3000>.

### Using Docker for PostgreSQL

If you do not have PostgreSQL installed locally, start the bundled database and
run everything else on the host:

```bash
docker compose up -d postgres
```

The container listens on `localhost:5432` with the credentials from
`docker-compose.yml`. Running the full stack in containers is also supported:
`docker compose up --build`.

## Demo accounts

The seed script creates three accounts. The development password is
`password123` unless `SEED_PASSWORD` was set **before** running `pnpm db:seed`.

| Role          | Email                             | Lands on            |
| ------------- | --------------------------------- | ------------------- |
| Administrator | `admin@hospital.com`              | `/admin`            |
| Receptionist  | `reception@medcorehospital.com`   | `/reception`        |
| Doctor        | `adaeze.nwosu@medcorehospital.com`| `/doctor`           |
| Patient       | `patient@medcorehospital.com`     | `/patient`          |

> These are demo credentials. Change them (or set `SEED_PASSWORD`) before
> exposing any environment beyond your machine.

## Scripts

| Command            | Purpose                                        |
| ------------------ | ---------------------------------------------- |
| `pnpm dev`         | Development server with HMR                    |
| `pnpm build`       | Production build                               |
| `pnpm preview`     | Preview the production build                   |
| `pnpm lint`        | ESLint (including Tailwind class checks)       |
| `pnpm typecheck`   | `vue-tsc` across the app and server            |
| `pnpm db:generate` | Regenerate the Prisma client                   |
| `pnpm db:migrate`  | Create and apply a migration (development)     |
| `pnpm db:deploy`   | Apply committed migrations (production)        |
| `pnpm db:seed`     | Seed roles, departments, clinicians, demo data |
| `pnpm db:studio`   | Open Prisma Studio                             |
| `pnpm db:reset`    | Drop, re-migrate, and re-seed the database     |

## Project structure

```text
app/
  assets/css/main.css     Design tokens and shared component classes
  components/
    public/               Public-site sections
    dashboard/            Dashboard chrome (sidebar, header, menus)
    site/                 Reusable public-page blocks
  composables/            useApi, useSession, useNavigation
  data/                   Static marketing content and image sources
  layouts/                public, dashboard, default
  middleware/             auth, guest, role guards
  pages/                  Routes, grouped by workspace
  utils/                  Presentation helpers (labels, formatting)
server/
  api/v1/                 The only API tree
    auth/                 register, login, logout, me, password reset
    appointments/         list, create, read, update
    departments/          public + bookable department lookup
    doctors/              public clinician directory
    patients/             scoped patient records
  middleware/             Security headers
  utils/                  prisma, session, auth, audit, rate limiting
shared/types/             Types shared by app and server
prisma/
  schema.prisma           Data model
  migrations/             Committed migrations
  seed.ts                 Demo data
```

## API

All endpoints live under `/api/v1` and return a consistent envelope:

```json
{ "success": true, "data": { }, "meta": { } }
```

| Method | Path                      | Access                                  |
| ------ | ------------------------- | --------------------------------------- |
| POST   | `/auth/register`          | Public                                  |
| POST   | `/auth/login`             | Public (rate limited)                   |
| POST   | `/auth/logout`            | Signed in                               |
| GET    | `/auth/me`                | Public (returns `success: false` if anonymous) |
| POST   | `/auth/forgot-password`   | Public (rate limited)                   |
| POST   | `/auth/reset-password`    | Public (rate limited, single-use token) |
| GET    | `/departments`            | Public (`?bookable=true` filters online booking) |
| GET    | `/doctors`                | Public                                  |
| GET    | `/appointments`           | Signed in — scoped to the caller        |
| POST   | `/appointments`           | Public (anonymous booking is allowed)   |
| GET    | `/appointments/:id`       | Owner, their clinician, or `appointments.read.all` |
| PATCH  | `/appointments/:id`       | Owner (cancel only) or clinic staff     |
| GET    | `/patients`               | `patients.read`                         |
| GET    | `/patients/:id`           | The patient themself or `patients.read` |

Authorization is capability-based. A user's roles map to permissions in the
database, and `SUPER_ADMIN` short-circuits the check.

## Security notes

- The session cookie is sealed and encrypted; it carries only identity and
  permissions. Roles are re-read from the database each request, so a revoked
  role takes effect immediately.
- Login, registration, password reset, and reset-token attempts are rate
  limited. The limiter is in-process, which suits a single-instance deployment;
  move it to Redis or Postgres before scaling horizontally.
- Reads of individual patient and appointment records, and updates to
  appointments, are written to `AuditLog` with IP address and user agent.
- Patient access is checked in the API, not only in the UI.

## Documentation

The source product and technical specifications are in
[`docs/spec/`](./docs/spec).
