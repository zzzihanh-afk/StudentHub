# StudentHub — Security Architecture & Audit Report

**Assessment Date:** 2026-11-30  
**Scope:** StudentHub web application (`StudentHub/`) — Static HTML5/CSS3/Vanilla JS frontend + Supabase PostgreSQL & Auth backend design.  
**Important Note:** No live Supabase project credentials were configured in this workspace. Local static, unit, and browser-rendering checks were executed and verified; live Supabase runtime/RLS verification is explicitly marked **PENDING** or **MANUAL VERIFICATION REQUIRED**.

---

## 1. Detected Stack & Data Store Inventory

| Component | Technology / Role | Evidence | Confidence |
| :--- | :--- | :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JS (no bundler) | `*.html`, `assets/css/*.css`, `assets/js/*.js` | Confirmed (source) |
| **Third-Party Library** | `@supabase/supabase-js@2` via jsDelivr CDN | Script tag in all 7 HTML files | Confirmed (loaded HTTP 200 locally) |
| **Primary Database** | Supabase PostgreSQL (`profiles`, `departments`, `students`, `activity_logs`) | `database/schema.sql`, `database/policies.sql` | Designed in SQL (not yet connected live) |
| **Identity Provider** | Supabase Auth (Email + Password JWT) | `assets/js/auth.js`, `assets/js/login.js` | Confirmed (source) |
| **Browser Storage** | `localStorage` (Supabase Auth session token only) | `assets/js/supabase-config.js` (`persistSession: true`) | Confirmed (source) |
| **Static Hosting Config** | Vercel / Netlify / Cloudflare Pages headers + local Node server | `vercel.json`, `_headers`, `tests/dev-server.mjs` | Confirmed (source) |

---

## 2. Security Controls Implemented

1. **Row Level Security (RLS) on Every Table (`database/policies.sql`):**
   - `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` on `profiles`, `departments`, `students`, and `activity_logs`.
   - Anonymous role (`anon`) explicitly revoked from all 4 tables (`REVOKE ALL ... FROM anon, PUBLIC`).
   - All policies scoped `TO authenticated` and gated by `public.is_admin()`.
2. **Database-Backed Authorization & Privilege-Escalation Prevention:**
   - `public.is_admin()` checks `public.profiles` where `id = auth.uid() AND role = 'admin'` using `SECURITY DEFINER SET search_path = public, pg_temp`.
   - `profiles.role` defaults to `'user'` (deny-by-default).
   - Column-level grant restricts authenticated updates to `UPDATE (full_name)` on `profiles`.
   - `prevent_role_escalation()` trigger blocks `role` modifications from non-admin DB roles (`42501`).
   - `profiles_update_own_non_role` policy `WITH CHECK` enforces `role` immutability.
3. **Referential Integrity & Input Constraints (`database/schema.sql`):**
   - `students.department_id` uses `ON DELETE RESTRICT` so departments with students cannot be deleted via UI or API.
   - `CHECK` constraints enforce `student_id` regex (`^[A-Za-z0-9_-]{3,30}$`), email regex, valid `status` (`Active`/`Inactive`), valid `gender`, DOB range, and field lengths.
   - Automatic `updated_at` and trigger-populated `activity_logs` (non-PII summaries).
4. **Frontend XSS, Injection & FOUC Prevention:**
   - Zero `innerHTML`, `outerHTML`, `document.write`, `eval`, or inline `<script>` / `onclick` handlers. All dynamic DOM elements use `textContent` via `StudentHubUtils.el()`.
   - `sanitizeSearchQuery()` strips `,`, `(`, `)`, `*`, `%`, `\` before constructing PostgREST `.or()` filters.
   - Strict `Content-Security-Policy` meta tag (`script-src 'self' https://cdn.jsdelivr.net`, `object-src 'none'`, `base-uri 'self'`) and static hosting headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`).
   - Anti-FOUC `.auth-pending` CSS class hides protected page shells until `requireAdminAuth()` verifies both session and `profiles.role === 'admin'`.

---

## 3. Verification & Audit Register

| Check ID | Category | Description | Status | Evidence / Notes |
| :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | Secrets & Keys | No `service_role`, secret keys, or hardcoded passwords in repo | **PASS** | Verified via `tests/run-tests.mjs` static scan across `assets/js/` and HTML/SQL files |
| **SEC-02** | XSS & CSP | No `innerHTML` sinks or inline scripts; CSP present on all 7 pages | **PASS** | Verified via `tests/run-tests.mjs` + local browser load with 0 console/CSP errors |
| **SEC-03** | Input Validation | Client-side validation & PostgREST filter sanitization | **PASS** | Verified via 8 unit tests in `tests/run-tests.mjs` |
| **SEC-04** | Route Protection | Unauthenticated visits to `dashboard.html` & `students.html` redirect to `login.html` | **PASS** | Verified in live browser against `http://127.0.0.1:4173` |
| **SEC-05** | SQL & RLS Definition | RLS enabled, `anon` revoked, `search_path` locked, `ON DELETE RESTRICT` | **PASS** | Verified in `database/schema.sql` and `database/policies.sql` |
| **SEC-06** | Live RLS Enforcement | Verify `anon` and non-admin JWT cannot read/write `students` or `departments` on live Supabase | **PENDING** | Requires user's live Supabase project URL & key |
| **SEC-07** | Live Auth & CRUD | Verify login, add/edit/delete student, duplicate ID rejection, search/filter, logout on live DB | **PENDING** | Requires user's live Supabase project URL & key |
| **SEC-08** | Auth Signup Lockdown | Disable public signups in Supabase Auth Dashboard | **MANUAL VERIFICATION REQUIRED** | Must be toggled off in Supabase Dashboard → Authentication |
| **SEC-09** | Operator Account MFA | Enable MFA on the Supabase Dashboard admin account | **MANUAL VERIFICATION REQUIRED** | Configured in Supabase organization/account settings |
| **SEC-10** | Backups & Recovery | Automated daily backups / PITR | **NOT APPLICABLE (Free Tier)** | Supabase Free Tier does not include automated daily backups or PITR; perform manual `pg_dump`/exports |

---

## 4. Provider Console Tasks Required Before Production / Demo

1. **Disable Public Signups:** In Supabase Dashboard → **Authentication → Providers / Settings**, disable new user sign-ups so unauthorized users cannot create accounts.
2. **Configure Site & Redirect URLs:** Add your local URL (`http://127.0.0.1:4173`) and any static hosting domain to **Authentication → URL Configuration**.
3. **Create & Promote First Admin:** Create the admin user in **Authentication → Users** and execute the promotion SQL in `database/policies.sql`.
4. **Live RLS Verification (Recommended):** After setup, test in an incognito browser or via `curl` with only the publishable key (no user JWT) against `https://<ref>.supabase.co/rest/v1/students?select=*` — confirm Supabase returns `401`/`403` or `[]` with permission denied.
5. **Prevent Inactivity Pause Before Exam/Demo:** Log in or load the dashboard within 7 days prior to demonstration so the Free Tier project is active and not paused.
