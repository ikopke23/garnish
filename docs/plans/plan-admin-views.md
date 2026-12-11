# Plan: Admin views and public user profiles

Add a DB-backed admin role with a CLI, read-only admin metrics and lists, and a
public profile page. Ship it as two stacked-PR chains (larder, then garnish).

- **Date:** 2026-12-11
- **Source PRD:** `prd-admin-views.md` (garnish repo root)
- **Repos:** `../larder` (Go), `garnish` (React)

## Context

**What was explored:** larder's migrations, router and middleware, the db
packages (users, family, recipe, comment, story), cmd/ (cobra), ingest, and the
test helpers. garnish's auth context, API client, routes, NavBar, UserProfile,
RecipeFeed and RecipeDetail, the pagination UI, shadcn components, and the
lint/guardrail tooling.

**Larder patterns the plan follows:**
- **Migrations:** `db/migrations.go:26-67`, a hand-numbered slice. The last
  entry is `{13, "add_recipe_source_external_id", …}` at line 66. Up and down
  functions return `BEGIN; … COMMIT;` SQL (lines 493-511). `db/db.go:16-148`
  (`createTablesSQL`) mirrors the final schema as a safety net and must get the
  new columns too (precedent: db.go:75-84).
- **Router:** built inside `server.Start` (`server/server.go:36-130`), so tests
  can't reach it today. There is no `r.NotFound` override, so unknown routes
  return chi's default `404 page not found\n` (text/plain).
- **Auth helpers:** `jwtMiddleware` (server.go:145-175) returns 401s.
  `tryGetUID` (198-223) is the optional-auth helper.
- **Response helpers:** `writeError` (255-258) always logs at `slog.Error`.
  `writeJSON`, `coalesceSlice`.
- **Paging precedent:** comments (`server/server_comment_handler.go:14-44`,
  `db/comment/comment.go:25-58`) use `?page=`, a separate `COUNT(*)`, and
  `LIMIT/OFFSET`, returning `{items, total, page}`.
- **Recipe visibility SQL:** `db/recipe/recipe.go:280-297`. Public is matched as
  `EXISTS(… family.name = 'Public')`. ListRecipes already batch-loads
  ingredients (`attachIngredients`, 359-387).
- **System user:** `dbusers.GetOrCreateSystemUser` (`db/users/users.go:83`),
  called from `ingest/mealdb.go:47`.
- **Public family:** `dbfamily.GetOrCreatePublicFamily` (`db/family/family.go:102`),
  called at `cmd/root.go:48`, `server_auth_handler.go:67` and `ingest/mealdb.go:51`.
- **CLI:** `cmd/ingest.go`. A parent command has no RunE, and subcommands
  register in `init()`. RunE errors become exit code 1 (`cmd/root.go:18-24`).
  `db.ConnectToDB()` loads `.env`.
- **`/me`:** `handleGetMe` (`server/server_me_handler.go:17-36`) returns a map
  `{uid, username, created_at, token}`.
- **Stats:** `GetUserStats` (`users.go:170-210`) counts all recipes, private
  included. Its last query scans 3 columns into 2 destinations, so
  `most_reviewed_author_*` is always null (a latent bug).
- **Tests:** integration tests against real Postgres. Each package has its own
  `newPool`/`createTestUser` (e.g. `db/recipe/recipe_test.go:15-45`) with
  per-row `t.Cleanup`, and plain `t.Fatalf`. Server tests call handlers directly
  and inject `ctxUID` (`server/username_handlers_test.go:56`). There is no JWT
  test helper and no router-level test.
- **Style:** errors are wrapped as `fmt.Errorf("<action>: %w", err)`. slog uses
  key/value pairs, messages prefixed `"area: "`, errors under `"err"`. DB
  functions take `conn *pgxpool.Pool` and use `context.Background()`. SQL lives in
  `const` blocks at the top of files. Code is gofumpt-formatted. There's no
  `.golangci.yml`. go.mod has **no uuid package**.

**Garnish patterns the plan follows:**
- **Auth:** `AuthContext.tsx` derives `user` (`{uid, username}`) only by parsing
  the JWT (lines 24-31). It never calls `/me`.
- **API client:** `apiFetch` (`src/api/client.ts:3-15`) throws a plain
  `Error("Request failed: <status>")` with no status field. Callers
  string-match (`UserProfile.tsx:353`).
- **Routes:** `ProtectedRoute` (`App.tsx:23-27`) redirects to /login. NotFound
  is a plain component (`pages/NotFound.tsx`).
- **NavBar:** the account dropdown is at `NavBar.tsx:105-113`. The "Admin" item
  goes after the profile item at line 110.
- **UserProfile:** header 65-98, stats strip 100-128, recipes 174-218, stories
  221-260. These are reusable after extraction. Fetch failures are swallowed
  silently (lines 41-60).
- **Feed card:** the whole card is a `<Link>` (`RecipeFeed.tsx:35`), and the
  author handle is at lines 80-89. The recipe detail author is at
  `RecipeDetail.tsx:199`, white on the hero.
- **Pager precedent:** `CommentsSection.tsx:280-290`.
- **No shadcn Table component, and no frontend test framework.** Verification
  is `bun run lint` + `bunx tsc -b` + manual Chrome checks.
- **Guardrails:** `docs/ui-bug-log.md` guardrails 1-11 apply (tokens, no hard-coded
  white, primary not accent, `min-w-0`, wrap names, 390px, real buttons, `""`
  strings, one source, no Bootstrap, dark mode and two themes).

**Style guide note:** `~/repos/STYLEGUIDE.md` (referenced by this skill) doesn't
exist on this machine. The plan follows garnish `STYLEGUIDE.md` (design
tokens), the `docs/ui-bug-log.md` guardrails, and larder's established
conventions above.

## Requirements

All requirements come from `prd-admin-views.md`, with priorities preserved. The
PRD's open questions were resolved on 2026-12-11:

| PRD open question | Resolution | Effect on requirements |
|---|---|---|
| 1. Stats tile vs visibility | **Public only, list + count.** Every viewer sees the same profile: public recipes only, and the recipe-count tile counts public recipes only. | **H5 changes:** the public profile shows public recipes only, for every viewer, including the owner and admins. **H6:** the total counts public only. **H12** is resolved: a public-only count. |
| 2. Family names to admins | Fine to show. Show the recipe *count* per family, never recipe names or links. | F1 stands as written. |
| 3. Page-size cap | 200 maximum, 50 default. | E4/H4 stand. |
| 4. Re-check admin on load | Yes. Test it with a larder handler test (`/me` reflects a grant or revoke immediately, with no new token), plus a manual check in Chrome. No frontend test framework. | C4/G6 + test T-C4. |

**MUST, summarized by area** (see the PRD for the full text):
- **A1-A4:** `is_admin` on users, `is_system` on users and family, a seeding
  migration with a working down migration.
- **B1-B7, B9:** `larder admin grant|revoke|list`, unknown-user errors,
  last-admin protection, idempotent no-ops, logging, and the same DB/env setup
  as the server.
- **C1-C5:** a DB check on every admin request, an identical 404 for anonymous
  users and non-admins, denial logging, `is_admin` on `/me`, GET only.
- **D1-D5:** metrics computed in SQL, filtered by `is_system`, never by names.
  Tiles show 0 on an empty DB.
- **E1-E8:** user list paged (default 50, max 200), with total and paging info,
  system and admin labels, profile links, no PII.
- **F1-F3:** family table with member and recipe counts, system label.
- **G1-G6:** `/admin`, a dropdown item for admins only, NotFound for others,
  loading and error states, guardrails, and handling a mid-session revoke.
- **H1-H10 (H5 as amended):** public `/users/:uid` with header, stats, public
  recipes paged at 50, stories, system label, NotFound for a bad uid, no PII.
- **I1-I3:** author links on feed cards (not nested anchors) and on recipe
  detail.

**SHOULD:** A5 (system flags set at creation), B8 (grant refuses system
accounts), F4 (family table paging), H11 (own-profile link to /profile), and
H12, which is resolved as public-only.

**MAY:** none.

**Out of scope:** the PRD's Non-goals: admin write actions, trends, active-user
tracking, engagement metrics, sortable or searchable lists, showing email, and
SSO changes.

**Added during planning (flagged):**
- **P1:** Fix the `GetUserStats` most-reviewed-author scan bug (3 columns into 2
  destinations), since the stats function is being changed anyway.
- **P2:** `/users/{uid}/stats` and the new `/users/{uid}` return 404, not 500,
  for a malformed or unknown uid (needed for H9).
- **P3:** The public stats variant must not reveal a private favorite recipe's
  name. `favorite_recipe_*` is only filled from public recipes.

## Approach

1. **Larder first, garnish second.** Every API change is additive: new columns
   with defaults, new routes, a new `/me` field. So the current garnish keeps
   working whatever order the larder PRs merge in, and the garnish stack can
   merge any time after the larder stack.
2. **Admin check in middleware, from the DB.** An `adminOnly(next)` wrapper
   reuses `tryGetUID`, then runs `SELECT is_admin FROM users WHERE uid = $1`, and
   on any failure calls `http.NotFound(w, r)`. That produces byte-for-byte the
   same response as chi's unknown route (C2). It uses `http.NotFound`, not
   `writeError`, which would return a JSON 404 that differs from an unknown route
   and would log at Error level.
   - *Alternative rejected:* an `is_admin` JWT claim. The user chose a per-request
     DB check, and a claim would let a revoked admin keep access for up to 72h.
3. **Metrics as one aggregate query per area** using `COUNT(*) FILTER (WHERE …)`.
   System rows are excluded with `NOT is_system`, and the windows are
   `created_at >= now() - interval '7 days'`, all in SQL (D2/D3).
4. **One new db package, `db/admin`,** for the admin read queries, plus
   `SetAdmin` and `ListAdmins` in `db/users`. Admin SQL stays isolated, and the
   existing packages stay focused.
5. **A testable router:** extract `newRouter() http.Handler` from `Start` so
   tests can drive real routes with `httptest` (needed for C2 "same as an
   unknown route" and for T-C4).
6. **The public profile uses a public-only recipe query.** It is a new
   `ListPublicRecipesByAuthor(conn, uid, offset, limit) ([]Recipe, int, error)`
   that reuses the Public-family EXISTS clause and the batch ingredient loader.
   - *Rejected:* reusing the viewer-aware `ListRecipes`. The user chose
     public-only (Q1).
   - `GetUserStats` gains a `publicOnly bool`. `/me/stats` passes false, and
     `/users/{uid}/stats` passes true.
   - The Public family is identified in these queries by `family.is_system`
     (not the name 'Public'). The existing `ListRecipes` keeps its name-based
     check, and changing it is out of scope.
7. **Garnish gets admin status from `/me`.** `AuthProvider` fetches `/me` when
   the token changes (on load and after login) and keeps `user.is_admin` from the
   response. The JWT parse stays for the immediate uid and username.
   - *Rejected:* a JWT claim (see approach 2).
8. **Garnish errors carry a status:** an `ApiError extends Error { status }`
   from `apiFetch`, so pages can turn a 404 into `<NotFound />` without string
   matching. Existing `message.includes('409')` checks keep working because the
   message format is unchanged.
9. **Author link inside the card link:** a `<button type="button">` that calls
   `preventDefault` + `stopPropagation` and then `navigate(...)` (guardrail 7).
   No nested `<a>`.

### Stack layout (stacked PRs via `gh stack`, user requirement)

Each layer is a self-contained, individually tested commit set and gets its
own PR on top of the previous one.

**larder stack** (trunk `main`):

| Layer | Branch | Contents | PRD |
|---|---|---|---|
| L1 | `admin-schema` | Migration 14, `createTablesSQL` mirror, model fields, system flags set at creation | A1-A5 |
| L2 | `admin-cli` | `db/users` admin functions + `larder admin grant\|revoke\|list` | B1-B9 |
| L3 | `admin-api` | `newRouter` extraction, `adminOnly`, `db/admin`, admin endpoints, `is_admin` on `/me` | C1-C5, D1-D3, D5, E1-E5, E8, F1-F2, F4 (API) |
| L4 | `public-profile-api` | `/users/{uid}`, `/users/{uid}/recipes`, public-only stats, P1-P3 | H1-H10 (API), P1-P3 |

**garnish stack** (trunk `main`):

| Layer | Branch | Contents | PRD |
|---|---|---|---|
| G1 | `auth-me-admin` | `ApiError`, `/me` fetch in AuthProvider, `user.is_admin`; move the PRD and plan into `docs/plans/` | C4 (client), G6 prerequisite |
| G2 | `public-profile` | Extract profile components, `/users/:uid` page, Pager, author links | H1-H11, I1-I3 |
| G3 | `admin-page` | `/admin` page, admin guard, NavBar item, `api/admin.ts` | D4, E5-E7, F3-F4, G1-G6 |

## Style guide notes

- **larder:**
  - Error wrapping follows `fmt.Errorf("admin metrics: %w", err)`.
  - slog messages are prefixed `"admin: "`, with key/value attributes and
    errors under `"err"`.
  - SQL goes in `const` blocks. New functions take `conn *pgxpool.Pool`, or
    `dbtx.Querier` where a transaction is passed.
  - gofumpt formatting (`make fmt-check`).
  - Don't use `writeError` for admin denials. It logs at Error level and
    returns JSON, which breaks C2/C3.
- **larder migrations:** append-only, in the positional form
  `{14, "add_admin_and_system_flags", addAdminAndSystemFlagsUp, addAdminAndSystemFlagsDown}`.
- **garnish:**
  - Only theme tokens, which `check-css-vars` enforces.
  - The "admin" badge uses primary, not accent (guardrail 3). The "system"
    label uses muted/outline.
  - Paired foreground tokens, never hard-coded white, except the author link on
    the photo hero (guardrail 2's exception).
  - Flex text children get `min-w-0` (guardrail 4), and names wrap (guardrail 5).
  - Tables at 390px must wrap or show a scroll cue (guardrail 6). Use a stacked
    card layout on mobile instead of a horizontally scrolling table.
  - One source for repeated UI (guardrail 9). The extracted profile components
    are shared by `/profile` and `/users/:uid`.

## Detailed implementation steps

### Step 0: Preconditions (before `gh stack init`)

1. In both repos, `git fetch origin` (SSH works again after `ssh-add`), so
   `main...origin/main` reflects reality.
2. garnish: local `main` has `37c0db0` ("Wrap long recipe names…"), which is
   committed but not pushed. **Ask the user** whether to push it to main first
   (it deploys) or make it the bottom of the garnish stack. The default plan is to
   push it first, so the stack starts from a clean trunk.
3. garnish: `prd-admin-views.md` and `plan-admin-views.md` are untracked. G1
   moves them to `docs/plans/`.
4. `gh stack` is installed (`gh extension install github/gh-stack`). Git 2.54
   meets the 2.36+ requirement.

### larder L1: `admin-schema`

`gh stack init admin-schema` (in `../larder`).

1. **`db/migrations.go`:** append migration 14 after line 66, and add its
   functions after line 511:
   - **Up**, in a transaction:
     - `ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE`
     - same for `users.is_system` and `family.is_system`
     - `UPDATE users SET is_admin = TRUE WHERE username = 'ian-kopke'`
     - `UPDATE users SET is_system = TRUE WHERE username = 'themealdb'`
     - `UPDATE family SET is_system = TRUE WHERE name = 'Public'`
     - An UPDATE that matches no rows is a no-op (A3).
   - **Down:** drop the three columns with `IF EXISTS` (A4).
   - **Comment:** this is the only place usernames and family names appear as
     system markers. It is a one-time seed, so D3 is satisfied.
2. **`db/db.go` `createTablesSQL`:** add the three columns to the `users` and
   `family` definitions (mirror rule, db.go:12-15 and the 75-84 precedent).
3. **`models/user.go`:**
   - Add `IsAdmin bool json:"is_admin"` and `IsSystem bool json:"is_system"` to
     `User`.
   - **`models/family.go`:** add `IsSystem bool json:"is_system"` to `Family`.
4. **`db/users/users.go`:**
   - `GetOrCreateSystemUser` (line 83): insert with `is_system = TRUE`, and on
     the existing-user path run `UPDATE … SET is_system = TRUE` if it's unset (A5).
   - Extend `sqlGetUserByUID` (and its Scan) to select `is_admin` and
     `is_system`.
5. **`db/family/family.go`:** `GetOrCreatePublicFamily` (line 102) inserts with
   `is_system = TRUE` and sets it on the existing row if it's missing (A5). Its
   lookup still matches by name, since this is the seeding path.
6. **Tests:**
   - `db/users/users_test.go`: `GetOrCreateSystemUser` sets `is_system`, and a
     normal `CreateUser` leaves both flags false.
   - `db/family/family_test.go`: `GetOrCreatePublicFamily` marks the family
     system.
7. Verify with `go vet ./... && go test -race ./...`, then commit.

### larder L2: `admin-cli`

`gh stack add admin-cli`.

1. **`db/users/users.go`:** add these, with SQL in the const block:
   - `SetAdmin(conn *pgxpool.Pool, username string, admin bool) (changed bool, err error)`
     runs in a transaction:
     1. Look up the user by `LOWER(username)` → return `ErrUserNotFound`
        (a new exported sentinel) if missing (B4).
     2. If granting and `is_system` → return `ErrSystemUser` (B8).
     3. If revoking an admin: `SELECT count(*) FROM users WHERE is_admin FOR UPDATE`.
        If that is ≤ 1, return `ErrLastAdmin` (B5). The `FOR UPDATE` row locks
        make concurrent revokes safe.
     4. Update only if the value differs. `changed` = false is the no-op case (B6).
   - `ListAdmins(conn) ([]models.User, error)` returns uid, username and
     created_at, ordered by username (B3).
2. **`cmd/admin.go`** (new; pattern from `cmd/ingest.go`):
   - `adminCmd` is the parent command, with subcommands
     `adminGrantCmd` (`Use: "grant <username>"`, `Args: cobra.ExactArgs(1)`),
     `adminRevokeCmd` and `adminListCmd`.
   - Each RunE calls `db.ConnectToDB()` (it loads .env, B9). Should migrations
     run first? `ingest` does, but admin commands shouldn't migrate: the server
     owns migrations. If the columns are missing, a clear error is fine.
   - Each RunE then delegates to a testable function:
     `runAdminGrant(conn *pgxpool.Pool, out io.Writer, username string) error`,
     and likewise `runAdminRevoke` and `runAdminList`.
   - Sentinel errors map to user-facing messages: `user "x" not found`,
     `refusing to revoke the last admin`, `x is a system account`. Returning an
     error makes the exit code 1 (B4/B5).
   - No-op messages ("x is already an admin") return nil (B6).
   - On a change: `slog.Info("admin: granted", "username", u)` (or `"admin: revoked"`).
     slog's default text handler includes a timestamp (B7).
   - Register in `init()`: `adminCmd.AddCommand(...)` and
     `rootCmd.AddCommand(adminCmd)`.
3. **Tests:**
   - `db/users/users_test.go`: `SetAdmin` grant, revoke, unknown user, system
     user, last-admin (seed exactly one admin), no-op, and concurrent revokes of
     the last two admins (exactly one succeeds).
   - `cmd/admin_test.go` (new, needs a `newPool` copy): `runAdminGrant`,
     `runAdminRevoke` and `runAdminList` write the expected output to a
     `bytes.Buffer` and return the expected errors.
   - **Last-admin tests in a shared DB:** the shared DB may already hold admins
     (e.g. `ian-kopke` in prod-like data). Tests that need "only one admin" must
     run in a transaction-scoped setup, or temporarily clear `is_admin` on other
     rows inside a transaction that is rolled back. `SetAdmin` therefore takes a
     `dbtx.Querier`, so tests can pass a `pgx.Tx` and roll it back. See Risks.
4. Verify and commit.

### larder L3: `admin-api`

`gh stack add admin-api`.

1. **`server/server.go`:**
   - Move the router construction (lines 51-126) into
     `func newRouter() http.Handler`.
   - `Start` keeps the env and global setup and calls
     `http.ListenAndServe(":"+port, newRouter())`. No behavior change.
2. **`server/admin.go`** (new):
   - `adminOnly(next http.HandlerFunc) http.HandlerFunc`:
     1. `uid := tryGetUID(r)`. If it's empty: `slog.Warn("admin: access denied", "uid", "anonymous", "path", r.URL.Path, "reason", "unauthenticated")`, then `http.NotFound(w, r)`.
     2. Otherwise `ok, err := dbusers.IsAdmin(conn, uid)` (new: `SELECT is_admin FROM users WHERE uid = $1`, false on no rows). If `err` or `!ok`, log with reason `"not admin"` (or `"lookup failed"` plus `"err"`), then `http.NotFound(w, r)`.
     3. Otherwise put the uid in the context (`ctxUID`) and call `next` (C1-C3).
   - Routes in `newRouter`, all `r.Get` (C5):
     - `/admin/metrics` → `handleAdminMetrics`
     - `/admin/users` → `handleAdminUsers`
     - `/admin/families` → `handleAdminFamilies`
   - `parsePaging(r) (page, pageSize int, err error)` returns defaults page=1,
     size=50. A non-integer, page < 1, size < 1 or size > 200 is an error → 400 via
     `writeError` (E4; logging at Error level is acceptable for a client error
     here, matching existing handlers). A page past the end returns an empty list.
3. **`db/admin/admin.go`** (new package, imported as `dbadmin`):
   - `GetMetrics(conn) (*models.AdminMetrics, error)`, three queries:
     - users:
       ```sql
       SELECT count(*) FILTER (WHERE NOT is_system),
              count(*) FILTER (WHERE NOT is_system AND created_at >= now() - interval '7 days'),
              count(*) FILTER (WHERE NOT is_system AND created_at >= now() - interval '30 days')
       FROM users
       ```
     - recipes: `FROM recipe r JOIN users u ON u.uid = r.author_uid`, with six
       FILTER counts split on `u.is_system`.
     - families: `SELECT count(*) FROM family WHERE NOT is_system`.
   - `ListUsers(conn, offset, limit) ([]models.AdminUser, int, error)`:
     - selects uid, username, created_at, is_admin and is_system,
       `ORDER BY created_at DESC, uid`, with `LIMIT/OFFSET`, plus a `COUNT(*)`.
     - It must not select email or password columns (E8).
   - `ListFamilies(conn, offset, limit) ([]models.AdminFamily, int, error)`:
     - fid, name, created_at, is_system,
       `(SELECT count(*) FROM user_in_family …) AS member_count` and
       `(SELECT count(*) FROM recipe_family …) AS recipe_count`,
       `ORDER BY created_at DESC, fid`, paged (F1/F2/F4).
   - Check `rows.Err()` on every scan loop.
4. **`models/admin.go`** (new):
   - `AdminMetrics` holds nested structs `Users{Total, Last7d, Last30d}`,
     `UserRecipes{…}`, `ImportedRecipes{…}` and `Families{Total}`, with
     snake_case JSON.
   - `AdminUser` and `AdminFamily`.
   - The paged response shape is `{"items": [...], "total": N, "page": P, "page_size": S}`.
     That is consistent across both lists and close to the comments precedent.
5. **`handleGetMe`** (`server_me_handler.go:17-36`): add `"is_admin": user.IsAdmin`
   to both response maps (GET and PATCH) (C4). `/auth/me` stays unchanged.
6. **Tests: `server/admin_test.go`** (new). Tests set `conn = newPool(t)` and
   `jwtSecret = "test-secret"`, and issue tokens with `issueToken`.
   - **T-C2:**
     1. Seed a non-admin and an admin.
     2. Through `httptest.NewServer(newRouter())`, request `GET /admin/metrics`
        anonymously, with a non-admin token, and with an admin token.
     3. Compare the anonymous and non-admin responses (status and body) to
        `GET /definitely-not-a-route`. They must be identical. The admin request
        must return 200.
     4. Repeat for `/admin/users` and `/admin/families`.
   - **T-C4:**
     1. A user with a token calls `/me`, which shows `is_admin=false`.
     2. Grant via `SetAdmin`. The same token's `/me` → true, and
        `/admin/metrics` → 200.
     3. Revoke. The same token → false and 404 (C1/G6/Q4).
   - **Paging:** `?page=0`, `?page_size=500`, `?page=abc` → 400, and
     `?page=9999` → 200 with empty items.
   - **`db/admin/admin_test.go`:**
     - **Metrics:** read the metrics, seed, read again, and assert the
       *differences*. The DB is shared, so absolute counts are unknowable.
     - **Seed:** non-system users with `created_at` = now-3d, now-10d and now-40d
       (explicit `created_at` on INSERT). One system user. User and system
       recipes at those same ages. Two families, plus a system family.
     - Expected deltas:
       - users +3 / +1 / +2
       - user recipes and imported recipes split correctly
       - families +2 (the system family excluded)
       This covers PRD AC5.
     - **Window boundaries:** a row at now-6d23h counts in 7d, and a row at
       now-7d1h doesn't.
     - **ListUsers:** ordering, total, no email field (reflect on the struct's
       JSON), and `is_system`/`is_admin` passthrough.
     - **ListFamilies:** member and recipe counts.
     - **Empty DB (AC6):** can't be asserted on the shared DB. The automated test
       only checks that there's no error and no negative counts. The all-zeros
       case is a manual check on a fresh database (see Risks #2).
7. Verify and commit.

### larder L4: `public-profile-api`

`gh stack add public-profile-api`.

1. **Uid validation:**
   - Add `var uuidRe = regexp.MustCompile("^[0-9a-fA-F]{8}-([0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}$")`
     in `server/server_user_handler.go`, rather than a new dependency.
   - `/users/{uid}` routes return `writeError(w, 404, "user not found")` on a
     mismatch, and also when the user doesn't exist (P2).
2. **New `GET /users/{uid}` → `handleGetUserPublic`:**
   - Returns `models.UserProfilePublic{uid, username, created_at, is_system}`.
     No email (H10).
   - The DB function is `dbusers.GetPublicProfile(conn, uid)`.
3. **New `GET /users/{uid}/recipes?page=&page_size=` → `handleListUserRecipes`:**
   - Calls `dbrecipe.ListPublicRecipesByAuthor(conn, uid, offset, limit) ([]models.Recipe, int, error)`.
   - **SQL:** the `sqlListRecipesSelect`/`From` constants plus
     `WHERE r.author_uid = $1 AND EXISTS(SELECT 1 FROM recipe_family rf JOIN family f ON f.fid = rf.fid WHERE rf.rid = r.rid AND f.is_system)`,
     then `ORDER BY r.created_at DESC, r.rid LIMIT $2 OFFSET $3`, with a matching
     `COUNT(*)`.
   - Call `attachIngredients` for the page.
   - Paged response shape as in L3. Reuse `parsePaging` (H4/H5/H6, amended).
4. **`GetUserStats(conn, uid, publicOnly bool)`:**
   - When `publicOnly` is set, `total_recipes` counts only public recipes
     (Q1/H12), and the favorite recipe is chosen only among public recipes (P3).
   - Fix the most-reviewed scan (P1): drop `cnt` from the SELECT list, or scan
     into a throwaway variable.
   - Update the callers: `/me/stats` passes `false`, and `/users/{uid}/stats`
     passes `true` and gets uid validation (P2).
   - `avg_rating` and `times_cooked` are the user's own activity and stay as
     they are.
5. **Tests:**
   - `db/recipe/recipe_test.go`: `ListPublicRecipesByAuthor`.
     - **Data:** one public and one private recipe, plus a private recipe shared
       with a family.
     - Only the public one is returned, and the total is 1 (AC10, amended).
     - Paging: 3 public recipes with limit 2 gives page 1 = 2 rows and page 2 =
       1 row.
   - `db/users/users_test.go`:
     - `GetUserStats(publicOnly=true)` excludes private recipes from the count
       and the favorite.
     - The `false` variant still counts all of them.
     - The most-reviewed author is now populated.
   - `server/` (router-level):
     - `/users/not-a-uuid` and `/users/<random uuid>` → 404.
     - `/users/{uid}/stats` with a bad uid → 404.
     - `/users/{uid}` JSON has no `email` key.
6. Verify, then run `gh stack submit` for the larder stack (four PRs: L1←main,
   L2←L1, L3←L2, L4←L3).

### garnish G1: `auth-me-admin`

`gh stack init auth-me-admin` (in garnish).

1. Move `prd-admin-views.md` and `plan-admin-views.md` into `docs/plans/`.
2. **`src/api/client.ts`:**
   - Add `export class ApiError extends Error { constructor(public status: number, message: string) }`.
   - `apiFetch` and `apiFetchVoid` throw `new ApiError(res.status, \`Request failed: ${res.status}\`)`.
     The message format is unchanged, so the existing
     `includes('409')` callers keep working.
   - Add a helper `export const isNotFound = (e: unknown) => e instanceof ApiError && e.status === 404`.
3. **`src/api/me.ts`:** add `is_admin: boolean` to `MeUser`.
4. **`src/context/AuthContext.tsx`:**
   - `AuthUser` gains `is_admin: boolean`, defaulting to false from the JWT parse.
   - Add a `useEffect` on `[token]` that calls `getMe(token)` and merges
     `is_admin` into `user`.
   - On a 401, call `logout()`. The token is expired or invalid, which also
     fixes silent stale sessions. On other errors, keep `is_admin = false`.
   - Guard against a stale response: ignore it if the token changed meanwhile.
   - This re-runs on every page load and every login (Q4).
   - Expose `refreshMe()` for the admin page's revoke handling (G6).
5. Verify with `bun run lint && bunx tsc -b`. Manual check: log in, and
   `user.is_admin` reflects the DB. Commit.

### garnish G2: `public-profile`

`gh stack add public-profile`.

1. **Extract from `src/pages/UserProfile.tsx`** into `src/components/profile/`:
   - `ProfileHeader.tsx` (lines 65-98). Props: `name`, `createdAt`, `eyebrow`,
     `badge?`, `actions?`.
   - `StatsStrip.tsx` (100-128). Props: `{ total_recipes, total_times_cooked, avg_rating } | null`
     and `loading`.
   - `RecipeListColumn.tsx` (174-218) and `StoryListColumn.tsx` (221-260). These
     also include the section label and the dashed empty state, and they switch
     raw `<a href>` to `<Link>`.
   - **`src/components/Pager.tsx`:** generalized from
     `CommentsSection.tsx:280-290`. Props: `page`, `totalPages`, `onChange`. It
     renders nothing when `totalPages ≤ 1`.
   - Rewire `UserProfile.tsx` to use the extracted components, with no visual
     change (guardrail 9: one source). Also add an error state there, replacing
     the silent catch (it's touched anyway, and it's a G4-style fix).
2. **`src/api/users.ts`:**
   - Add `PublicProfile`, `Paged<T> { items: T[]; total: number; page: number; page_size: number }`,
     `getUser(uid)` and `getUserRecipes(uid, page = 1, pageSize = 50)`.
   - Rename the duplicate `UserStats` here to `PublicUserStats`. It clashes in
     name with the one in `api/me.ts`.
3. **`src/pages/PublicProfile.tsx`** (new, route `/users/:uid` in `App.tsx`
   before the catch-all, not protected (H1)):
   - **Loading:** one `Promise.all` of `getUser`, `getUserStats` and
     `getUserStories`, plus a separate paged `getUserRecipes`.
   - **Not found:** `isNotFound(e)` → render `<NotFound />` (H9). Other errors →
     an error message (G4-style).
   - **Header:** the eyebrow reads "profile". If `profile.is_system`, show the
     "System account · imported recipes" label (H8). If
     `user?.uid === profile.uid`, show an action link to `/profile` (H11).
   - **Body:** StatsStrip (H3); the recipes column with the Pager, 50 per page
     (H4); the stories column (H7).
   - Page state lives in `useSearchParams` (`?page=`), so the back button works.
4. **Author links:**
   - **Feed card (`RecipeFeed.tsx:80-89`):** replace the `<p>` with a
     `<button type="button" className="... min-w-0 truncate text-left">`.
     - `onClick` calls `e.preventDefault(); e.stopPropagation(); navigate(\`/users/${recipe.author_uid}\`)`.
     - Style: muted color, underline on hover and focus.
     - Keep the truthiness check (guardrail 8). This satisfies I1/I3.
   - **Recipe detail (`RecipeDetail.tsx:199`):** wrap `@{recipe.author_username}`
     in `<Link to={\`/users/${recipe.author_uid}\`} style={{ color: 'white', textDecoration: 'underline' }}>`.
     White is allowed on the photo hero (guardrail 2 exception) (I2).
5. **Verify:**
   - lint and tsc.
   - Chrome:
     - your own profile, another user's profile, and the `themealdb` profile
       (paging through 700+ recipes)
     - a bad uid
     - logged out
     - light and dark mode, two themes, 390px
   - Commit.

### garnish G3: `admin-page`

`gh stack add admin-page`.

1. **`src/api/admin.ts`:** the `AdminMetrics`, `AdminUser` and `AdminFamily`
   types, plus `getAdminMetrics(token)`, `getAdminUsers(token, page, pageSize = 50)`
   and `getAdminFamilies(token, page, pageSize = 50)`.
2. **`src/App.tsx`:**
   - Add `AdminRoute`: if `!user?.is_admin`, render `<NotFound />`. It must not
     redirect (G3).
   - The route is `/admin` → `<AdminRoute><AdminPage/></AdminRoute>`.
   - While `/me` is still loading on first paint, render nothing (or a skeleton)
     rather than flashing NotFound. AuthContext exposes `meLoaded`.
3. **`src/pages/AdminPage.tsx`** (new):
   - **Stat tiles (D4):** three groups.
     1. **Users:** total, 7d, 30d.
     2. **Recipes:** two visually separate sub-groups, "User-created" and
        "Imported", each showing total, 7d and 30d.
     3. **Families:** total.
     - Tiles reuse the `StatsStrip` tile style.
   - **Users list (E5-E7):** paged at 50, with "Page X of Y · N users" and
     Pager controls. Each row shows:
     - the username as a `<Link to=/users/:uid>`
     - the join date
     - an "admin" `Badge` (primary)
     - a "system" `Badge variant="outline"`
   - **Families table (F3/F4):** paged at 50. Columns: name, members, recipes,
     created, plus the "system" label.
   - **Layout:**
     - Desktop: a semantic `<table>` styled with tokens. There's no shadcn
       Table; add `ui/table.tsx` via the shadcn CLI only if it stays small.
     - At 390px (guardrail 6): rows render as stacked cards via
       `max-md:` classes. No horizontal scroll.
   - **Errors:** an `isNotFound(e)` on any call means admin was revoked
     mid-session (G6) → call `refreshMe()` and render `<NotFound />`. Other
     errors → an error message (G4). Loading → skeletons.
   - Page state for each list lives in search params (`?users_page=` and
     `?families_page=`).
4. **`src/components/NavBar.tsx`:** after line 110, add
   `{user?.is_admin && (<DropdownMenuItem asChild><NavLink to="/admin" …>Admin</NavLink></DropdownMenuItem>)}` (G2).
5. **Verify:**
   - lint and tsc.
   - Chrome as admin (local DB: grant `audit_bot` via the CLI) and as a
     non-admin. The non-admin sees no dropdown item, and `/admin` shows NotFound.
   - Revoke while the page is open, then page the list → NotFound.
   - Light and dark mode, two themes, 390px, no console errors.
6. `gh stack submit` for the garnish stack (three PRs).

### Rollout

1. Review, then `gh stack merge` the **larder** stack (atomic). The OKD webhook
   builds larder once. Migration 14 runs on startup and seeds `ian-kopke`.
2. Verify in production:
   - `oc exec deploy/larder -- larder admin list` shows `ian-kopke`.
   - `curl https://garnish.kopke.pl/api/admin/metrics` without a token returns
     a 404 identical to an unknown route.
3. `gh stack merge` the **garnish** stack. The webhook builds garnish.
4. Ian logs in on production and checks: the Admin link, the metrics, paging,
   profile links, and the author links.
5. Run `gh stack sync --prune` in both repos.
- **Rollback:**
  - Garnish: revert the merge commit.
  - Larder: revert the merge commit. Migration 14's columns are harmless if
    left in place. To remove them, run the down migration explicitly. That
    isn't part of the normal deploy.

## Testing strategy

**Larder:**
- DB integration tests in each package's `_test.go`, using the
  `newPool`/`createTestUser`/`t.Cleanup` pattern.
- Router-level tests via `httptest.NewServer(newRouter())`.
- CLI tests via the `runAdmin*` functions.
- Run everything with `go test -race -count=1 ./...` and `go vet ./...`.

**Garnish:**
- `bun run lint` (ESLint + check-css-vars) and `bunx tsc -b`.
- The manual Chrome matrix: light and dark mode, two themes, 1280px and 390px,
  logged out, non-admin and admin, console clean.

| PRD acceptance criterion | Test |
|---|---|
| AC1: migration seeds admin and system flags | L1 tests (system flags at creation) + production check `larder admin list` |
| AC2/3: anonymous and non-admin get the same 404 + denial log | L3 T-C2 (router-level comparison with an unknown route). The log line is checked manually in test output |
| AC4: dropdown only for admins | G3 manual check, admin vs non-admin |
| AC5: metric counts exact | L3 `db/admin` delta test with windowed seeds |
| AC6: empty DB → zeros | Manual: run larder against a fresh local database (`createdb larder_empty`) and GET `/admin/metrics` |
| AC7: 120 users → 50/50/20 paging | L3 `ListUsers` test seeds 120 users with distinct `created_at` and checks pages 1-3 + total (offset relative to the newest rows; see Risks) |
| AC8: last-admin revoke refused | L2 `SetAdmin` + `runAdminRevoke` tests in a rolled-back transaction |
| AC9: unknown user grant fails | L2 test |
| AC10 (amended): profile shows public only | L4 `ListPublicRecipesByAuthor` + `GetUserStats(publicOnly)` tests |
| AC11: themealdb profile labeled and paged | G2 manual check |
| AC12: author handle opens the profile, not the recipe | G2 manual check (click the feed card handle) |
| AC13: bad or unknown uid → NotFound | L4 router tests (404) + G2 manual check |
| AC14: UI matrix | G2/G3 manual Chrome checks |
| AC15: lint, tsc, vet, tests | Each layer's verify step |
| Q4: `/me` reflects grant/revoke with the same token | L3 T-C4 |

**Edge cases to cover:**
- Paging bounds (0, negative, non-numeric, over 200, past the end).
- Window boundaries (just inside and just outside 7d/30d).
- Concurrent last-admin revokes.
- A system user being granted admin.
- Usernames that differ only in case passed to the CLI (`LOWER` match).
- A malformed uid.
- A profile with zero recipes or stories.
- A feed card where `author_username` is `""` (guardrail 8).

## Risks and open questions

1. **Shared test database.** Tests run against `larder_test`, which also holds
   dev data.
   - Absolute counts (metrics, user totals, "only one admin") are unreliable.
   - Mitigations:
     - delta-based metric assertions
     - last-admin tests inside a rolled-back transaction (so `SetAdmin` takes
       `dbtx.Querier`)
     - the 120-user paging test asserts on the rows it seeded, which are newest
       by `created_at`, at offsets 0/50/100
   - If parallel test packages race on global counts, use `t.Parallel()`
     sparingly. The existing tests don't use it.
2. **AC6 (empty DB)** isn't automatable against the shared DB, so it is planned
   as a manual check on a fresh database. If the user wants it automated, that
   needs a per-test database (e.g. `CREATE DATABASE` per run). That would be new
   infrastructure.
3. **`newRouter` extraction** touches `Start`, which every route depends on. It
   is a mechanical move, but confirm that `jwtSecret`, `frontendBaseURL` and the
   other globals are still set before the router serves requests. They are set
   in `Start` before `newRouter()` is called, as long as the call order is kept.
4. **The production username is assumed to be exactly `ian-kopke`.** The
   migration matches `username = 'ian-kopke'` (usernames are stored lowercased).
   If production differs, nobody is seeded as admin, but
   `larder admin grant <name>` recovers from that. Verify with
   `larder admin list` right after deploy.
5. **Merging stacks to main auto-deploys** via the OKD webhooks.
   `gh stack merge` is atomic, so there's one build per repo, but each merge is a
   production deploy. Merge larder before garnish (garnish G1 needs `is_admin`
   from `/me`; it degrades to `false` against an old larder, so it isn't
   breaking).
6. **Unpushed `37c0db0` on garnish main** must be resolved before
   `gh stack init`, as in Step 0.
7. **`ListRecipes` keeps its name-based Public check** while new queries use
   `family.is_system`. The two are consistent once migration 14 runs.
   Converging them is a possible follow-up, out of scope here.
8. **`/users/{uid}/comments`** (existing, public) still lists comments on
   private recipes. It isn't used by the new profile page and is noted as a
   possible follow-up. It's out of scope.
