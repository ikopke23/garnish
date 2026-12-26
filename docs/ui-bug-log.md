# UI bug log

Bugs found while auditing the running site, what caused each one, and what now
stops it from coming back. Add an entry whenever a UI bug gets fixed. The
**Guard** column matters most: prefer a lint check or a structural change over
"be careful next time".

Audit method: run larder and garnish locally, then walk every page in Chrome in
light and dark mode, across themes, at desktop width and at 390px wide, with the
console open.

## 2026-12-10 audit

| # | Bug | Root cause | Fix | Guard |
|---|-----|-----------|-----|-------|
| 1 | Import page: the selected tab's text was white on an invisible background. Muted text, borders, toasts and accent colors on 10 files were off in the same way. | The `--g-*` tokens from `STYLEGUIDE.md` were used 118 times but never declared in `src/index.css`. An undefined `var()` fails silently. | Declared every `--g-*` token in `src/index.css` as an alias of each theme's hex tokens. | `scripts/check-css-vars.mjs` (part of `lint`) fails on any `var(--x)` with no definition. |
| 2 | Feed: the ingredient search box was squeezed to a tiny square at the right. | The shadcn `Input` is `w-full`, so in a flex row its starting width was 100% of the row, leaving `flex-1` (starting width 0) nothing. | `md:flex-1 md:min-w-0` on both fields. | Rule below: never put a bare `Input` as a flex sibling. |
| 3 | Import page: the active tab used `--g-accent` (pure red) with hard-coded `#fff` text. | Accent is reserved for stories and destructive actions, and `#fff` has poor contrast on the dark themes' light primaries. | `--g-primary` background with `hsl(var(--primary-foreground))` text. | Rule below on paired foreground tokens. |
| 4 | Family modal: the Remove member, Leave and Delete family buttons had white text on light accents in the dark themes (e.g. rose dark `#FF7FA3`). | Inline `background: var(--g-accent); color: #fff`. | `variant="destructive"` on the shadcn Button. | Same rule. |
| 5 | Recipe detail: the story banner's overlap margin was ignored. | `marginTop: '-8cpx'` (typo for `-8px`) is invalid CSS, so the browser dropped it. | `'-8px'`. | `check-css-vars.mjs` flags inline lengths with unknown units. |
| 6 | Recipe detail: the Ingredients header was crushed in the 300px column, with "0 / 5" wrapping onto two lines. | Heading, progress bar, select and number input forced onto one row. | The header row wraps (`flex-wrap`), and `ProgressMini` uses `nowrap`. | — |
| 7 | Recipe detail (mobile): the stats strip showed only Prep, Cook and Serves. Kcal, protein, carbs and fat looked missing. | `overflow-x-auto` with 100px cells and no scroll cue. | 4-column grid on mobile, 7 on desktop. | — |
| 8 | Recipe detail: the hero showed prep time but never cook time. | Missing field. | Added `Nm cook`. | — |
| 9 | Recipe detail: a raw, unlabeled "Choose File" input. | A plain `<input type=file>`. | Labeled "Add a photo" and switched to the shadcn `Input`. | — |
| 10 | Star rating could not be used from the keyboard and had no accessible name. Empty stars looked nearly filled. | `<span onClick>` elements and a leftover Bootstrap `d-flex` class (no effect under Tailwind). | Real `<button>`s with `aria-label`/`aria-pressed`, `flex`, and lower opacity on empty stars. | Rule below: clickable elements must be buttons or links. |
| 11 | Mobile nav had no Import link. | The desktop and mobile link lists were two hand-maintained copies. | Both rows render from one `AUTHED_LINKS` array. | Structural: there's only one list now. |
| 12 | Feed card showed a bare `@` with no author. | `GET /recipes` returns `author_username: ""`, and `??` only falls back on null/undefined. | Hide the line when the username is empty. | Rule below on `??` with API strings. |
| 13 | Dark themes: native checkboxes, file pickers, number spinners and `<select>` menus stayed light. | No `color-scheme: dark`. | `color-scheme: dark` on `:root.dark`, and `accent-color: var(--g-primary)`. | — |
| 14 | One render error blanked the whole app, nav included. | No error boundary. | `ErrorBoundary` in `PageContainer`, keyed by route. | — |
| 15 | The 404 page was an unstyled `<h1>` in the top-left corner. | Placeholder never finished. | Styled page with a link back to the feed. | — |

## 2026-12-11

| # | Bug | Root cause | Fix | Guard |
|---|-----|-----------|-----|-------|
| 16 | Feed: recipe names over ~18 characters ran off the card with no ellipsis ("Marry Me Chicken G"), and ingredient lists were clipped on the right. | The card's text column was `flex-1` without `min-w-0`, so it grew to fit its longest line and the card's `overflow-hidden` cut it off. `truncate` can't work in a column that never shrinks. | `min-w-0` on the column. Names wrap at word boundaries with `text-wrap: balance`, capped at 3 lines. Profile names also wrap. The cook-mode bar truncates, because its height is fixed. | Guardrail 4 below, now covering any flex child that holds text. |
| 17 | Feed card: the author handle was a `<button>` inside the card's `<Link>`, which is invalid HTML (interactive content inside `<a>`). | The whole card was one link, so a second target could only be faked with `preventDefault` + `navigate`. | Stretched-link card: the root is a `relative` div, the recipe name's `<Link>` covers it with an `after:absolute after:inset-0` overlay (focus ring drawn on the overlay), and the author `<Link>` sits above it with `relative z-10`. | Guardrail 7 below, now covering nested links. |
| 18 | Public profile: a failed page-2 load still showed page 1's recipes under "2 / n", a new uid's failed load sat next to the previous user's profile, and a `?page=` past the end showed an empty list with no Pager to get back. | Each load kept the previous result in state until the new one arrived. `Pager` hid itself whenever `totalPages <= 1`. | Clear the profile/stats/stories and recipes at the start of each load. Replace an out-of-range `?page=` with the last real page. `Pager` also renders when `page` is past the end, and Previous goes to the last real page. | — |
| 19 | Admin page: a failed page-2 load showed page 1's rows under "Page 2 of n", an out-of-range `?users_page=`/`?families_page=` showed an empty list, any 404 (even a transient one) swapped the page for NotFound until remount, a transient `/me` failure on refresh demoted an admin, and the users list said "N users" while the Users tile (which excludes system accounts) showed a smaller number. | Results were kept in state until the next one arrived. A 404 set a sticky local `revoked` flag. `checkMe` defaulted `is_admin` to false on any non-401 failure. | Each list result is tagged with the fetcher and attempt that produced it and only shown while still current. Out-of-range pages are replaced with the last real page (`replace: true`, other param kept). A 404 awaits `refreshMe()`; NotFound comes from the live `user.is_admin`, otherwise the error shows with a Retry button. `checkMe` keeps the last known `is_admin` for an unchanged token on non-401 failures. The list headline reads "N accounts (including system)". | Structural: stale results can't render because they no longer match the current fetcher. |

### Backend issues found and fixed in larder

| Bug | Root cause | Fix | Guard |
|-----|-----------|-----|-------|
| `GET /recipes` returned `author_username: ""` and `ingredients: null`, so feed cards had no author, no ingredient summary and no "n/m ingredients" badge. | The list query never joined `users` or loaded ingredients (only the detail endpoint did). | Join `users` in the list query, then load every listed recipe's ingredients in one batch query. | `TestListRecipesIncludesAuthorAndIngredients` (both plain and ingredient-search lists). |
| Text import dropped ingredients with no quantity ("fresh basil", "Salt and pepper, to taste"). | `parseIngredientLine` requires a leading quantity. | Inside an Ingredients block, after the first ingredient, short quantity-less lines become name-only ingredients. Notes (`*optional*`, `Note: …`, sentences, long lines) are still skipped. A bare line at the very top of a list ("Crust" vs "Olive oil") stays ambiguous and is still dropped. | `TestParseIngredients_Unquantified`. |

### Noted, not changed

- In the recipe form, the section `<select>` on each ingredient row sizes itself
  to its label, so rows in different sections don't line up.
- React Router v7 future-flag warnings in the console.

## 2026-12-25

| # | Bug | Root cause | Fix | Guard |
|---|-----|-----------|-----|-------|
| 20 | A recipe shared only with a family was unopenable: the feed listed it, but clicking through showed "Recipe not found" — for members of the family *and* for the author. Its edit page said "Failed to load recipe" for the same reason. | `getRecipe()` in `src/api/recipes.ts` took no token and called `apiFetch` without one, so `GET /recipes/:rid` went out with no `Authorization` header. The route is deliberately unauthenticated at the router (public recipes must work signed out) and reads the header itself via `tryGetUID`, so a request without it is anonymous and correctly answers 404 for anything not shared with the Public family. `GET /recipes` (the feed) did pass the token, which is why the recipe was listed but not openable. | `getRecipe(rid, token)` now takes the token and passes it on. `RecipeDetail` and `RecipeForm` pass theirs, with `token` in the effect deps so signing in or out refetches, and `RecipeDetail` clears a stale error first. | Structural: the token is a required parameter, so a call site that omits it fails `tsc`. Backend: `TestGetRecipe_FamilyOnlyVisibility` in larder pins 404/404/200/200 for anonymous, non-member, family member and author. |
| 21 | Editing a family-only recipe silently un-shared it: after any save, the family could no longer see it, and the author's own visibility checkboxes came back empty. | `PUT /recipes/:rid` replaces the recipe's whole family list from `family_ids` in the body, but `GET /recipes/:rid` never returned which families a recipe was shared with, so the edit form started with no boxes ticked and sent `family_ids: []`. | `GET /recipes/:rid` now returns `family_ids` (non-system families only; Public is still reported through `is_public`), and `RecipeForm` seeds `selectedFamilyIDs` from it. | `TestUpdateRecipe_RoundTripKeepsFamilySharing` in larder loads a recipe, saves it back unchanged and asserts the family row survives. Both larder tests fail if the `family_ids` load is removed. |

### Backend changes in larder

| Change | Why |
|--------|-----|
| `models.Recipe` gained `FamilyIDs []string` (`json:"family_ids"`), loaded by `GetRecipe` via `sqlGetRecipeFamilies` (`NOT f.is_system`). | Sharing has to round-trip through the edit form, which replaces the whole list on save. |

## Guardrails for UI changes

1. **Colors come from tokens that exist.** Use `--g-*`, the theme hex tokens
   (`--bg`, `--primary-hex`, …) or Tailwind semantic classes. New tokens must be
   defined for all 8 theme blocks in `src/index.css`. `bun run lint` enforces it.
2. **Never hard-code `#fff`/`white` text on a theme color.** Pair a background
   with its foreground token (`--primary` → `--primary-foreground`), or use the
   Button `variant`. White is fine only on the photo hero's dark gradient.
3. **Accent is not "selected".** Selected/active states use primary. Accent
   means stories and danger, and destructive buttons use `variant="destructive"`.
4. **Flex children need `min-w-0`.** A flex item won't shrink below its
   content, so text overflows and `truncate` silently does nothing. Shadcn
   `Input` is also `w-full`: give each field `flex-1 min-w-0` (or a fixed
   width) when it sits next to other items.
5. **Let names wrap, don't truncate them.** Recipe names wrap at word
   boundaries (`break-words`, `text-wrap: balance`, `line-clamp-3`). Truncate
   only in fixed-height bars, and add a `title` there.
6. **Check 390px wide.** Anything with `overflow-x-auto` needs a visible scroll
   cue, or it should wrap instead.
7. **Clickable means `<button>` or `<a>`.** No `onClick` on spans or divs.
   Don't put a button or link inside another link: make the card a plain
   `relative` container with one stretched link, and lift other links above it.
8. **API strings can be `""`.** Use `||` or a truthiness check, not `??`, when
   an empty string should fall back.
9. **One source for repeated UI.** If two layouts list the same things (nav
   rows, etc.), render both from one array.
10. **No Bootstrap class names.** reactstrap is gone, and `d-flex`, `btn` and
   `text-muted` do nothing or something different under Tailwind.
11. **Check dark mode and at least two themes** before calling a UI change done.
12. **Pass the token to every read that isn't public.** Several `GET` routes are
   unauthenticated at the router and read the `Authorization` header themselves,
   so a missing token is not a 401 — it is a silent 404, as if the recipe did
   not exist. Any API helper that can touch family-only data takes
   `token: string | null` as a required parameter, and callers put `token` in
   the effect deps so signing in or out refetches.
13. **A form that replaces a list on save must load that list first.** The
   recipe update handler replaces ingredients, equipment and families wholesale
   from the request body, so any field the form doesn't pre-populate is erased
   on save. Check the round-trip, not just the first write.
