# Technical Design Decisions & Tradeoffs

A log of every meaningful design decision made on this project, with the alternatives considered and the tradeoffs accepted. Written in a lightweight ADR (Architecture Decision Record) format.

Decisions are grouped by category. Each entry captures **what** was chosen, **why**, **what was rejected**, and **what would make us revisit**.

---

## Framework & language

### DEC-01: Angular 20.x (paired with AngularFire 20.x)

**Status:** Mandated by brief; concrete version pinned by AngularFire support.

**Context:** The brief requires Angular and AngularFire, both at "latest compatible version". As of April 2026, Angular 21 is the active release but `@angular/fire` is still at v20 (Angular 20 is its only officially supported peer). Targeting Angular 21 isn't a tradeoff — it's a hard install blocker.

**Decision:** Angular **20.x** + AngularFire **20.x**. Pin minor as `~20.0.x` rather than `^20.x` because there's a known peer-dep snag where `npm install @angular/fire` against `@angular/core@20.1.x` fails with `ERESOLVE` ([angularfire#3667](https://github.com/angular/angularfire/issues/3667)) — `ng add @angular/fire` resolves to a known-good pair.

**Alternatives considered:**

- Angular 21 — rejected; AngularFire 21 doesn't exist yet, install fails. Not a preference, a blocker.
- Older LTS (Angular 19 or earlier) — rejected; "latest" is explicit in the brief, and Angular 19's LTS ends 19 May 2026.

**Tradeoff:** If AngularFire 21 ships mid-build, we don't chase it. Stability over novelty.

**Revisit if:** AngularFire publishes a v21 release before submission.

---

### DEC-02: Standalone components

**Status:** Accepted.

**Context:** Angular 17+ defaults to standalone. NgModules are legacy.

**Decision:** Every component, directive, and pipe is standalone. No `AppModule`.

**Alternatives considered:**

- NgModule-based architecture — rejected; feels dated, adds boilerplate, reviewers expect standalone.

**Consequences:**

- ✅ Simpler dependency graph, smaller bundles via automatic tree-shaking
- ✅ Easier lazy loading if ever needed
- ⚠️ Some third-party libraries still document NgModule usage; rare workaround via `importProvidersFrom`

**Revisit if:** We integrate a library that only ships NgModules and `importProvidersFrom` becomes awkward.

---

### DEC-03: Strict TypeScript

**Status:** Accepted (default).

**Context:** Strict TypeScript has been the `ng new` default since Angular 12. On Angular 20, `tsconfig.json` is generated with `"strict": true` automatically — no flag needed.

**Decision:** Keep `strict: true` in `tsconfig.json` from the first commit. Don't loosen it.

**Alternatives considered:**

- Loose mode for faster prototyping — rejected.

**Tradeoff:** Occasional verbosity (e.g. explicit `| null` unions) in exchange for a far smaller debugging surface.

---

## State & reactivity

### DEC-04: Signals as the primary state primitive

**Status:** Accepted.

**Context:** Angular 17+ offers signals as an alternative to RxJS for reactive state. AngularFire returns Observables.

**Decision:** Use signals for all UI state and derived state. Bridge AngularFire's Observable stream into a signal with `toSignal({ initialValue: [] })` at the service boundary.

**Alternatives considered:**

- Pure RxJS + `async` pipe — rejected; idiomatic but harder to compose filtered views. `computed` is more ergonomic than RxJS `combineLatest` for simple derivations.
- NgRx or other state libraries — rejected; massive overkill for a CRUD page with one entity type.
- Template-driven two-way binding — rejected; breaks down with iterated lists and signals.

**Consequences:**

- ✅ Simpler mental model — state is a value, derived state is a pure function
- ✅ Works cleanly with OnPush change detection
- ✅ Excellent TypeScript inference
- ⚠️ Observables are still needed at the AngularFire boundary — `toSignal` is the bridge
- ⚠️ Debouncing search still uses RxJS (`debounceTime` on a `FormControl`) — signals + RxJS are complementary, not exclusive

**Revisit if:** We need complex multi-step async workflows where RxJS operators (e.g. `switchMap`, retry with backoff) are a better fit.

---

### DEC-05: Zoneless change detection

**Status:** Revised 2026-04-26 (supersedes original "OnPush + Zone.js" decision).

**Context:** Angular 20 ships `provideZonelessChangeDetection()` as a fully stable, non-experimental API. The project is pre-component — zero migration cost applies. Angular Material 20 and AngularFire 20 both support zoneless; AngularFire uses `PendingTasks` instead of Zone patching in this mode.

**Decision:** Use `provideZonelessChangeDetection()`. Remove `zone.js` from dependencies entirely. Do not set `changeDetection: ChangeDetectionStrategy.OnPush` on components — zoneless makes it the implicit default.

**Alternatives considered:**

- Zone.js + OnPush (original decision) — superseded. The original concern was third-party libraries silently failing to re-render without Zone.js patching. On Angular 20 that risk is gone for our dependency set (Angular Material, AngularFire), and the project hadn't written a single component yet, so the switching cost was zero.
- Default change detection — still rejected; not meaningful with zoneless (all components behave like OnPush anyway).

**Consequences:**

- ✅ ~50–75 KB bundle saving (no zone.js)
- ✅ No Zone monkey-patching; change detection is explicit and predictable
- ✅ No `ExpressionChangedAfterItHasBeenChecked` errors
- ✅ Better SSR alignment
- ⚠️ Discipline required: any state mutation must flow through `signal()`, `computed()`, `toSignal()`, or the `async` pipe. Raw `Promise`/`setTimeout` side-effects that bypass these won't trigger a render. `markForCheck()` is the escape hatch.

**Revisit if:** A critical third-party dependency is introduced that requires Zone.js patching to function correctly.

---

### DEC-06: `inject()` over constructor injection

**Status:** Accepted.

**Context:** Angular offers two DI syntaxes.

**Decision:** Use `inject()` in all services and components.

**Alternatives considered:**

- Constructor injection — rejected; more verbose, can't be used in helper functions, and `inject()` is the modern default.

**Consequences:**

- ✅ Less boilerplate, especially with many dependencies
- ✅ Can be called from functional guards, resolvers, interceptors

---

### DEC-07: `@if` / `@for` over structural directives

**Status:** Accepted.

**Context:** Angular 17 introduced built-in control flow.

**Decision:** Use `@if`, `@for`, `@switch`. Never `*ngIf`, `*ngFor`.

**Consequences:**

- ✅ Better type narrowing, smaller runtime, cleaner templates
- ✅ Built-in `@empty` block for empty-state rendering
- ⚠️ Requires Angular 17+ — already a constraint

---

## Data modeling

### DEC-08: Read/Write model split (`User` / `UserWrite`)

**Status:** Accepted.

**Context:** `serverTimestamp()` returns `FieldValue`, not `Timestamp`. A single interface typing `createdAt: Timestamp` fails TypeScript when writing via `addDoc`.

**Decision:** Two interfaces:

- `User` — what we read (`createdAt: Timestamp`)
- `UserWrite` — what we send (`createdAt: FieldValue`)

The service casts `CollectionReference` to each type at its respective use site.

**Alternatives considered:**

- Single interface with `Timestamp | FieldValue` union — rejected; pushes union handling into every consumer, even though readers only ever see `Timestamp`.
- `as any` cast at the write site — rejected; defeats the point of strict typing.
- Omit `createdAt` from the interface and rely on Firestore to add it — rejected; it's part of the schema, it should be typed.

**Consequences:**

- ✅ Consumers of `User` never see `FieldValue` — cleaner call sites
- ✅ Write site compiles without casts
- ⚠️ Two types to keep in sync — mitigated by the write type being trivially derivable from the read type

---

### DEC-09: Role as enumerated union, not free text

**Status:** Accepted.

**Context:** The brief requires a `role` field but doesn't constrain values.

**Decision:** Roles are enumerated: `'admin' | 'editor' | 'viewer'`. Enforced at the UI (select dropdown), in the TypeScript type, and in the security rule.

**Alternatives considered:**

- Free-text role input — rejected; makes "search by role" meaningless, allows typos, offers no product value.
- A `roles` collection in Firestore with dynamic values — rejected; massive overkill for a take-home.

**Consequences:**

- ✅ Meaningful search by role
- ✅ Type-safe throughout
- ✅ Chip styling can be keyed off role without a string-matching hack
- ⚠️ Adding a role requires code + rule change — acceptable; roles don't change daily

---

### DEC-10: `serverTimestamp()` not `new Date()`

**Status:** Accepted.

**Context:** Client clocks drift. Records written by clients with wrong clocks sort incorrectly.

**Decision:** Always write `createdAt` with `serverTimestamp()`. Never `new Date()` or `Date.now()`.

**Tradeoff:** Value is null for a brief instant between client write acknowledgement and server timestamp resolution — a known and documented Firestore behaviour, handled by template null-checks.

---

### DEC-11: Immutable `createdAt`

**Status:** Accepted.

**Context:** `createdAt` represents a historical fact. It should never change after creation.

**Decision:** Enforce immutability in security rules: `request.resource.data.createdAt == resource.data.createdAt` on update.

**Alternatives considered:**

- Trust the client not to modify it — rejected; defence in depth, and rules are the right layer for this invariant.

---

### DEC-11b: `disabled` field beyond the brief's "just username and role"

**Status:** Accepted, with disclosure.

**Context:** The brief says "just the username and role will be enough." The brief also requires enable/disable functionality. These two requirements pull in opposite directions — enable/disable needs _some_ persistent state per user, and `username` and `role` aren't it.

**Decision:** Add a boolean `disabled` field on each user document. Default `false`. Necessary to satisfy the "enable/disable user" requirement without adding any _personal_ data. Add a README Trade-offs section explicitly names this: "Brief asked for username + role only; added boolean `disabled` to support the enable/disable requirement. No personal data added." This pre-empts a strict reviewer flagging it.

**Alternatives considered:**

- Two separate collections (`users` / `disabledUsers`) — rejected; awkward, doubles the queries, no real benefit.
- A `status` enum (`'enabled' | 'disabled'`) — rejected; future-proofing for states we don't need. Boolean is honest.
- Don't add the field, derive disabled state somehow else — rejected; there is no other reasonable way.

---

## Persistence & server logic

### DEC-12: AngularFire modular SDK

**Status:** Accepted.

**Context:** AngularFire offers both the legacy `compat` API and the modular (tree-shakable) API.

**Decision:** Modular only. All imports from `@angular/fire/firestore`, `@angular/fire/functions`, etc.

**Alternatives considered:**

- `compat` API — rejected; legacy, larger bundles, not what reviewers expect in new code.

**Consequences:**

- ✅ Smaller bundles (tree-shaken)
- ✅ Matches Firebase JS SDK v9+ patterns
- ⚠️ Many Stack Overflow answers reference the old API — need to double-check examples

---

### DEC-13: Cloud Functions v2 `onCall`

**Status:** Accepted.

**Context:** The brief requires a Cloud Function for delete. Firebase offers v1 and v2 SDKs; functions can be `onCall`, HTTP, or trigger-based.

**Decision:** v2 `onCall` from `firebase-functions/v2/https`.

**Alternatives considered:**

- v1 `functions.https.onCall` — rejected; v1 is legacy, v2 is the default for new projects.
- HTTP-triggered function — rejected; `onCall` handles CORS, auth context, typed generics, and matches how AngularFire expects to call it.
- Trigger on Firestore document delete — rejected; the brief specifically says "removing a user should _call_ a Firebase Cloud Function", not "trigger one as a side effect".

**Consequences:**

- ✅ Type-safe request/response with generics
- ✅ No CORS configuration
- ✅ Auth context automatically available (we don't use it, but it's there)
- ⚠️ Gen 2 functions take ~2-3 min for first deploy and may need Cloud Run API enabled

---

### DEC-14: Delete routed through Cloud Function (not direct Firestore delete)

**Status:** Mandated by brief.

**Context:** The brief requires this.

**Decision:** The frontend calls a `deleteUser` callable. The function uses the Admin SDK (which bypasses rules) to delete the doc. Firestore rules explicitly `allow delete: if false` to enforce this path.

**Consequences:**

- ✅ Future side effects (audit log, cascade deletes, notifications) have a natural hook
- ✅ Auth/authz checks would live in one place if auth were added
- ⚠️ Extra network hop adds ~100-300ms vs direct delete — imperceptible to users

**Why do this even without the brief requiring it?** In real applications, destructive actions often need audit trails, cascade logic, or authorisation checks that shouldn't live in the client. Centralising in a function is good practice.

---

### DEC-15: Live updates via `collectionData`

**Status:** Accepted.

**Context:** AngularFire offers both one-shot reads (`getDocs`) and live streams (`collectionData`, `docData`).

**Decision:** Live stream. The page subscribes once and updates automatically when any other client (or the Cloud Function) changes the data.

**Alternatives considered:**

- One-shot read + manual refresh — rejected; worse UX, needs manual invalidation after every mutation.
- Polling — rejected; wasteful and stale.

**Consequences:**

- ✅ After delete/add/update, the list updates without explicit refresh
- ✅ Multi-tab usage works — edit in tab A, see in tab B
- ⚠️ Firestore bills per document read; with 50K free daily reads this is never an issue for this app

---

## Security

### DEC-17: No authentication

**Status:** Accepted. Shipping without Firebase Auth. The brief's interpretation is called out explicitly in the README Trade-offs section so the reviewer sees the reading rather than guessing at it.

**Context:** The brief says "do not store any email address or personal data, just the `username` and `role`". This is unambiguous about _what is stored on user records_. It is not explicit about _whether the operator authenticates_ before performing CRUD. "Personal data" plainly refers to the contents of user documents; a separate Firebase Auth login for the operator would not store personal data on user records — it would just gate access. So a strict reading allows auth; the brief just doesn't _require_ it.

**Decision:** No auth. Anyone with the URL can read and (via the allowed operations) modify the users list. The `deleteUser` callable is deployed with `invoker: 'public'` for the same reason — there is no signed-in caller to gate it on. Defence-in-depth lives in (a) Firestore rules (schema validation: required keys, `hasOnly`, username regex + length, role enum, immutable `createdAt`, `delete: if false`) and (b) the Cloud Function's own input check.

**Why this reading:** The brief's framework list (Angular, Firebase Hosting + Firestore + Functions, AngularFire, SCSS) does not include Firebase Auth. Adding it would expand the framework surface beyond what was specified. Pairing that with the literal reading of "personal data" makes "no auth" the simpler interpretation that "does what the brief requires, nothing more" (per AGENTS.md guidance).

**Mitigations the README commits to:**

- Trade-offs section names the interpretation explicitly and offers to add Auth if expected.
- Firestore rules and the function input check are tight enough that a hostile client cannot corrupt the schema or invoke arbitrary deletes — only `id`-keyed deletes of existing docs.

**Consequences:**

- ✅ Matches a literal reading of the brief and the framework list
- ✅ Reviewer sees the interpretation up front in README rather than discovering it
- ⚠️ Production would require: Firebase Auth, `request.auth` checks in rules, `invoker: 'private'` + `request.auth` check in the callable, probably custom claims for admin-only mutations
- ⚠️ Reviewer expecting operator auth may still mark down — accepted risk, surfaced via README candour

---

### DEC-18: Schema-validated Firestore rules

**Status:** Accepted.

**Context:** Empty (default-allow or default-deny) rules are a red flag. With no auth, the rules do all the validation.

**Decision:**

- `read: if true` — anyone can read (no auth)
- `create: if isValidNewUser(data)` — all fields present, correct types, role in enum, `createdAt is timestamp`
- `update: if isValidUser(data) && createdAt unchanged`
- `delete: if false` — deletes only via Cloud Function (Admin SDK bypasses rules)

**Alternatives considered:**

- Permissive rules with client-side validation only — rejected; client validation is trivially bypassable, rules are the real line of defence.
- Lock everything down entirely — rejected; the app would stop working.

**Consequences:**

- ✅ Defence-in-depth — even a hostile client can't corrupt the schema
- ✅ Delete centralised in the Cloud Function by design, not by convention
- ⚠️ Rule changes require a deploy — intentional

---

### DEC-19: Client-side validators mirror rules

**Status:** Accepted.

**Context:** If the client allows `username` up to 100 chars and rules cap at 50, users see mysterious failures.

**Decision:** Client `maxLength(50)`, `minLength(2)`, alphanumeric pattern — all match the rule exactly.

**Tradeoff:** Two places to update if the schema changes. Mitigated by deriving both from `ROLES` constant where possible.

---

## UI & styling

### DEC-20: Angular Material

**Status:** Accepted.

**Context:** The brief says "make it pretty and user-friendly". The scope of this take-home doesn't justify hand-building a UI library.

**Decision:** Angular Material for all UI primitives. Customise via theming and per-component SCSS, don't build anything from scratch.

**Alternatives considered:**

- Tailwind + headless components — rejected; longer setup, more styling decisions, higher risk of generic-looking output.
- Bootstrap — rejected; dated, fewer Angular-native components.
- Bespoke design system — rejected; massively out of scope.
- PrimeNG / DevExtreme — rejected; fine libraries but less common in Angular job expectations than Material.

**Consequences:**

- ✅ Fastest path to a polished-looking app
- ✅ Reviewers recognise the components, can focus on _how_ they're used
- ⚠️ Out-of-the-box Material can read as generic — mitigated by role chips, avatars, and chosen differentiator

---

### DEC-20b: MatTable as primary layout, card grid below 600px

**Status:** Accepted.

**Context:** FEAT-02 originally allowed "MatTable or card grid". Subsequent specs (per-row buttons, slide toggle, disabled-row styling) all assume row-shaped layout, so leaving the choice open invites rework.

**Decision:** `MatTable` as the desktop layout. Below the 600px breakpoint (defined as `$breakpoint-mobile` in `_tokens.scss`), the table is hidden and a card grid takes over. Both views read from the same `filteredUsers()` signal.

**Alternatives considered:**

- Card grid only (all viewports) — rejected; tables read more "polished" on desktop and reviewers expect tabular CRUD to look like a table.
- `MatTable` with horizontal scroll on mobile — rejected; works but feels lazy; cards are the right pattern for narrow viewports.
- Table-only at all sizes — rejected; fails the FEAT-08 "usable at 360px" criterion.

**Consequences:**

- ✅ Single source of truth for filtered list, two presentations
- ✅ Action buttons re-styled per breakpoint without duplicating handlers
- ⚠️ Two templates to keep in sync — mitigated by sharing partials where possible

---

### DEC-21: SCSS with tokens, mixins, and `@use`

**Status:** Accepted (and required by brief).

**Context:** The brief lists SASS/SCSS as a framework. Reviewers will open stylesheets.

**Decision:** `src/styles/_tokens.scss` for design tokens (colours, spacing, radii), `src/styles/_mixins.scss` for reusable patterns (role-chip), component SCSS consumes both via `@use`.

**Alternatives considered:**

- Rename `.css` to `.scss` without using Sass features — rejected; transparent and reviewers notice.
- CSS custom properties only — rejected; doesn't demonstrate Sass skills.

**Consequences:**

- ✅ Centralised design decisions
- ✅ Actual Sass usage (variables, mixins, nesting, `@use`)
- ✅ Role-chip mixin parameterised on role — genuinely useful, not contrived

---

### DEC-22: Reactive forms over template-driven

**Status:** Accepted.

**Context:** Angular offers two form APIs.

**Decision:** Reactive forms with `FormBuilder`.

**Alternatives considered:**

- Template-driven (`ngModel`) — rejected; validators are harder to compose, harder to unit-test.

**Consequences:**

- ✅ Validators composable, testable in isolation
- ✅ Form state (`valid`, `dirty`, `errors`) explicit
- ⚠️ More verbose for trivial forms — our form has two fields, acceptable

---

### DEC-23: Shared dialog for add and edit

**Status:** Accepted.

**Context:** Add and edit forms have identical fields.

**Decision:** One `UserFormDialogComponent` handling both modes. Mode derived from whether `MAT_DIALOG_DATA` contains a user.

**Alternatives considered:**

- Two separate dialog components — rejected; duplicates form definition, validators, template.

**Consequences:**

- ✅ DRY
- ✅ Validators guaranteed consistent between add and edit
- ⚠️ Slight conditional logic inside the dialog — trivial

---

### DEC-24: Client-side search

**Status:** Accepted.

**Context:** The brief requires search by username or role.

**Decision:** In-memory filter via a `computed` signal. Case-insensitive `includes` on username and role.

**Alternatives considered:**

- Firestore server-side query — rejected; Firestore has no case-insensitive `contains`. Would need exact-match or starts-with only.
- Full-text search via Algolia or Typesense — rejected; massive overkill. Requires a sync function, third-party account, additional complexity.

**Consequences:**

- ✅ Correct for this scale (tens of users)
- ✅ Zero additional infrastructure
- ⚠️ Does not scale — would fail at 10K+ users where loading the full collection is infeasible
- ⚠️ Filter runs on every keystroke (no debounce by default) — fine for hundreds of items

**Revisit if:** User count exceeds ~1000 or first-paint time is dominated by the read.

---

### DEC-31: Theme system — Material 3 with `light-dark()` and `color-scheme`

**Status:** Accepted (FEAT-08b).

**Context:** The brief asks for "pretty and user-friendly". A working light/dark mode toggle is now a baseline expectation in modern apps and is cheap to implement on Angular Material 20 / Material 3.

**Decision:** Use Material 3's `mat.theme()` mixin in `styles.scss` with `theme-type: color-scheme` and `color-scheme: light dark` on `<html>`. Material's tokens are CSS custom properties defined via the `light-dark()` CSS function — they switch automatically based on `color-scheme`. A `ThemeService` toggles `color-scheme` on `<html>` between `light`, `dark`, and the dual `light dark` (system follows OS).

Three theme states: `'light'`, `'dark'`, `'system'`. Default `'system'`. Persisted in `localStorage` under key `theme-preference`.

**Alternatives considered:**

- **Two separate stylesheets, swap `<link>` href** — rejected; flicker, double download, brittle. (This is the legacy pattern from pre-M3 days.)
- **Two `mat.theme()` calls scoped to `.dark-theme` class** — rejected; doubles the generated CSS, and Material 3's `light-dark()` approach is the official recommendation for v17+.
- **Skip the toggle, set `color-scheme: light dark` and let the OS decide** — considered; this is the _minimum viable_ implementation and would be acceptable. Rejected because an explicit toggle is a small additional cost and demonstrates a real component being built end-to-end (signal-driven service, persistence, accessibility, `prefers-color-scheme` listener).
- **Two states only (light/dark, no system)** — rejected; "system" is now the expected default in modern apps (VS Code, GitHub, Stripe), and adding it is one extra `signal` value plus one `matchMedia` listener.

**Consequences:**

- ✅ One theme definition, two visual outputs — no duplicated CSS
- ✅ Material components, our app's own SCSS, and native form controls all switch together
- ✅ Respects user's OS preference by default
- ✅ Demonstrates a real signal-based service with `effect()` for DOM side effects
- ⚠️ Requires `light-dark()` CSS function support — widely available in modern browsers, fine for this app's audience
- ⚠️ Material overlay container (dialogs, snackbars) inherits theme via `<html>` `color-scheme` — verify by manual test; a known historical gotcha that is solved in M3 but worth checking

**Revisit if:** We need to support browsers without `light-dark()` (Safari < 16.4) — fall back to scoped `mat.theme-overrides()`.

---

### DEC-32: Responsive breakpoint system

**Status:** Accepted (FEAT-08c).

**Context:** The brief says "make it pretty and user-friendly". The original FEAT-08 requirement was just "works at 360px width." That's a smoke test, not a responsive design. A users CRUD page should look intentional at phone, tablet, and desktop sizes.

**Decision:** Three breakpoints, defined as SCSS tokens in `_tokens.scss`:

```scss
$breakpoint-mobile: 599px; // 0-599: phone portrait
$breakpoint-tablet: 959px; // 600-959: tablet, phone landscape
// 960+: desktop
```

These align with Material's standard `xs`/`sm`/`md` breakpoints (Material's xs ends at 599px, sm at 959px), so reviewers familiar with Material recognise them.

Layout shifts at each breakpoint:

- **Mobile (<600px):** card grid (DEC-20b); page header stacks vertically (Add User / Export / Search each on its own line); dialog goes full-width
- **Tablet (600–959px):** `MatTable` with compact spacing; page header in single row
- **Desktop (≥960px):** `MatTable` with comfortable spacing; page header in single row with generous gaps

**Alternatives considered:**

- **Single 600px breakpoint (mobile/desktop binary)** — rejected; tablets get awkwardly cramped if they're treated as desktop, awkwardly stretched if treated as mobile.
- **Material's CDK `BreakpointObserver` with TypeScript-driven layouts** — rejected; for this scope, CSS media queries are simpler and don't add a dependency on `@angular/cdk/layout`.
- **Container queries** — rejected; modern browsers support them, but tooling/test ergonomics lag and this app's responsive needs are viewport-driven, not container-driven.

**Consequences:**

- ✅ Layout feels intentional at every common screen size
- ✅ Tokens centralise breakpoint values — never repeated as magic numbers
- ✅ All media queries use `@media (max-width: $breakpoint-mobile)` etc. via Sass interpolation
- ⚠️ Three layouts to test — manual QA covers all three explicitly

**Revisit if:** Add a 4th breakpoint for "large desktop" if comfortable spacing on 1920px+ feels sparse.

---

## Testing

### DEC-25: Karma + Jasmine (Angular CLI default)

**Status:** Accepted.

**Context:** `ng new` generates Karma + Jasmine test infrastructure.

**Decision:** Keep it. Don't reconfigure to Jest.

**Alternatives considered:**

- Jest — rejected; setup cost, configuration mismatch with Angular CLI, no meaningful advantage for a take-home.
- Vitest — rejected; same reasons.

**Tradeoff:** Karma is slow and feels dated. Swapping it out isn't worth the time on this scope.

**Note for future maintainers:** Karma was deprecated in Angular 21, where Vitest is the new default. On Angular 20 (our pinned version) Karma is still the CLI default and this decision is uncontroversial. If we ever bump to v21, the test runner choice is reopened.

See `test-plan.md` for full test strategy.

---

## Deployment & ops

### DEC-26: Firebase Hosting + Firestore + Functions (single project)

**Status:** Mandated by brief.

**Context:** The brief requires Firebase Hosting, Firestore, and Cloud Functions.

**Decision:** Single Firebase project. Standard project layout with `functions/` as a nested npm project.

---

### DEC-27: SPA rewrite for client routing

**Status:** Accepted.

**Context:** Angular uses client-side routing. Refreshing `/users` would 404 without a rewrite.

**Decision:** `firebase.json` includes `"rewrites": [{ "source": "**", "destination": "/index.html" }]`.

---

### DEC-28: Environment config checked in

**Status:** Accepted.

**Context:** Firebase web SDK config (API key, project ID, etc.) is _not secret_ — it's the equivalent of a public URL.

**Decision:** Commit `environment.ts` and `environment.production.ts` with real config. Security comes from Firestore rules, not from hiding the project ID.

**Alternatives considered:**

- Environment variables at build time — rejected; adds build complexity, provides no real security benefit.

**Mentioned in README** to avoid a reviewer flagging it as a secrets leak.

---

## Meta

### DEC-29: No i18n or full a11y audit

**Status:** Out of scope.

**Context:** Both would be genuinely valuable. Both add scope beyond what fits a take-home of this size.

**Decision:** Handle baseline a11y (aria-labels on icon buttons, keyboard focus order), skip i18n entirely.

**Note:** Dark mode and full responsive treatment were _previously_ in this list as out-of-scope. They are now in scope as FEAT-08b (theme) and FEAT-08c (responsive) respectively. See DEC-31 and DEC-32.

**Documented in README Trade-offs section.**

---

### DEC-30: Small, meaningful commits (not one squashed final commit)

**Status:** Accepted.

**Context:** Udeful for tracking project history and finding which commit has introduced bugs.

**Decision:** One commit per completed feature from the build order, with Conventional Commits-style messages (`feat:`, `chore:`, `docs:`).

**Consequences:**

- ✅ Git history tells the story of the build
- ✅ Individual features can be reviewed in isolation via `git show`

---

### DEC-33: Client-side sort via signal + MatSort event binding (no ViewChild)

**Status:** Accepted.

**Context:** MatSort's traditional pattern uses `@ViewChild(MatSort)` + `afterViewInit` to wire sort state into a `MatTableDataSource`. That pattern relies on an imperative subscription, which doesn't trigger zoneless change detection.

**Decision:** Bind `(matSortChange)` directly on the `<table matSort>` element. The handler calls `sortState.set(sort)` — a signal mutation that zoneless CD picks up automatically. The `filteredUsers` computed chains filter → sort; when `sortState` is `{ active: '', direction: '' }` the Firestore order is preserved unchanged.

**Consequences:**

- ✅ No zone dependency; no `@ViewChild` lifecycle dance
- ✅ Sort logic is a pure function inside `computed()` — trivially testable
- ✅ `exportCsv()` calls `toCsv(filteredUsers())` so CSV respects the active sort for free
- ✅ Consistent with the existing signals-first architecture
- ❌ Stable sort not guaranteed for equal values — acceptable given dataset size

---

### DEC-34: Client-side show/hide disabled users toggle (FEAT-9C)

**Status:** Accepted.

**Context:** The users list includes both enabled and disabled accounts. Admins typically work with active users and disabled accounts can add visual noise.

**Decision:** A `showDisabled` signal (default `true`) is chained into the `filteredUsers` computed signal before the search filter. A `MatSlideToggle` in the page header controls it. Default `true` keeps existing behaviour on load — all users visible.

**Alternatives considered:**

- Persist toggle state to `localStorage` — rejected; preference is per-session, not sticky. The default (show all) is always a safe starting state.
- Filter in the Firestore query (`where('disabled', '==', false)`) — rejected; would require a composite index, a separate query, and would break the live-update single-query pattern. Client-side is consistent with DEC-24.

**Consequences:**

- ✅ Zero additional Firestore reads
- ✅ Consistent with existing signal/computed filter architecture
- ✅ Toggle composes correctly with search and sort (all three filters chain)
- ✅ CSV export respects the toggle (calls `toCsv(filteredUsers())`)
- ⚠️ State resets on page reload — deliberate; see decision above

---

### DEC-35: Username uniqueness enforced client-side only (FEAT-10)

**Status:** Accepted.

**Context:** Firestore generates auto-IDs for user documents and the Firestore rules don't enforce a uniqueness constraint on the `username` field. Without a check, two users could end up with the same `username` — confusing in the table, search results, and CSV export.

**Decision:** Add a synchronous Angular validator (`uniqueUsernameValidator`) on the `username` form control in `UserFormDialogComponent`. The validator reads `UsersService.users()` (the live signal already in memory) and rejects a value that case-insensitively matches an existing username, after `trim().toLowerCase()`. In edit mode it skips the current user's own id, so renaming yourself to your own name is allowed. An `effect` re-runs `updateValueAndValidity` whenever `users()` emits, so a concurrent add elsewhere updates the open dialog's error state.

**Alternatives considered:**

- Firestore rule with a `/usernames/{name}` lookup doc — rejected; rules can't query collections, so the only viable rule-level approach is a parallel single-doc collection keyed by username, plus a multi-doc transaction on every add/edit/delete. Disproportionate to the brief.
- Cloud Function gate (`onCall` for `addUser`/`updateUser`) — rejected; would close the race window but requires moving two more mutation paths off the client SDK and into Functions, doubling deploy surface.
- Async validator that hits Firestore — rejected; the data is already loaded into the `users()` signal, so a network round-trip per keystroke would be pure waste.

**Consequences:**

- ✅ Zero new network calls; instant feedback
- ✅ Validator is a pure function (`getUsers`, `currentId`) — fully unit-testable in isolation
- ✅ Re-validates reactively when the underlying signal updates
- ❌ Theoretical race: two admins each open the Add dialog with the same fresh list, both type `alice`, both submit — both succeed. Acceptable for a single-tenant admin tool; closing it would require DEC-35 alt 2 or alt 3.
- ❌ A direct write outside the app (Firebase Console, a script) can still create duplicates — out of scope.
