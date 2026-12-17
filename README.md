# Explore Ara — Super Admin update (4.0)

Includes the previous login, place submission and approval, live weather, India clock, visit counter and account dashboard. Shared profile dropdown and three account themes: User (green), Admin (blue), Super Admin (purple with gold accents).

## Upgrade your existing Mac setup
1. Back up your MySQL `explore_ara` database and the old project. Stop its Node server (Control+C). Extract this folder alongside `Explore-Ara-Live-Update` under `HTML`.
2. From the `HTML` terminal run:
   ```sh
   cp Explore-Ara-Live-Update/.env Explore-Ara-Super-Admin/.env
   cd Explore-Ara-Super-Admin
   npm ci
   npm start
   ```
3. On startup, `migrate.js` runs tracked, non-destructive SQL migrations on the database selected by `DB_NAME`. It adds the role enum value, a blocked flag and a migration history table. Already applied migration versions are skipped. The selected database must already exist; the configured DB account must have CREATE/ALTER and normal read/write privileges. Back up before migration. If existing legacy table definitions differ from the bundled schema, manual reconciliation may be necessary. Do not run old project versions on the migrated database.
4. In a **second terminal in this new folder**, promote your existing Admin once:
   ```sh
   npm run make-super-admin -- your-registered-email@example.com
   ```
   This requires an existing Admin and refuses to replace a configured owner. It is a local operator command, never an HTTP endpoint. The existing local `make-admin` command is retained for DB operators and cannot downgrade a Super Admin. On the website, only the owner can manage roles. The local machine/database administrator remains trusted and can always modify the database.
5. Visit http://localhost:5001, refresh or log in again. Open profile > Manage Users. Super Admin can promote/demote, block/unblock, or revoke existing sessions of other users. Admin can view users but not change roles. Owner cannot be demoted or blocked through the website. Blocked accounts cannot log in; existing sessions are revoked. Demotion also revokes sessions. Force logout revokes current sessions but does not prevent another login.

## Fresh install
Create the empty MySQL database once (e.g. `CREATE DATABASE explore_ara;`), copy `.env.example` to `.env`, enter credentials, run `npm ci` and `npm start`. Automatic migrations create the tables. Register an account, run `npm run make-admin -- your-email@example.com`, then the owner command above. Never share `.env` or use actual customer data for untested deployment.

## Tests and notes
`npm test` runs mock-based route/auth/migration tests and weather/visitor tests. Live MySQL and full browser integration are not verified here. Existing user data, passwords (scrypt hashes), sessions and place records are not reset. Prior local manual customizations other than the shared dropdown are not included in this package. The weather and visitor features retain their previous behavior. For a production deployment, use restricted DB credentials, HTTPS secure cookies, reviewed migrations as a separate deployment step and appropriate privacy/security review. The owner theme is applied by the common navbar after session verification; security relies on server authorization, not theme. 
