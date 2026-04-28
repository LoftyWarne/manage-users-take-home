# Manage Users

A user management dashboard against a live Firebase backend: list, add, edit, enable/disable, delete. Real-time updates, search, sort, pagination, CSV export, light/dark theme, responsive layout.

**Live demo:** https://manage-users-take-home.web.app
**Repo:** https://github.com/LoftyWarne/manage-users-take-home

> Built as a take-home. Angular 20 · AngularFire 20 · Angular Material 3 · Firebase Hosting + Firestore + Cloud Functions v2 · SCSS.

## Stack

| Layer      | Choice                                                                             |
| ---------- | ---------------------------------------------------------------------------------- |
| Frontend   | Angular 20.x, standalone components, signals, **zoneless change detection**        |
| Forms / UI | Reactive forms, Angular Material 3 (`mat.theme()` + `light-dark()`)                |
| Data       | AngularFire 20.x (modular SDK), live `collectionData` stream bridged to a signal   |
| Server     | Cloud Functions v2 `onCall` (`firebase-functions/v2/https`), Firebase Admin SDK    |
| Styling    | SCSS with `@use`, design tokens in `_tokens.scss`, `respond-to()` breakpoint mixin |
| Tests      | Karma + Jasmine (Angular CLI default on v20)                                       |
| Hosting    | Firebase Hosting (SPA rewrite to `/index.html`)                                    |

## Features

- **Live list** — real-time Firestore listener; newest users first
- **Add / Edit** — shared reactive form dialog; username validated (2–50 chars, `[a-zA-Z0-9_.-]`, case-insensitive uniqueness against the live list)
- **Enable / Disable** — slide toggle; disabled rows visually de-emphasised
- **Filter disabled** — header toggle hides/shows disabled accounts; composes with search and sort
- **Delete** — routed through a Cloud Function; direct client deletes denied by Firestore rules
- **Search** — client-side substring filter on username or role, case-insensitive
- **Sort** — click any column header (username, role, date) to sort asc/desc; `(matSortChange)` binding, no `@ViewChild`
- **Pagination** — `MatPaginator`, default 10 per page; `pageIndex` clamps when filters shrink the list
- **CSV export** — RFC 4180; respects the active filters and sort
- **Theme** — light / dark / system toggle; persisted in `localStorage`; inline boot script avoids FOUC
- **Responsive** — `MatTable` on tablet/desktop, card grid below 600 px; both rendered, swapped via CSS

## Architecture at a glance

**Data flow.** Components never import AngularFire. `UsersService` (`src/app/services/users.service.ts`) owns every Firestore call and exposes `users()` as a `toSignal`-bridged live stream from `collectionData(query, { idField: 'id' })`. Pages derive views via `computed()` (`filteredUsers`, `paginatedUsers`) — show/hide-disabled, search, sort, and pagination all chain off the same source signal. Mutations (`addUser`, `updateUser`, `setDisabled`, `deleteUser`) are Promises.

**Type split — `User` vs. `UserWrite`.** `serverTimestamp()` returns a `FieldValue` on write and resolves to a `Timestamp` on read. A single interface forces every consumer to handle both. `User` types reads (`createdAt: Timestamp`); `UserWrite` types writes (`createdAt: FieldValue`). The service casts at each use site so consumers of `User` never see `FieldValue`. Rationale: [DEC-08](design-decisions.md).

**Delete path.** `firestore.rules` declares `allow delete: if false`. The client calls a `deleteUser` callable; the function (`functions/src/index.ts`) validates the `id` and uses the Admin SDK — which bypasses rules — to remove the document. The live `collectionData` listener picks up the removal and the UI updates with no manual refetch. Centralising deletion through a function leaves a natural hook for audit logs, cascade deletes, and auth gates. Rationale: [DEC-14](design-decisions.md), [DEC-18](design-decisions.md).

## What's interesting about how it's built

- **Zoneless change detection.** `provideZonelessChangeDetection()`, no `zone.js` in the bundle. State flows exclusively through signals, `computed()`, `toSignal()`, and the async pipe. ([DEC-05](design-decisions.md))
- **Schema lives in Firestore rules.** `hasOnly` rejects extra keys, the role enum is enforced server-side, `createdAt` is immutable on update, `delete: if false`. Client validators mirror the rules exactly (`minLength(2)`, `maxLength(50)`, `^[a-zA-Z0-9_.-]+$`) so users see the same errors before and after the network. ([DEC-18](design-decisions.md), [DEC-19](design-decisions.md))
- **CSS-driven responsive layout.** Three breakpoints declared as SCSS tokens and consumed via a `respond-to()` mixin. Both the `MatTable` and the card grid stay in the DOM; `display: none` swaps them at 600 px. No `BreakpointObserver`, no JS-detected width. ([DEC-32](design-decisions.md))
- **One `light-dark()` theme.** A single `mat.theme()` definition; `color-scheme` on `<html>` switches Material tokens, app SCSS, and native form controls together. An inline script in `index.html` reads the saved preference before first paint to avoid FOUC. ([DEC-31](design-decisions.md))
- **Username uniqueness via signal-aware validator.** `uniqueUsernameValidator` reads `UsersService.users()` directly — no extra network round-trip — and an `effect()` re-runs `updateValueAndValidity` whenever the underlying signal emits, so a concurrent add elsewhere invalidates the open dialog. The remaining race window is documented in [DEC-35](design-decisions.md).
- **CSV export respects active sort + filters.** `exportCsv()` writes `toCsv(filteredUsers())` — the same computed signal the table renders — so what you see is what you download.

Full decision log (including rejected alternatives) lives in [`design-decisions.md`](design-decisions.md). Project conventions, hard constraints, and the "do not do" list are in [`AGENTS.md`](AGENTS.md).

## Trade-offs

- **No authentication; reads/writes are public.** The brief specifies only `username` and `role` for stored data, and the framework list (Hosting, Firestore, Functions, AngularFire, SCSS) does not include Firebase Auth. Defence-in-depth is in Firestore rules (schema + immutable `createdAt` + `delete: if false`) and the callable's input validation. The `deleteUser` function is deployed `invoker: 'public'` for the same reason. In production this becomes `request.auth != null` rule guards, `invoker: 'private'`, and custom claims for admin mutations — see "What I'd do next".
- **One field beyond the brief: `disabled`.** The brief listed username + role only but also required enable/disable, which needs persistent state per user. A boolean is the smallest addition that satisfies the requirement; no personal data introduced. ([DEC-11b](design-decisions.md))
- **Search and uniqueness run client-side.** Firestore has no case-insensitive `contains`; rules can't query collections. Both checks read the already-loaded `users()` signal. Correct at the brief's scale; past ~1,000 users this needs a different approach (Algolia/Typesense for search; a Cloud Function gate for uniqueness). ([DEC-24](design-decisions.md), [DEC-35](design-decisions.md))
- **No automated E2E.** Unit + integration tests cover service logic and the users page; a manual smoke-test checklist (see [`test-plan.md`](test-plan.md)) covers the full round-trip. Playwright/Cypress was out of scope for the take-home.

## What I'd do next

1. **Firebase Auth.** Operator login, gate rules on `request.auth`, switch the callable to `invoker: 'private'`, custom claims for admin-only mutations.
2. **Audit log.** A `userEvents` collection written by Cloud Functions on every mutation — who/what/when. The function-mediated delete already provides one natural hook; the same pattern extended to add/update closes the loop.
3. **Server-side pagination.** Replace the in-memory `paginatedUsers` slice with Firestore cursor pagination once the collection grows past a few hundred docs.
4. **Playwright E2E.** Round-trip create/edit/disable/delete tests against the emulator suite, wired into CI.
5. **CI pipeline.** GitHub Actions: lint + test + build on PR; deploy `firestore:rules` → `functions` → `hosting` (in that order) on merge to `main`.

## Setup

**Prerequisites.**

- **Node.js 22** — required by `functions/package.json` `engines.node`. The Angular workspace runs on the same version. (No `.nvmrc` in the repo; `nvm install 22 && nvm use 22` is fine.)
- **Firebase CLI ≥ 13** — `npm i -g firebase-tools` (developed against `15.15.0`).
- A Firebase project with Firestore (Native mode), Functions, and Hosting enabled. Cloud Functions v2 requires the Blaze plan.

**Install.**

```bash
npm install
(cd functions && npm install)
```

**Angular 20 / AngularFire 20 peer-dep gotcha.** If `npm install @angular/fire` fails with `ERESOLVE`, AngularFire 20 only supports `@angular/core@~20.0.x` — not `20.1.x` ([angularfire#3667](https://github.com/angular/angularfire/issues/3667)). This repo pins `~20.0.x` so a clean clone is fine; if you bump Angular and hit it, run `ng add @angular/fire` rather than `--legacy-peer-deps`. Don't bump past Angular 20 — AngularFire 21 doesn't exist yet.

**Run locally.**

```bash
ng serve
```

Open <http://localhost:4200>. The dev server connects to the deployed Firestore instance. `environment.ts` is checked in deliberately — Firebase web config is a public identifier, not a secret; security comes from Firestore rules ([DEC-28](design-decisions.md)).

**Deploy.**

```bash
ng build --configuration=production
firebase deploy --only firestore:rules
firebase deploy --only functions
firebase deploy --only hosting
```

Order matters: rules first so the schema contract is in place; functions next so the callable exists when the new client tries to call it; hosting last.

## Tests

```bash
ng test --watch=false --browsers=ChromeHeadless
ng test --watch=false --browsers=ChromeHeadless --code-coverage
```

`UsersService` 88% statements, validators 90% statements, overall 86.2% statements / 80.39% branches — above the ≥70% bar. Thin AngularFire wrappers and one defensive `typeof` guard are excluded by design; full case list in [`test-plan.md`](test-plan.md). An ESM/Karma interaction made `spyOn` on AngularFire module functions unworkable; the service uses protected wrappers that test subclasses override — see the comment block in `users.service.ts`.

## AI assistance

This codebase was built collaboratively with [Claude Code](https://claude.ai/code) as a pair-programmer, one feature at a time, with a human reviewing every proposed change before it was committed. The collaboration is treated as engineering practice and is documented alongside the code:

- [`AGENTS.md`](AGENTS.md) — conventions, hard constraints, and the "do not do" list the agent works under.
- [`COLLABORATION.md`](COLLABORATION.md) — the ask-don't-assume protocol and the workflow that produced one commit per feature spec.
- [`design-decisions.md`](design-decisions.md) — every decision (including options the agent proposed and the human rejected) recorded as an ADR.
- [`feature-specs.md`](feature-specs.md) — feature-by-feature build order with acceptance criteria.
- [`test-plan.md`](test-plan.md) — coverage targets, exclusions, and the manual round-trip checklist.

The AI did not write code unsupervised; these documents are how that's enforced. They're part of the deliverable, not a postscript.
