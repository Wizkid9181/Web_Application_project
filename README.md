# KrishiSheba

**An AI-Based Crop Disease Detection and Smart Farming Assistance System**

Team: MD Ahad Hossain (2320089), Md. Mahir Inteshar Rahat (2320785)

KrishiSheba helps farmers find out what is wrong with their crops and get expert help. Farmers scan a leaf photo, send problems to agricultural officers, plan fertiliser, get weather and outbreak warnings, and learn from each other in a forum. Nothing is bought or sold.

## Technology

| Part | Folder | Built with |
|---|---|---|
| Client (the website, frontend) | `client/` | **HTML, CSS and JavaScript** |
| Server (the backend) | `server/`, `api/` | **JavaScript on Node.js**, no extra packages |
| Database, login, security rules | `supabase/` | **Supabase** (PostgreSQL + Supabase Auth) |
| Settings | `.env` | Supabase URL and keys |
| Hosting | `vercel.json` | **Vercel Services** runs the frontend and API together |

No Python is used anywhere.

```
Browser ──> Vercel ── /... ─────> frontend service (client/)
              │
              └──── /api/... ───> api service (api/index.js + server/)
Browser pages ─────── data, login ────────────────────> Supabase (database + login)
api service ───────── database, admin actions ────────> Supabase
```

- The **pages** read and write data in Supabase directly, as the signed-in user. Supabase's security rules (`supabase/setup.sql`) decide what each user may see and change.
- The **server** does the jobs that need a secret or another service:
  | Route | What it does |
  |---|---|
  | `GET /api/config` | Gives the website the Supabase URL and public publishable/anon key from `.env` |
  | `GET /api/health` | Shows whether the server is running and can reach the database |
  | `GET /api/weather?district=Bogura` | Live 5-day forecast from Open-Meteo, cached for 30 minutes |
  | `POST /api/admin/reset-password` | Admin sets a new password for a farmer or officer (they have no email to reset by) |
  | `POST /api/admin/delete-user` | Admin deletes an account and all its data |

  The two admin routes use the server-only **secret key** (legacy `service_role`), which exists only in `.env` on the server, never in the website.

## Main features

| Feature | What it does |
|---|---|
| AI crop disease detection | Upload a leaf photo (or use the sample leaf) and get the likely disease, confidence, treatment and prevention. Scans are saved and feed the outbreak warnings. |
| Ask an expert | Farmers send a crop problem with a photo. An officer of their district reviews it, can ask a question, and sends a diagnosis and advice. The farmer rates the advice. |
| Fertiliser calculator | Crop and land size (decimal, bigha or acre) give the amount of urea, TSP, MoP and gypsum, and when to apply each dose. |
| Weather and outbreak alerts | Live 5-day weather with disease risk, automatic outbreak warnings (3 or more scans of the same disease in a district in 7 days), and alerts posted by officers. |
| Farmer community forum | Ask questions, answer, vote answers helpful; officers mark answers as verified. |
| Farmer groups | Farmers share reports in a group. The owner adds members by mobile number and decides who can send or edit group reports. |
| Crop library and calendar | Common diseases and pests, and a month-by-month crop calendar. |
| Admin dashboard | Statistics, user search with filters and pages, block/unblock with a reason, role changes, password reset, account deletion, officer approval, report moderation (bulk delete), activity log, CSV exports. |

## Roles

| Role | Can do |
|---|---|
| Guest | Disease detection (not saved), fertiliser calculator, weather and alerts, read the forum, library and calendar |
| Farmer | Everything above, plus saved scans, reports, groups, forum posts and answers |
| Agricultural officer | Report queue for their own district, questions and advice, alerts for their district, verify forum answers. Starts as "waiting for approval". |
| Administrator | Admin dashboard. Nobody can register as an admin; the first admin is set in Supabase (`supabase/demo-data.sql`). |

## Project files

```
.env                    YOUR settings (private, not uploaded to GitHub)
.env.example            the same settings with empty values (safe to share)
package.json            "npm start" and "npm test" (no packages to install)
vercel.json             defines Vercel frontend and API services and their public routes

client/                 the website (frontend)
  index.html … admin.html   19 pages
  css/style.css             all styles
  js/app.js                 shared code: connects to Supabase, page guard, header, helpers
  js/data.js                crop data, fertiliser rates, risk rules, disease detection
  js/pages/*.js             one script per page

server/                 the backend (Node.js)
  handler.js                sends each /api/... request to its route
  routes/config.js          GET  /api/config
  routes/health.js          GET  /api/health
  routes/weather.js         GET  /api/weather
  routes/admin.js           POST /api/admin/reset-password, /api/admin/delete-user
  lib/env.js                reads .env
  lib/supabase.js           talks to Supabase; checks the caller is an admin
  lib/http.js               JSON helpers
  server.js                 runs everything on your computer (http://localhost:3000)
  test/server.test.js       server tests (npm test)

api/index.js            Vercel's entry point for the server

supabase/setup.sql      tables, security rules and functions (run once in Supabase)
supabase/demo-data.sql  demo admin, approved officer and sample data
DEPLOY.md               step-by-step guide
```

## Run on your computer

You need **Node.js 18 or newer** (nodejs.org). Nothing else to install.

1. Set up Supabase (DEPLOY.md, step 1).
2. Open `.env` and fill in `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`.
3. In a terminal, in the project folder:
   ```
   npm start
   ```
   In Windows PowerShell, use `npm.cmd start` if script execution blocks `npm`.
4. Open **http://localhost:3000**. Check **http://localhost:3000/api/health**: it should say `"status": "ok"`.

To run the server tests: `npm test` (Windows PowerShell: `npm.cmd test`).

## Put it online

See **[DEPLOY.md](DEPLOY.md)**: Supabase → GitHub → Vercel (add the three settings as Environment Variables) → demo accounts.

Demo accounts are listed in `supabase/demo-data.sql`. Their password is whatever you choose when you register them; write it only in the submission form and the report, never in this README.

## Security summary

- **Login:** Supabase Auth. Mobile numbers use a generated email alias with a letter prefix; older aliases are still checked at sign-in. Passwords are hashed by Supabase and never stored by KrishiSheba. Sessions use short-lived signed tokens (JWT) that Supabase refreshes automatically.
- **Row Level Security** on every table: farmers see only their own and their groups' reports, officers only their district's, admins everything. Guests can read only public data (alerts, forum).
- **Column rules:** users can only write safe columns. Nobody can change their own role, ban status, a report's status or an officer's diagnosis directly.
- **Checked actions:** officer answers, group membership, forum verification and admin actions are database functions that check the caller's role first.
- **Secrets:** the secret/service-role key lives only in `.env` / Vercel settings and is used only by the server. `/api/config` sends only the public publishable/anon key. `.env` is in `.gitignore`.
- **Server checks:** admin routes verify the caller's sign-in token with Supabase and that the caller is an active admin; they refuse to act on admins or on yourself, and refuse requests from other websites.
- **Admin safety:** an admin cannot change their own role, block themselves or block another admin. A blocked user loses access on their next request and sees the reason when signing in.
- **Activity log:** sign-up, sign-in, sign-out, password change and reset, role change, block/unblock, account deletion, officer approval, report steps and group changes.
- **Other:** all text from users is escaped before it is shown (no script injection); CSV exports protect against spreadsheet formulas; mobile numbers are never shown to other users except inside a group's member list.

## Testing done

- `supabase/setup.sql`: 118 checks of the security rules as guest, farmer, officer, admin and blocked user, on PostgreSQL set up like Supabase.
- Server: 9 tests (`npm test`).
- Whole website in a real browser (Chromium) through the server: 51 checks covering every role, with no page errors.

## Limits of this version

- **Disease detection is simulated.** The browser picks a likely disease from basic colour information in the photo (`client/js/data.js`). A real version would use a model trained on labelled leaf photos, for example the PlantVillage dataset.
- **The fertiliser rates are example figures.** Check them against the BARC Fertilizer Recommendation Guide before real use.
- If the weather service is down, the page shows sample weather and says so.
- Mobile numbers are not verified by SMS.
# Krishi
# Krishi
