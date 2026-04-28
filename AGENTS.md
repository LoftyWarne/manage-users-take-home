# AGENTS.md

Project conventions for AI coding agents working on this codebase. Overrides any default assumptions from training data. Pair this with `COLLABORATION.md` (how the human works with the agent) and `design-decisions.md` (rationale for every choice).

---

## Hard constraints (from the brief — do not violate)

- **No personal data stored.** Only `username` and `role` on user records.
- **Delete must go through the `deleteUser` Cloud Function.** Never a direct Firestore delete from the client.
- **Framework list is fixed:** Angular, Firebase (Hosting + Firestore + Functions), AngularFire, SCSS.

---

## Tech stack (one-line summary)

Angular **20.x** + AngularFire **20.x**, standalone components, signals, zoneless change detection (`provideZonelessChangeDetection()`), Material 3, Reactive forms, `inject()`, modular AngularFire SDK, Cloud Functions v2 `onCall`, Karma + Jasmine. Pin Angular as `~20.0.x` (peer-dep snag with `20.1.x`). Full rationale and rejected alternatives: `design-decisions.md` DEC-01..DEC-32.

---

## Commands

```bash
npm install && (cd functions && npm install)

ng serve                                    # local dev
ng test --watch=false --browsers=ChromeHeadless [--code-coverage]
ng build --configuration=production
npm run lint && npm run format              # both must pass before commit

firebase deploy --only firestore:rules      # in this order:
firebase deploy --only functions
firebase deploy --only hosting
```

Pre-commit hook runs `lint-staged` (Prettier + ESLint --fix). If it reformats your code, the reformatted version is correct — don't revert.

---

## Data model

Two interfaces — required, because `serverTimestamp()` returns `FieldValue`, not `Timestamp`.

```ts
// src/app/models/user.ts
import { Timestamp, FieldValue } from '@angular/fire/firestore';

export interface User {
  id: string;
  username: string;
  role: Role;
  disabled: boolean;
  createdAt: Timestamp; // when reading
}

export interface UserWrite {
  username: string;
  role: Role;
  disabled: boolean;
  createdAt: FieldValue; // when writing (serverTimestamp)
}

export const ROLES = ['admin', 'editor', 'viewer'] as const;
export type Role = (typeof ROLES)[number];
```

Don't introduce a third interface. Don't `as any` to paper over the split. See DEC-08.

---

## Code conventions

**Components:** standalone, signals-first, `inject()` for DI, `@if` / `@for` (with `track`) / `@switch`, `@empty` for empty states, `aria-label` AND `matTooltip` on icon-only buttons. Do not set `changeDetection: ChangeDetectionStrategy.OnPush` — zoneless makes it the implicit default for all components.

**Services:** `@Injectable({ providedIn: 'root' })`. Services own all Firestore interaction — components never import `@angular/fire/firestore`. Mutations return Promises; reads return signals via `toSignal(obs, { initialValue: [] })` (initial value non-negotiable).

**Forms:** Reactive only. Username validators: `required`, `minLength(2)`, `maxLength(50)`, `pattern(/^[a-zA-Z0-9_.-]+$/)` — these mirror the Firestore rule exactly. Trim usernames in the service, not the form. Username is also checked for case-insensitive uniqueness against `UsersService.users()` via `uniqueUsernameValidator` (`src/app/validators/unique-username.validator.ts`); edit mode excludes the current user's own id. Enforcement is client-side only — see DEC-35.

**SCSS:** `@use 'styles/tokens' as *;` (never `@import`). Tokens in `_tokens.scss`, mixins in `_mixins.scss`. BEM-ish nesting (`.users-page__row--disabled`). No hardcoded hex values — all colours via tokens (themed via `light-dark()`, DEC-31). Media queries use the `respond-to($bp)` mixin (DEC-32).

**Firestore:** `serverTimestamp()` for `createdAt` (never `new Date()`). `collectionData(query, { idField: 'id' })` for live reads. `orderBy('createdAt', 'desc')` on the users query.

**Cloud Functions:** v2 `onCall` from `firebase-functions/v2/https`. `initializeApp()` once at module level. `HttpsError` for validation failures. Admin SDK (`firebase-admin`) for Firestore inside functions, never the client SDK.

---

## Firestore rules (invariants — don't relax)

```
allow read: if true;
allow create: if isValidNewUser(request.resource.data);
allow update: if isValidUser(request.resource.data)
  && request.resource.data.createdAt == resource.data.createdAt;
allow delete: if false;
```

- `createdAt` immutable once set.
- `role` ∈ `['admin', 'editor', 'viewer']`.
- `username` 2–50 chars, string, matches `^[a-zA-Z0-9_.-]+$` (mirrors the form validator).
- Document keys restricted to `username`, `role`, `disabled`, `createdAt` (`hasOnly`) — extra fields rejected.
- Direct delete denied; only the Cloud Function (Admin SDK) can delete.

If a test fails because a rule rejects a write, the fix is in the client, not the rule.

---

## Common traps (do NOT do these)

- ❌ Don't use `*ngIf` / `*ngFor` — use `@if` / `@for` (Angular 20).
- ❌ Don't use `@angular/fire/compat` — modular SDK only.
- ❌ Don't use `new Date()` for `createdAt` — `serverTimestamp()`.
- ❌ Don't delete from the client — route through the Cloud Function.
- ❌ Don't add Firebase Auth without explicit human approval.
- ❌ Don't swap Material for another UI library.
- ❌ Don't use `@import` in SCSS — `@use` only.
- ❌ Don't use constructor DI — `inject()`.
- ❌ Don't import `zone.js` or use `provideZoneChangeDetection()`. Zoneless (`provideZonelessChangeDetection()`) is chosen (DEC-05). All state mutations must flow through signals, `toSignal()`, or the `async` pipe — raw Promise/setTimeout side-effects won't trigger a render.
- ❌ Don't introduce NgRx or any other state library — signals are the state.
- ❌ Don't make Add and Edit into two dialog components — one dialog, two modes (DEC-23).
- ❌ Don't try to do search server-side — client-side filter via `computed()` (DEC-24).
- ❌ Don't forget `track` on `@for` loops.
- ❌ Don't commit service-account JSON. Firebase web config in `environment.ts` IS safe (DEC-28); service account JSON is not.
- ❌ Don't bump Angular past 20 — AngularFire 21 doesn't exist yet. If `npm install @angular/fire` fails with `ERESOLVE`, use `ng add @angular/fire` (not `--legacy-peer-deps`).
- ❌ Don't call AngularFire APIs outside an Angular Injection Context — v20 zone-wraps via `PendingTasks`. Use `runInInjectionContext` where unavoidable.
- ❌ Don't hardcode hex colours in component SCSS — go through `_tokens.scss` so theming switches them via `light-dark()`.
- ❌ Don't ship the theme toggle without the inline `<head>` script in `index.html` — page will FOUC on first paint.
- ❌ Don't use a JS-based `BreakpointObserver` for layout — CSS media queries via the `respond-to()` mixin handle it.
- ❌ Don't render only one of (table, card grid) based on TS-detected width. Both go in the DOM, CSS controls visibility per breakpoint.
- ❌ Don't enforce username uniqueness server-side (Firestore rule or Cloud Function). DEC-35 keeps it client-side; the race trade-off is documented there.

---

## Environment config

Firebase web config (API key, project ID, app ID) **is not secret** — it's a public identifier. Commit `environment.ts` and `environment.production.ts` with real values; security comes from Firestore rules.

Never commit:

- Service-account JSON (`serviceAccount.json`, `*-firebase-adminsdk-*.json`)
- CI tokens

`.firebaserc` is safe (project aliases only).

---

## Testing

Co-locate specs (`x.component.ts` → `x.component.spec.ts`). Mock `Firestore` and `Functions` via `TestBed`. Form validators tested exhaustively (happy + sad). Integration test on the users page with mocked service. Rules verified manually via Firebase Console Rules Playground (no emulator harness in this scope).

Coverage (current): `UsersService` 88.88% statements (AngularFire wrappers and the `catchError` branch excluded — see `test-plan.md`), validators 90% statements (defensive `typeof` guard uncovered), overall 86.2% statements / 80.39% branches — above the ≥70% overall bar. Full case list in `test-plan.md`.

---

## Commit conventions

One commit per completed FEAT spec. Conventional Commits prefixes: `feat:`, `fix:`, `chore:`, `docs:`, `test:`, `style:`, `refactor:`.

Example: `feat: delete users via cloud function with confirm dialog`

Don't squash into a single final commit — reviewers read the history.

---

## When you're unsure

1. Check `design-decisions.md` first.
2. If a decision isn't documented, prefer simpler and "what the brief requires, nothing more."
3. If multiple paths are reasonable, stop and ask. See `COLLABORATION.md` for the ask-don't-assume protocol.
