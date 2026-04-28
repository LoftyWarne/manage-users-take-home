# Manage Users

**Live:** _TODO — add URL after deploy_
**Repo:** https://github.com/LoftyWarne/manage-users-take-home

A user management dashboard: create, edit, enable/disable, and delete users against a live Firestore backend.

## Stack

Angular 20 · AngularFire 20 · Angular Material 3 · Firebase (Hosting + Firestore + Cloud Functions v2) · SCSS

## Run locally

```bash
npm install && (cd functions && npm install)
ng serve
```

Open http://localhost:4200. Connects to the production Firestore instance.

## Features

- **Live list** — real-time Firestore listener; newest users first
- **Add / Edit** — shared reactive form dialog; username validated (2–50 chars, `[a-zA-Z0-9_.-]`, case-insensitive uniqueness against the live list)
- **Enable / Disable** — slide toggle; disabled rows visually greyed
- **Filter disabled** — header toggle hides/shows disabled accounts; composes with search and sort
- **Delete** — routed through a Cloud Function; direct client delete blocked by Firestore rules
- **Search** — client-side substring filter on username or role, case-insensitive
- **Sort** — click any column header (username, role, or date) to sort ascending/descending; CSV export respects the active sort
- **CSV export** — download the current filtered+sorted list as an RFC 4180 CSV file
- **Theme** — light / dark / system toggle; persists to `localStorage`; no flash-of-wrong-theme on reload
- **Responsive** — `MatTable` on tablet/desktop; card grid below 600 px; CSS-only

## Architecture notes

Angular signals throughout; zoneless change detection. `UsersService` owns all Firestore interaction — components never import AngularFire. `User` / `UserWrite` type split: `serverTimestamp()` returns `FieldValue` on write, `Timestamp` on read. Search is a `computed()` signal (Firestore has no case-insensitive substring query). Delete calls a Cloud Functions v2 `onCall` handler; Admin SDK bypasses the `delete: if false` rule. `color-scheme` / `light-dark()` on `<html>` — overlays inherit the theme automatically. Breakpoints via a `respond-to()` SCSS mixin; both layouts stay in the DOM — `display: none` swaps them at 600 px.

## AI assistance

Built with [Claude Code](https://claude.ai/code) as pair-programmer. [`AGENTS.md`](AGENTS.md) documents the conventions the agent follows; [`COLLABORATION.md`](COLLABORATION.md) documents the working model.

## Trade-offs

- **No authentication — public read/write.** The brief specifies `username` and `role` only; operator auth not mentioned. Anyone with the URL can list, create, update, enable/disable, and delete users. The `deleteUser` Cloud Function is deployed with `invoker: 'public'` for the same reason — there is no signed-in caller to gate it on. Defence-in-depth therefore lives entirely in **(a)** Firestore rules (schema validation: required keys, `hasOnly` to reject extra fields, username regex + length, role enum, immutable `createdAt`, `delete: if false`) and **(b)** the function's own input check (`id` is a non-empty string). Happy to add Firebase Auth if expected — would gate both the rules (`request.auth != null`) and the callable (`invoker: 'private'` + `request.auth` check).
- **`disabled` field added.** The brief named only `username` and `role`; `disabled` was added to support the enable/disable feature.
- **No automated E2E.** Unit + integration tests cover service logic and component flows; a manual smoke-test checklist covers the full round-trip. Playwright/Cypress was out of scope.

## Tests

```bash
ng test --watch=false --browsers=ChromeHeadless
```

`UsersService` (88% statements) and form validators (90% statements) sit comfortably above the 70% overall bar; thin AngularFire wrapper methods and a couple of defensive guards are excluded by design (see [`test-plan.md`](test-plan.md)). Integration tests cover the users page with a mocked service.
