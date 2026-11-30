# StudentHub — Student Management System

**Tagline:** *Manage Students. Simplify Education.*

StudentHub is a responsive, database-connected Student Management System built with **HTML5, CSS3, Vanilla JavaScript**, and **Supabase (PostgreSQL + Authentication + Row Level Security)** designed to run entirely within the **Supabase Free Tier** and deploy cleanly on any free static host.

---

## Key Features

- **Protected Admin Authentication:** Email & password login via Supabase Auth, database-backed admin role verification (`public.profiles`), automatic redirect for unauthenticated users, and no public registration.
- **Live Dashboard:** Real-time counts from Supabase (`Total Students`, `Departments`, `Recently Added (30d)`, `Active Students`), Recently Registered Students table, SVG Department Distribution donut chart, Quick Actions, and database-trigger-backed Recent Activity log.
- **Full Student CRUD:** Add, view, edit, and delete student records with client + database validation, duplicate `student_id` protection, search by name or Student ID, department & status filters, and server-side pagination (`10` rows per page).
- **Department Management:** Create, edit, and view departments with live student counts. Protected against unsafe deletion (`ON DELETE RESTRICT` in PostgreSQL + UI reassignment prompt).
- **Settings:** View administrator profile, update display name, change password via Supabase Auth, check connection status, and sign out securely.
- **Security Hardened:** Row Level Security (RLS) enabled on every table, `SECURITY DEFINER` functions with locked `search_path`, role-escalation trigger, zero `innerHTML` XSS sinks, PostgREST filter sanitization, and strict Content Security Policy (CSP).

---

## Project Structure

```text
StudentHub/
├── index.html                  # Session router (redirects to dashboard or login)
├── login.html                  # Branded administrator login page
├── dashboard.html              # Analytics dashboard & quick actions
├── students.html               # Student directory, search, filters, pagination, edit/delete
├── add-student.html            # New student registration form
├── departments.html            # Department management & student counts
├── settings.html               # Admin profile, password change & logout
├── _headers                    # Security headers for Netlify / Cloudflare Pages
├── vercel.json                 # Security headers for Vercel static hosting
├── assets/
│   ├── css/
│   │   ├── style.css           # Design tokens, cards, forms, modals, alerts, login UI
│   │   ├── dashboard.css       # Sidebar, topbar, stat cards, charts, tables
│   │   └── responsive.css      # Tablet & mobile breakpoints
│   ├── js/
│   │   ├── supabase-config.js  # <-- Enter SUPABASE_URL & SUPABASE_PUBLISHABLE_KEY here
│   │   ├── utils.js            # Validation, sanitization, safe DOM builder, error mapping
│   │   ├── auth.js             # Auth guard, profile verification, sign-in/sign-out
│   │   ├── index.js            # Entry redirect controller
│   │   ├── login.js            # Login form controller
│   │   ├── dashboard.js        # Dashboard queries & SVG donut chart
│   │   ├── add-student.js      # Add student form handler
│   │   ├── students.js         # Pagination, search, filter, view/edit/delete modals
│   │   ├── departments.js      # Department CRUD & safe-delete workflow
│   │   └── settings.js         # Profile update & password change handler
│   └── images/
│       └── logo.png            # Official StudentHub logo
├── database/
│   ├── schema.sql              # Tables, constraints, indexes, triggers
│   ├── policies.sql            # RLS policies, is_admin(), least-privilege grants
│   └── seed.sql                # Optional sample departments & students
├── tests/
│   ├── run-tests.mjs           # Node.js unit & static security test suite
│   └── dev-server.mjs          # Zero-dependency local HTTP server for development
├── SECURITY_AUDIT.md           # Baseline & verification security audit register
└── README.md
```

---

## Supabase Free Tier Limits & Considerations

StudentHub is engineered to stay well within the **Supabase Free Tier** (no paid add-ons required):

| Resource | Supabase Free Tier Limit | How StudentHub Optimizes Usage |
| :--- | :--- | :--- |
| **Database Size** | **500 MB** | Compact relational schema; text-only audit summaries |
| **Authentication** | **50,000 MAU** | Single/small team administrator login |
| **Bandwidth / Egress** | **5 GB / month** | Server-side pagination (`10` rows/page), `head: true` count queries, no polling |
| **File Storage** | **1 GB** | Not required (no binary uploads stored in Supabase Storage) |
| **Edge Functions** | **500,000 invocations / month** | Not required; direct PostgREST + RLS |
| **Active Projects** | **2 active projects** per org | Uses 1 project |
| **Realtime** | Limited connections | Disabled / no unnecessary realtime subscriptions |

> **Important Inactivity Pause Policy:**
> Free Tier Supabase projects are **automatically paused after 7 days (1 week) of inactivity**. When paused, login and database queries will fail until you open the Supabase Dashboard and click **Resume project** (paused projects remain restorable for up to 1 year). Also note that automated daily backups and Point-in-Time Recovery (PITR) are not included on the Free Tier—export periodic SQL/CSV backups if storing real institutional records.

---

## Setup Instructions

### Step 1: Create a Free Supabase Project
1. Sign up or log in at [https://supabase.com](https://supabase.com).
2. Click **New Project**, choose your organization, name it `StudentHub`, set a strong database password, select the nearest region, and keep the **Free** plan.
3. Wait 1–2 minutes for the PostgreSQL database to finish provisioning.

### Step 2: Execute the Database SQL Scripts
1. In your Supabase project, open **SQL Editor** in the left sidebar.
2. Open [`database/schema.sql`](database/schema.sql), copy its entire contents, paste into a new SQL query, and click **Run**.
3. Open [`database/policies.sql`](database/policies.sql), copy its entire contents, paste into a new SQL query, and click **Run**.
4. *(Optional for demonstration)* Open [`database/seed.sql`](database/seed.sql), paste, and click **Run** to populate 4 sample departments and 6 sample student records.

### Step 3: Create the First Administrator Account Securely
1. In Supabase Dashboard, go to **Authentication → Sign In / Providers** (or **Authentication → Settings**):
   - Disable **Allow new users to sign up** (public registration must stay disabled).
2. Go to **Authentication → Users → Add user → Create new user**:
   - Enter the administrator's email and a strong password (check **Auto Confirm User** so login works immediately).
3. Promote that user to `admin` in **SQL Editor** (replace `admin@example.com` with your admin email):
   ```sql
   INSERT INTO public.profiles (id, full_name, role)
   SELECT id, COALESCE(raw_user_meta_data ->> 'full_name', 'System Administrator'), 'admin'
   FROM auth.users
   WHERE email = 'admin@example.com'
   ON CONFLICT (id) DO UPDATE
   SET role = 'admin';
   ```

### Step 4: Configure Frontend Credentials
1. In Supabase Dashboard, open **Project Settings → API** (or **API Keys**).
2. Copy your **Project URL** (e.g., `https://xyzcompany.supabase.co`) and your **Publishable / anon key**.
3. Open [`assets/js/supabase-config.js`](assets/js/supabase-config.js) and replace:
   ```js
   var SUPABASE_URL = 'https://YOUR-PROJECT-REF.supabase.co';
   var SUPABASE_PUBLISHABLE_KEY = 'YOUR_PUBLISHABLE_OR_ANON_KEY';
   ```
   > **Security Warning:** Never place your `service_role` or `secret` key in frontend code!

### Step 5: Run Locally
Run the included local Node server from the `StudentHub` directory:
```powershell
node tests/dev-server.mjs
```
Then open [http://127.0.0.1:4173/login.html](http://127.0.0.1:4173/login.html) in your browser.
*(Alternatively, use VS Code **Live Server** or `npx serve .` — avoid opening HTML files directly via `file://`.)*

### Step 6: Deploy to Free Static Hosting (Optional)
StudentHub is pure static HTML/CSS/JS and works on **Vercel**, **Netlify**, **Cloudflare Pages**, or **GitHub Pages**:
- In Supabase Dashboard → **Authentication → URL Configuration**, add your production domain (and `http://127.0.0.1:4173`) to **Site URL** / **Redirect URLs**.
- [`vercel.json`](vercel.json) and [`_headers`](_headers) automatically apply `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, and `Content-Security-Policy` headers on Vercel/Netlify/Cloudflare Pages.

---

## Testing Summary

### Executed Local Tests (Verified)
- **Unit & Static Security Suite (`node --test tests/run-tests.mjs`):** **10/10 passed**
  - Unconfigured Supabase placeholder detection
  - PostgREST `.or()` filter injection sanitization
  - Student form validation (required fields, email format, student ID pattern, DOB bounds, status)
  - Department & password complexity validation
  - Database error translation (`23505`, `23503`, `42501`, `23514`)
  - XSS HTML escaping & static audit confirming zero `innerHTML`, zero inline `<script>` / `onclick`, CSP headers on all 7 HTML files, `auth-pending` gate on all protected pages, and RLS/`search_path`/`ON DELETE RESTRICT` in SQL files.
- **Browser UI & Redirect Verification (`http://127.0.0.1:4173`):**
  - `login.html` rendered cleanly at `1280x800` and `390x844` (no horizontal overflow, logo HTTP 200, zero console/CSP errors, disabled login button while unconfigured).
  - Direct navigation to `dashboard.html` and `students.html` immediately redirected to `login.html` without exposing protected content.

### Live Supabase End-to-End Tests (Pending User Credentials)
Live database CRUD, RLS enforcement against `anon` and non-admin `authenticated` users, and live auth login/logout have **not** been executed because Supabase project credentials are not yet configured. Follow Step 1–4 above and verify the 17 QA scenarios in [`SECURITY_AUDIT.md`](SECURITY_AUDIT.md).
