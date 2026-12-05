# CareSlot
Doctor appointment booking and triage: React + Express + PostgreSQL.

## Live links (fill after deployment)
- Website: `https://________.onrender.com`
- API docs: `/api/docs`  |  Health: `/api/health`
- Repository: `https://github.com/________`

## Test accounts (password `Password123`)
| Role | Email |
|---|---|
| Admin | admin@careslot.com |
| Doctor | malak@careslot.com (Dr. Malak Ramy; the other doctors: rana@, rawan@, youssef@, retaj@careslot.com) |
| Patient | patient1@careslot.com (Patient 1; also patient2@careslot.com) |

## Run locally (Node 22.9+ and PostgreSQL)
1. `npm install`
2. Create two databases: `careslot` and `careslot_test`.
3. Copy `.env.example` to `.env` and `.env.test.example` to `.env.test`, then set your database password.
4. `npm run migrate` then `npm run seed` (seed deletes existing data)
5. `npm run build` then `npm start`, and open http://localhost:3000

## Tests
`npm test` runs 33 tests (22 API, 9 interface, 2 service). It erases the database in `.env.test`.

## Architecture
![Architecture](docs/architecture.png)
![ERD](docs/erd.png)

## Folders
- `server/` API, security, jobs, database
- `client/src/` React pages and components
- `tests/` automated tests
- `docs/` SRS, diagrams, wireframes, report, Arabic guide
