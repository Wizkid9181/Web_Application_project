# Putting KrishiSheba online: Supabase + Vercel

Steps in order: **1 Supabase → 2 .env → 3 try it on your computer → 4 GitHub → 5 Vercel → 6 demo accounts.**

---

## 1. Supabase (database and login)

> **Important:** `supabase/setup.sql` drops and recreates the KrishiSheba tables, deleting all app data. Run it only once on a new project (or after a verified backup when you intentionally want a full reset). Do not run it again to troubleshoot an existing project.

1. Go to **supabase.com** and sign in (GitHub or Google).
2. Click **New project**. Name: `krishisheba`. Set a database password and save it. Region: **Singapore**. Click **Create new project** and wait 1–2 minutes.
3. **Create the tables and security rules:**
   - Left menu: **SQL Editor** → **New query**.
   - Open `supabase/setup.sql`, copy **everything**, paste it in, click **Run**. It should end with "Success. No rows returned".
4. **Turn off email confirmation.** Farmers sign in with a mobile number, so there is no email to confirm.
   - Left menu: **Authentication** → **Sign In / Providers** (on some dashboards: **Providers**) → **Email**.
   - Turn **Confirm email** off and click **Save**. Do this **before** anyone registers.

## 2. Fill in `.env`

The service-role/secret key previously stored in this workspace was exposed. Revoke or rotate it in Supabase before continuing, then update the local `.env` and Vercel Environment Variables with the new value. Never send either key in chat or commit `.env`.

1. In Supabase, open **Project Settings → API Keys** and use the newer **Publishable and secret API keys**:
2. Open the `.env` file in the project folder (with Notepad or VS Code) and paste:

   | Setting in `.env` | Where to find it in Supabase |
   |---|---|
   | `SUPABASE_URL` | **Project URL**, like `https://abcdefghijkl.supabase.co` |
   | `SUPABASE_ANON_KEY` | **Publishable** key, starts with `sb_publishable_` |
   | `SUPABASE_SERVICE_ROLE_KEY` | **Secret** key, starts with `sb_secret_`; server-only |

   Example:
   ```
   SUPABASE_URL=https://abcdefghijkl.supabase.co
   SUPABASE_ANON_KEY=sb_publishable_...
   SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
   PORT=3000
   ```
3. Save the file.

The secret key has full database access. Never share it, put it in the client, or upload `.env` to GitHub. Legacy `anon` and `service_role` keys work only until disabled; prefer the new key types.

## 3. Try it on your computer

1. Install **Node.js** (version 18 or newer) from **nodejs.org** if you don't have it.
2. Open a terminal in the `krishisheba` folder (in File Explorer: click the address bar, type `cmd`, press Enter).
3. Run:
   ```
   npm start
   ```
   If you are using Windows PowerShell and it blocks `npm`, run `npm.cmd start` instead.
   You should see `KrishiSheba is running at http://localhost:3000`.
4. Open **http://localhost:3000/api/health** in your browser. It should show `"status": "ok"`. Then open **http://localhost:3000**.

Press `Ctrl + C` in the terminal to stop it.

## 4. GitHub

1. On github.com click **New repository**, name it `krishisheba`, click **Create repository**.
2. Click **uploading an existing file** and drag in the project's files and folders: `client`, `server`, `api`, `supabase`, `package.json`, `vercel.json`, `.env.example`, `.gitignore`, `README.md`, `DEPLOY.md`.
3. **Do not drag in `.env`.** It holds your secret key.
4. Click **Commit changes**.

## 5. Vercel (runs the frontend and API as services)

1. Go to **vercel.com** and sign in with GitHub.
2. Click **Add New → Project**, find `krishisheba`, click **Import**.
3. Settings:
   - **Framework Preset:** `Other`
   - **Root Directory:** leave as `./`
   - Leave the build settings empty. `vercel.json` defines two Vercel services: `frontend` serves `client/`, and `api` runs `api/index.js` with the shared server code.
   - The rewrites send `/api/...` requests to `api`; all other paths go to `frontend`. Both services are public on the same Vercel domain.
4. Open **Environment Variables** and add the same three settings as in your `.env` to the Vercel project:

   | Name | Value |
   |---|---|
   | `SUPABASE_URL` | your Project URL |
   | `SUPABASE_ANON_KEY` | your `sb_publishable_…` key |
   | `SUPABASE_SERVICE_ROLE_KEY` | your `sb_secret_…` key (server-only) |

   The frontend calls the API through the public `/api/...` paths, so no service binding is needed. Supabase and Open-Meteo are external services, not Vercel services.
   If you have shared a legacy `service_role` key, treat it as compromised: create new publishable and secret keys in Supabase, update these Vercel values, and redeploy. After confirming the app works, deactivate the legacy keys and follow Supabase's [leaked-key rotation guide](https://supabase.com/docs/guides/security/rotate-leaked-api-keys) to revoke the legacy JWT secret.
5. Click **Deploy**. After a minute you get an address like `https://krishisheba.vercel.app`.
6. Check `https://YOUR-SITE.vercel.app/api/health`. It should show `"status": "ok"` and `"database": "ok"`.

Every time you change a file on GitHub, Vercel updates the website by itself. If you change an Environment Variable, click **Redeploy** in Vercel so it takes effect.

## 6. Demo accounts

1. These thirteen accounts are already created in the Supabase project configured for this workspace. They are ready to sign in on any deployment connected to that same project. Their passwords were shared privately; never add passwords or other login secrets to GitHub.

   | Name | Mobile | District | Register as |
   |---|---|---|---|
   | Nasrin Akter | 01711000002 | Bogura | Agricultural officer, employee ID `40112` |
   | Rahim Uddin | 01711000001 | Bogura | Farmer |
   | MD Ahad | 01677298778 | Bogura | Farmer |
   | Mizanur Rahman | 01711000006 | Bogura | Farmer |
   | Abdul Mannan | 01711000007 | Joypurhat | Farmer |
   | Shafiqul Islam | 01711000008 | Rangpur | Farmer |
   | Rezaul Karim | 01711000009 | Rajshahi | Farmer |
   | Jannatul Ferdous | 01711000010 | Dinajpur | Farmer |
   | Farzana Akter | 01711000011 | Bogura | Agricultural officer, employee ID `JH-2026-001` |
   | Mahmudul Hasan | 01711000012 | Joypurhat | Agricultural officer, employee ID `JH-2026-002` |
   | Nasima Khatun | 01711000013 | Rangpur | Agricultural officer, employee ID `JH-2026-003` |
   | Kamrul Hossain | 01711000014 | Rajshahi | Agricultural officer, employee ID `JH-2026-004` |
   | Nusrat Jahan | 01711000015 | Dinajpur | Agricultural officer, employee ID `JH-2026-005` |

   For a different Supabase project, register these accounts on its website first, using the districts, roles and officer IDs shown above.

2. To use the full sample dataset and admin demo, also register Farhana Rahman (`01700000001`) as a farmer, Salma Begum (`01711000004`) and Abdul Karim (`01711000005`) as farmers, all with district **Bogura**. Then, in Supabase **SQL Editor → New query**, paste everything from `supabase/demo-data.sql` and click **Run**. This makes Farhana an admin, approves Nasrin, and adds a farmer group, reports, alerts, scans (an active late-blight outbreak) and forum posts.
3. Sign in as Rahim or Nasrin and try it:
   - **Rahim (farmer):** dashboard with an outbreak warning → Disease detection → "Use a sample diseased leaf" → "Ask an officer about this".
   - **Nasrin (officer):** Report queue → open Rahim's report → Start review → Send advice.
   - **Farhana (admin), if registered:** Admin dashboard → Users (try "Reset password"), Officer approvals, Reports, Activity log.

## Common problems

| Problem | Fix |
|---|---|
| Register says `Email address "01XXXXXXXXX@krishisheba.app" is invalid` | Deploy the latest GitHub commit so the generated email alias uses the validated format. Existing accounts using the old alias can still sign in. |
| Pages say "Cannot reach the server" | On your computer: run `npm start` and open http://localhost:3000. Opening the HTML files directly, or with Live Server, does not start the server. |
| Pages say "The server is not configured. Missing in .env: …" | Fill in the named setting in `.env` (on your computer) or in Vercel's Environment Variables, then restart `npm start` or redeploy. |
| Register says "Invalid API key" | In Vercel, make sure `SUPABASE_URL` and `SUPABASE_ANON_KEY` come from the same Supabase project. Use its `sb_publishable_…` key, check the Production/Preview environment, then redeploy. |
| `/api/health` shows a database error | `SUPABASE_URL` or a key is wrong, or `setup.sql` was not run. |
| "'npm' is not recognized" | Install Node.js from nodejs.org, then open a new terminal. |
| Register says "Supabase is asking for email confirmation" | Turn off **Confirm email** (step 1.4). Then delete that user in **Authentication → Users** and register again. |
| "The account could not be created" | `setup.sql` was not run, or a field is wrong (mobile must be 11 digits starting with 01). |
| Sign-in says "This account has no profile" | The account was made before `setup.sql` was run. Delete it in **Authentication → Users**, then register again. |
| Officer cannot sign in | They are waiting for approval. Approve them in the admin dashboard, or run `demo-data.sql` for Nasrin. |
| Someone forgot their password | Admin dashboard → Users → **Reset password**, then tell them the new one in person or by phone. |
| On Vercel the site shows "404" | Check that `vercel.json` is in the top folder of the repository and Root Directory is `./`. |
| Supabase project is paused | Free projects pause after about a week without use. Open the Supabase dashboard and click **Restore**. |
| Need to start over | Run `setup.sql` again. It deletes all KrishiSheba data and recreates the tables. Accounts under Authentication → Users must be deleted by hand. |
