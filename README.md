# CareSlot
Doctor appointment booking and triage: React + Express + PostgreSQL.

## Live links
- Website: `https://careslot-production.up.railway.app/`
- API docs: `/api/docs`  |  Health: `/api/health`
- Repository: `https://github.com/mslaakramyy/CareSlot`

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
`npm test` runs 45 tests (30 API on a real database, 9 interface, 6 service). It erases the database in `.env.test`.
GitHub Actions runs the same tests on every push and pull request (`.github/workflows/ci.yml`).

## Deployment (Railway)
Railway builds the `Dockerfile` and redeploys from GitHub. Set these variables on the service:
`DATABASE_URL`, `NODE_ENV=production`, `APP_ORIGIN` (the website address, otherwise login from the browser is blocked by the origin check) and, optionally, the three `CLOUDINARY_*` keys.
Run `npm run migrate` and `npm run seed` once against the production database (seed needs `ALLOW_SEED=yes`).

## Team and branches
Each member worked on a feature branch and opened a pull request that another member reviewed:
`rana/auth-security`, `rawan/search-wildcards`, `retaj/upload-timeout`, `youssef/slot-date-limit`.

## Architecture
![Architecture](docs/architecture.png)
![ERD](docs/erd.png)

## Folders
- `server/` API, security, jobs, database
- `client/src/` React pages and components
- `tests/` automated tests
- `docs/` SRS, diagrams, wireframes, report, Arabic guide
