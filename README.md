# Country Catalog (IS 403 Extra Credit)

A small full-stack Node.js/Express website for managing a country catalog. Visitors see a landing page with a login form; after signing in, users can view, add, edit, delete, and map countries stored in PostgreSQL.

## Features
- **Landing page** (`/`): project title, login form, and a "Maintain Records" button after a successful login.
- **Protected country page** (`/countries`): table of all saved countries with **Map**, **Edit**, and **Delete** actions per row, plus an **Add Country** button.
- **Add/Edit form**: fields for `country_name`, `popular_site`, `capital`, `population`, `visited` (Y/N). `country_id` is auto-created by the database (not entered by the user).
- **Delete**: asks for confirmation before removing a record.
- **Map**: opens an on-page Leaflet/OpenStreetMap map for the selected country.
- **Auth/session**: login sets a session; logout destroys it. Any attempt to access `/countries` or modify records while logged out redirects to the login page.
- **Validation**: server-side validation for required fields, max lengths, integer population >= 0, and visited Y/N/null.

## Tech stack
- Node.js + Express (CommonJS)
- EJS templates
- PostgreSQL + Knex
- express-session for login state
- Bootstrap 5 (simple styling, similar to class projects)
- Leaflet + OpenStreetMap/Nominatim for the map (no API key required)

## Project structure
```
extra_credit_full_stack_website/
├── db/
│   ├── knex.js          # Knex/Postgres connection (reads .env)
│   └── schema.sql       # SQL to create the country table manually
├── public/
│   └── css/
│       └── styles.css   # (minimal)
├── views/
│   ├── index.ejs        # Landing/login page
│   ├── countries.ejs    # Country table (protected)
│   ├── country-form.ejs # Add/Edit form (protected)
│   ├── map.ejs          # Country map page (protected)
│   └── error.ejs        # Error page
├── .env.example         # Environment variable template
├── .gitignore
├── index.js             # Express server, routes, validation
├── package.json
└── README.md
```

## Database schema
| Column       | Type                              | Rules                                      |
|--------------|-----------------------------------|--------------------------------------------|
| country_id   | INTEGER GENERATED ALWAYS AS IDENTITY | PK, not null, auto-created (starts at 1) |
| country_name | VARCHAR(30)                       | Not null, max 30                           |
| popular_site | VARCHAR(50)                       | Not null, max 50                           |
| capital      | VARCHAR(30)                       | Not null, max 30                           |
| population   | INTEGER                           | Not null, whole number >= 0                |
| visited      | VARCHAR(1)                        | Nullable, 'Y' or 'N' when supplied         |

You can create it manually with `db/schema.sql`, or let the app create it automatically on first run.

## Setup (local)
1. Install dependencies
   ```bash
   npm install
   ```
2. Create your `.env`
   ```bash
   cp .env.example .env
   ```
   Set `APP_USERNAME` / `APP_PASSWORD` and your Postgres connection (`DB_*` or `DATABASE_URL`). For hosted Postgres that requires SSL, set `DB_SSL=true`.

3. Make sure PostgreSQL is running and the database exists (e.g. `country_catalog`).

4. Start the server
   ```bash
   npm start
   ```
   Then open http://localhost:3000

## Deployment notes
- Set `PORT`, `SESSION_SECRET`, `APP_USERNAME`, `APP_PASSWORD`, and DB connection/`DATABASE_URL` in your host environment.
- Start command: `npm start`
- The app listens on `process.env.PORT`.

## Run with Docker (app + Postgres)

This is the easiest way to run the website and database together.

1. Make sure Docker Desktop / Docker Engine is installed.
2. From the project folder, run:
   ```bash
   docker compose up --build
   ```
3. Open http://localhost:3000

**Defaults (set in `docker-compose.yml`):**
- Site login: `admin` / `password123`
- Postgres: `postgres` / `postgres`, database `country_catalog`
- The database is initialized with `db/schema.sql` on first run (fresh volume).

To stop:
```bash
docker compose down
```

To stop and remove the database volume (resets data):
```bash
docker compose down -v
```

### Build/run the app container only
If you already have a Postgres database, you can build and run just the app container:
```bash
docker build -t country-catalog .
docker run -p 3000:3000 \
  -e PORT=3000 \
  -e SESSION_SECRET=change_this_secret \
  -e APP_USERNAME=admin \
  -e APP_PASSWORD=password123 \
  -e DB_HOST=host.docker.internal \
  -e DB_PORT=5432 \
  -e DB_USER=postgres \
  -e DB_PASSWORD=postgres \
  -e DB_NAME=country_catalog \
  -e DB_SSL=false \
  country-catalog
```
(Use your real DB host/credentials; on Linux you may need `--add-host=host.docker.internal:host-gateway` or use your host IP.)
