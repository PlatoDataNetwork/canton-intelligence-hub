# CRM access and safety

- Sign-in is `/auth` (`src/auth/`); `access.ts` gates every `/crm` page and `is_crm_member()` (signed in, not anonymous, email confirmed) enforces it in the database. Never grant anon anything on `crm_*` tables or functions.
- `is_crm_admin()`, changes to `crm_team_members`, the emails in it, records with no author or another author, and `/crm/import` are admin-only. `crm_team()` returns names, never emails, and lists only staff and the caller.
- Members can be strangers: render their text as plain text, build links with `links.ts`, and write CSV cells with `cell()` in `export.ts`.
- `next` goes through `safeNext` again where it is used, because the router merges raw address values into a route's search.
- The gate hands over to `/auth` with a fresh page load (`leave.ts`), never a `beforeLoad` redirect: that can leave a blank page, and the older dashboard scripts fail after a client-side exit.
- Every Sign out (header, sidebar, CRM bar) goes through `signOutHere` in `src/auth/account.ts`, so the CRM cache is always cleared and a dropped session is never reported as still signed in.
- The email code screen waits on `EMAIL_HAS_CODE` in `src/auth/AuthPage.tsx`; the built-in sign-in email has a link only.
