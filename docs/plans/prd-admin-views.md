# PRD: Admin views and public user profiles

- **Date:** 2026-12-11
- **Status:** Draft
- **Repos:** `larder` (Go API + Postgres), `garnish` (React frontend)
- **Related:** none (follows the 2026-12-10 UI audit, `docs/ui-bug-log.md`)

## Problem statement

The site owner (`ian-kopke`) has no way to see who uses garnish or how much it
is used without querying the production database by hand over the VPN. There is
no notion of an administrator, so there is nowhere to put such a view safely.
Separately, users cannot view anyone else's profile: `/profile` only shows your
own, so an admin user list has nothing to link to.

## Goals

1. Mark specific accounts as administrators, starting with `ian-kopke`.
2. Give administrators a small, read-only admin page with a paged user list and
   headline usage numbers: users, recipes (user-created vs imported) and families.
3. Add a public profile page for any user, reachable from the admin list and
   from author handles across the site.
4. Keep admin data invisible to non-admins: no link, no data, and the admin URL
   looks like any unknown page.

## Non-goals (out of scope)

- Any write action in the admin UI (deleting users, resetting passwords,
  editing content, granting admin). Admin is granted only from the CLI.
- Trend charts or time series. Current numbers only.
- Tracking logins or "active users". No login or activity timestamps exist and
  none are added here.
- Engagement metrics (stories, comments, photos, ratings, "I cooked this").
- Sortable columns or search in the admin user list.
- Showing email addresses or other personal data anywhere new.
- Admins getting extra visibility on public profile pages.
- SSO-specific behavior (CSH SSO login is currently disabled).

## Definitions

- **Admin:** a user whose `users.is_admin` is true.
- **System account:** a user whose `users.is_system` is true. Initially only
  `themealdb`, the owner of bulk-imported recipes.
- **System family:** a family whose `family.is_system` is true. Initially only
  `Public`, the family that makes a recipe public.
- **Imported recipe:** a recipe authored by a system account. **User-created
  recipe:** any other recipe.
- **Last 7 days / last 30 days:** a rolling window ending at the moment of the
  request (`now − 7×24h`, `now − 30×24h`), based on `created_at`.

## Functional requirements

### A. Data model

- **A1 MUST:** Add a boolean `is_admin` to users, non-null, default false.
- **A2 MUST:** Add a boolean `is_system` to users and to families, non-null,
  default false.
- **A3 MUST:** One new append-only migration adds the columns and sets
  `is_admin = true` for username `ian-kopke`, `is_system = true` for username
  `themealdb`, and `is_system = true` for the family named `Public`. If any of
  those rows doesn't exist, the migration still succeeds.
- **A4 MUST:** The migration has a working down migration that drops the three
  columns.
- **A5 SHOULD:** Anything that creates the `themealdb` user or the `Public`
  family (the ingest system-user setup and the startup Public-family seeding)
  marks it `is_system = true`, so a fresh database ends up in the same state.
  *(Added during refinement.)*

### B. Granting admin (CLI)

- **B1 MUST:** `larder admin grant <username>` sets `is_admin = true` for that
  user.
- **B2 MUST:** `larder admin revoke <username>` sets `is_admin = false`.
- **B3 MUST:** `larder admin list` prints each admin's username and join date.
- **B4 MUST:** For an unknown username, grant and revoke exit non-zero with a
  clear "user not found" message and change nothing.
- **B5 MUST:** `revoke` refuses to remove the last remaining admin. It exits
  non-zero, explains why, and changes nothing.
- **B6 MUST:** Granting an existing admin, or revoking a non-admin, succeeds and
  says so. It doesn't count as an error.
- **B7 MUST:** Every successful grant and revoke writes a structured log line
  with the action, the username and a timestamp.
- **B8 SHOULD:** `grant` refuses system accounts (`is_system`). *(Added during
  refinement.)*
- **B9 MUST:** The CLI uses the same `DATABASE_URL` and `.env` loading as the
  server, so it can be run in the production pod with `oc exec`.

### C. Admin authorization (API)

- **C1 MUST:** Admin endpoints decide admin status by reading `users.is_admin`
  from the database on every request. Admin status is never taken from the JWT.
  Revoking admin takes effect on the next request.
- **C2 MUST:** A request to any admin endpoint without a valid token, or from a
  non-admin, gets the same 404 response an unknown route gets. The response
  must not reveal that the endpoint exists.
- **C3 MUST:** Each refused request to an admin endpoint writes a structured log
  line with the caller's uid (or "anonymous"), the path and the reason
  (unauthenticated / not admin). Successful admin requests are not logged
  beyond the existing request logger.
- **C4 MUST:** The current user's admin status is available to the frontend:
  `GET /me` (or `/auth/me`) includes an `is_admin` boolean. It is false for
  everyone else and never leaks other users' admin status.
- **C5 MUST:** Every admin endpoint is read-only (GET).

### D. Admin metrics (API + page)

- **D1 MUST:** The admin API returns, in one response:
  - users: total, new in last 7 days, new in last 30 days. System accounts are
    excluded.
  - user-created recipes: total, last 7 days, last 30 days.
  - imported recipes: total, last 7 days, last 30 days.
  - families: total. System families are excluded.
- **D2 MUST:** The database does all counting and all system-row exclusion,
  using the `is_system` flags. The API returns finished numbers, and the
  frontend never filters or recounts rows. *(User requirement.)*
- **D3 MUST:** No usernames or family names appear in SQL as system markers.
  System rows are identified only by `is_system`.
- **D4 MUST:** The admin page shows the D1 numbers as labeled stat tiles, with
  user-created and imported recipes as visually separate groups.
- **D5 MUST:** With zero data (a fresh database, no user recipes, no families),
  every tile shows `0` and nothing errors.

### E. Admin user list

- **E1 MUST:** The admin API returns users ordered by join date, newest first,
  paged with a default page size of **50**.
- **E2 MUST:** Each row contains: uid, username, join date, `is_admin` and
  `is_system`.
- **E3 MUST:** The response includes the total user count and enough paging
  information (page and page size, or offset and limit) for the UI to show
  "page X of Y" and enable or disable next and previous.
- **E4 MUST:** Out-of-range paging (a page past the end, a negative or zero
  page, or a page size of 0 or above a server maximum of 200) returns a clear
  400 or an empty page, never a 500.
- **E5 MUST:** System accounts are included in the list, with a visible
  "system" label. Admins have a visible "admin" badge.
- **E6 MUST:** Each username links to that user's public profile
  (`/users/:uid`).
- **E7 MUST:** The admin page has next and previous controls and shows the
  current page and the total.
- **E8 MUST NOT:** Show emails, password data, or any field beyond E2.

### F. Admin family table

- **F1 MUST:** The admin API returns every family with: name, member count,
  recipe count, creation date and `is_system`. It is ordered by creation date,
  newest first.
- **F2 MUST:** Member and recipe counts are computed in SQL (see D2).
- **F3 MUST:** The admin page shows the family total (excluding system
  families) and a table of the F1 rows. The system `Public` family appears with
  a "system" label.
- **F4 SHOULD:** If there are more than 50 families, this table pages the same
  way as the user list.

### G. Admin page (frontend)

- **G1 MUST:** The page lives at `/admin`.
- **G2 MUST:** An "Admin" item appears in the account dropdown only when the
  signed-in user's `is_admin` is true.
- **G3 MUST:** Non-admins and logged-out visitors who open `/admin` see the
  standard Not Found page. It should look like any unknown URL, not a "no
  access" message.
- **G4 MUST:** Loading and error states exist. An API failure shows an error
  message, not a blank page.
- **G5 MUST:** The page follows `docs/ui-bug-log.md` guardrails: only theme
  tokens, light and dark mode, all four themes, and a usable layout at 390px wide.
- **G6 MUST:** If admin is revoked while the page is open, the next API call
  returns 404, and the page shows Not Found or the error state. It does not show
  stale data as if nothing happened.

### H. Public profile page

- **H1 MUST:** New route `/users/:uid`, viewable by anyone, signed in or not.
- **H2 MUST:** The header shows avatar, username and join date, in the same
  style as `/profile` but without "Edit profile".
- **H3 MUST:** It shows stat tiles from the existing `/users/{uid}/stats`
  endpoint: recipes, times cooked and average rating.
- **H4 MUST:** It lists the user's recipes, newest first, paged at **50** per
  page by default.
- **H5 MUST:** The recipe list uses the same visibility rules as the feed:
  - logged-out viewers see only public recipes.
  - signed-in viewers see public recipes plus private recipes shared with a
    family they belong to.
  - viewing your own profile shows all of your recipes.
  - admins get no extra visibility.
  These rules are applied in SQL.
- **H6 MUST:** The recipe count in H4's paging reflects only recipes the viewer
  can see.
- **H7 MUST:** It lists the user's stories, from the existing
  `/users/{uid}/stories` endpoint.
- **H8 MUST:** System accounts show a "System account · imported recipes" label.
- **H9 MUST:** An unknown or malformed uid shows the Not Found page.
- **H10 MUST:** No email or other private field is returned or shown.
- **H11 SHOULD:** Visiting your own `/users/:uid` shows a link to `/profile`
  (where editing happens). *(Added during refinement.)*
- **H12 SHOULD:** The H3 stats tile "recipes" counts only what the viewer can
  see, consistent with H5, or it is labeled clearly if it counts all recipes.
  *(Added during refinement. The existing stats endpoint counts every recipe the
  user wrote, including private ones. See Open questions.)*

### I. Author links

- **I1 MUST:** The `@author` handle on feed cards links to `/users/:uid`.
- **I2 MUST:** The author handle on the recipe detail page links to
  `/users/:uid`.
- **I3 MUST:** Clicking the author link on a feed card opens the profile, not
  the recipe. The card itself is a link, so the handle must not be a nested
  anchor (invalid HTML).

## Non-functional requirements

- **Security:**
  - Admin endpoints enforce C1 and C2 on the server. Hiding the UI link (G2) is
    convenience only.
  - No new endpoint returns email, password hash or salt.
  - Paging parameters are validated (E4), and all SQL is parameterized.
- **Performance:**
  - Each admin endpoint responds in under 300 ms at the current scale (~800
    recipes, under 100 users, under 50 families) on the OKD deployment.
  - Counts are single aggregate queries, not one query per row.
  - The profile recipe list fetches one page, not the user's whole catalog.
- **Reliability:** Migrations are append-only (never edit existing entries) and
  reversible (A4). Deploying the new larder before the new garnish must not
  break the live site.
- **Observability:** C3 denial logs and B7 grant/revoke logs use the existing
  `slog` structured format.
- **Consistency:** Users and recipes use rolling windows in UTC (server time).
  No timezone conversion.

## User workflows

### W1: Bootstrap the first admin
1. Deploy larder with the new migration.
2. The migration marks `ian-kopke` as admin, and `themealdb` and `Public` as
   system.
3. Ian signs in (or refreshes) and sees "Admin" in the account dropdown.

### W2: Grant a new admin
1. Operator runs `oc exec deploy/larder -- larder admin grant <username>`.
2. The CLI prints success and logs the grant.
3. The new admin refreshes garnish and the Admin link appears.
4. Error path: the username is misspelled → "user not found", non-zero exit,
   nothing changed.

### W3: Revoke an admin
1. Operator runs `larder admin revoke <username>`.
2. The user's next admin API request returns 404, and their dropdown no longer
   shows Admin after `/me` reloads.
3. Error path: they're the last admin → refused, explanation printed,
   nothing changed.

### W4: Admin reviews usage
1. Admin opens Account menu → Admin.
2. The page loads the stat tiles (users, user-created recipes, imported recipes,
   families), the user list (page 1 of N, 50 rows) and the family table.
3. Admin pages through users with next and previous.
4. Admin clicks a username, and that user's public profile opens.

### W5: Non-admin tries /admin
1. A signed-in non-admin types `/admin`.
2. They see the standard Not Found page, and the server logs the refused API
   request.

### W6: Viewing a profile from a recipe
1. A visitor clicks `@ian-kopke` on a feed card.
2. `/users/<uid>` opens with header, stats, recipes they're allowed to see, and
   stories.
3. Error path: the uid doesn't exist → Not Found page.

## Integration points

- **larder DB:** the `users` and `family` tables get new columns, through one
  new migration in `db/migrations.go`.
- **larder CLI:** a new `admin` cobra command group next to `ingest`.
- **larder ingest:** system-user creation marks `is_system` (A5).
- **larder startup:** `Public` family seeding marks `is_system` (A5).
- **larder API:**
  - new read-only admin endpoints for metrics, users and families.
  - `/me` (or `/auth/me`) gains `is_admin`.
  - a new or extended endpoint for a user's visible recipes, paged.
  - existing `/users/{uid}/stats` and `/users/{uid}/stories` are reused.
- **garnish:**
  - new `/admin` and `/users/:uid` routes.
  - an account-dropdown item.
  - author links on `RecipeFeed` cards and `RecipeDetail`.
  - new API client functions in `src/api/`.
- **OKD:** both apps deploy through the existing GitHub-webhook builds in
  project `recipe-app`. The CLI runs via `oc exec deploy/larder`.

## Acceptance criteria

1. Given the migration has run on production data, when Ian runs `larder admin
   list`, then `ian-kopke` is listed. `themealdb` and `Public` have
   `is_system = true`.
2. Given a non-admin's valid token, when it calls any admin endpoint, then the
   response is the same 404 as an unknown route, and a denial log line is
   written.
3. Given no token, when an admin endpoint is called, then the response is that
   same 404.
4. Given Ian is signed in, when he opens the account dropdown, then "Admin" is
   shown. For a non-admin it isn't.
5. Given a seeded test database with:
   - users created 3, 10 and 40 days ago,
   - one system user,
   - user recipes and imported recipes at those same ages,
   - two families plus the system `Public` family,
   when the metrics endpoint is called, then every count matches the seed
   exactly (system rows excluded where D1 says), checked by DB tests.
6. Given an empty database (only migrations run), when the metrics endpoint is
   called, then every number is 0.
7. Given 120 users, when the admin page loads, then page 1 shows the 50 newest,
   and "next" reaches page 3 with 20 users, where "next" is disabled.
8. Given `larder admin revoke` on the only admin, then it exits non-zero, and
   that user is still an admin.
9. Given `larder admin grant nosuchuser`, then it exits non-zero with "user not
   found".
10. Given a private recipe shared only with family F, when a signed-in user
    outside F views the author's `/users/:uid`, then that recipe isn't listed and
    isn't in the paging total. A member of F sees it, and a logged-out visitor
    sees only public recipes.
11. Given the `themealdb` profile, when it is opened, then the "System account"
    label shows, and the recipes page 50 at a time.
12. Given a feed card, when the `@author` handle is clicked, then the author's
    profile opens, not the recipe.
13. Given `/users/not-a-uuid` or an unknown uid, then the Not Found page shows.
14. The admin page and profile page are checked in Chrome: light and dark mode,
    at least two themes, at desktop width and at 390px wide, with no console
    errors.
15. `bun run lint` and `bunx tsc -b` pass in garnish, and `go vet ./...` and
    `go test -race ./...` pass in larder.

**Required tests (user-selected):** DB tests for every metric and list query
(including system-row exclusion and window boundaries), and CLI tests for
grant, revoke, list, unknown user and last-admin protection. **Added during
refinement:** a handler test that admin routes return 404 for anonymous users
and non-admins and 200 for admins (C2 is the security boundary, so it should
have a test even though it wasn't selected).

## Open questions

1. **Stats tile vs visibility (H12):** the existing `/users/{uid}/stats` counts
   every recipe the user wrote, private ones included. On a public profile that
   reveals how many private recipes someone has. Should the endpoint become
   viewer-aware, or should the tile be relabeled?
2. **Family names (F1):** family names are private to members today. Showing
   them to admins is the intent, but confirm that's acceptable for the other
   users on the site.
3. **Server page-size cap:** E4 assumes a maximum of 200 per page. Confirm, or
   pick another number.
4. **Login form token:** `/me` gains `is_admin`. Confirm garnish should re-fetch
   it on page load rather than only at login, so a revoke shows up without
   logging out (assumed yes, per G6 and W3).
5. **Who else might be admin:** only `ian-kopke` initially. No decision is
   needed now, but the CLI makes adding others an ops task, not a code change.
