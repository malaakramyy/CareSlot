# CareSlot (Team 63)
Doctor appointment booking and triage: React + Express + PostgreSQL.

## Live links
- Website: `https://careslot-production.up.railway.app/`
- API docs: `/api/docs`  |  Health: `/api/health`
- Repository: `https://github.com/malaakramyy/CareSlot`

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
4. Fill the database with the tables and the sample data, using ONE of these two ways:
   - From the database file: `psql -U postgres -d careslot -f database/careslot_database.sql` (it recreates everything, so use an empty database)
   - Or with the project scripts: `npm run migrate` then `npm run seed` (seed deletes existing data)
5. `npm run build` then `npm start`, and open http://localhost:3000
6. Log in with one of the test accounts above.

## Database file
`database/careslot_database.sql` has all 9 tables, the indexes and the sample data (1 admin, 2 patients, 5 doctors, free times for the next 14 days, and a few bookings). The website reads and writes everything in these tables, nothing is hard-coded.

## Tests
`npm test` runs 20 tests (15 API on a real database, 3 interface, 2 service). It erases the database in `.env.test`.
GitHub Actions runs the same tests on every push and pull request (`.github/workflows/ci.yml`).

## Deployment (Railway)
Railway builds the `Dockerfile` and redeploys from GitHub. Set these variables on the service:
`DATABASE_URL`, `NODE_ENV=production`, `APP_ORIGIN` (the website address, otherwise login from the browser is blocked by the origin check) and, optionally, the three `CLOUDINARY_*` keys.
Run `npm run migrate` and `npm run seed` once against the production database (seed needs `ALLOW_SEED=yes`).

## Team and branches
| Student | ID |
|---|---|
| Malak Ramy Ahmed | 692400721 |
| Rawan Mohamed Riyad | 692400142 |
| Retaj Mahmoud Mansour | 692400366 |
| Rana Tamer Mohamed | 692400368 |
| Youssef Osama Thabet | 692400682 |
| Steven Rafik Nabil | 692400337 |

Steven joined in the final stage and is responsible for the database and file storage part.

Each member worked on a feature branch (created from the shared `refactor` branch) and opened a pull request that another member reviewed. When all pull requests were merged, `refactor` was merged into `main`:
`malak/auth-app-shell`, `rana/search-booking`, `rawan/appointment-lifecycle`, `retaj/admin-dashboard`, `youssef/realtime-devops`.

## Architecture
![Architecture](docs/architecture.png)
![ERD](docs/erd.png)

## Folders
- `server/` API, security, jobs, database
- `client/src/` React pages and components
- `tests/` automated tests
- `database/` SQL file with the tables and sample data
- `docs/` SRS, diagrams, wireframes, report (PDF), guide
