# Feature Specs — Manage Users

Companion document to the rest of the planning set (`AGENTS.md`, `COLLABORATION.md`, `design-decisions.md`, `test-plan.md`). Each feature in the build order gets a detailed spec so you can work through them one at a time. Treat each one as a self-contained ticket: start it, finish it, commit, move on.

Every spec follows the same shape:

- **Goal** — one sentence
- **Prerequisites** — what must be done first
- **Files touched** — create / modify
- **Acceptance criteria** — checklist of "done"
- **Implementation notes** — key patterns and decisions
- **Manual test** — exact steps to verify
- **Gotchas** — the things that will waste time if you don't know
- **Commit** — suggested commit message

---

## FEAT-01: Scaffold + providers

**Goal:** Empty app running on `ng serve` with Firebase providers wired up and a verified connection to Firestore.

**Depends on:** Nothing — this is the starting point.
**Enables:** Every subsequent feature. Nothing else can start until this is green.

**Prerequisites:**

- Blaze plan active, budget alert set
- CLI tools installed (`@angular/cli`, `firebase-tools`)
- `firebase login` completed
- AngularFire compatibility matrix checked for your Angular version

**Files touched:**

- `src/app/app.config.ts` — add `provideFirestore`, `provideFunctions`, `provideAnimations`
- `src/environments/environment.ts` / `environment.production.ts` — Firebase config objects
- `firebase.json` — hosting config
- `firestore.rules` — starts as default, will harden later
- `styles.scss` — Material theme imports
- `package.json` — confirm AngularFire and Material are installed; add `format` and `lint` scripts
- `.prettierrc.json`, `.prettierignore` — Prettier config
- `.eslintrc.json` (or `eslint.config.js`) — ESLint via `@angular-eslint`
- `.husky/pre-commit` — hook that runs `lint-staged`

**Acceptance criteria:**

- [ ] `ng serve` starts with zero console errors
- [ ] A throwaway `collectionData` read against the `users` collection resolves (empty array is fine) with no errors — then remove the throwaway code
- [ ] Material theme applied — `<button mat-button>` renders styled
- [ ] `npm run format` and `npm run lint` scripts exist and run cleanly on the initial scaffold
- [ ] `eslint-config-prettier` is the last entry in the ESLint `extends` array
- [ ] Pre-commit hook auto-formats staged files
- [ ] Repo initialised, first commit pushed

**Implementation notes:**

- Order of `ng add` commands matters — add AngularFire first, then Material. Material's schematic modifies `styles.scss` and `app.config.ts`; doing it second keeps AngularFire's changes intact.
- `ng new manage-users --style=scss --routing --ssr=false` — `--standalone` and `--strict` were removed as flags because both are defaults from Angular 19+ / 12+ respectively. Including them is harmless but redundant; omit them so the command reads as deliberate.
- **AngularFire install:** prefer `ng add @angular/fire` over `npm install @angular/fire`. The CLI schematic resolves to a known-good Angular/AngularFire pair; direct npm install can fail with `ERESOLVE` on `@angular/core@20.1.x` ([angularfire#3667](https://github.com/angular/angularfire/issues/3667)). Pin Angular to `~20.0.x` in `package.json` to avoid the snag entirely.
- Environment config comes from Firebase Console → Project Settings → General → Your apps → SDK setup. Copy the `firebaseConfig` object verbatim.
- `firestore.indexes.json` will be generated as `{ "indexes": [], "fieldOverrides": [] }` — that's correct for this app (only `orderBy('createdAt', 'desc')` is used, single-field, auto-indexed). Don't try to add anything.

**Manual test:**

1. `ng serve` → navigate to `http://localhost:4200`
2. Open DevTools console → no red errors (warnings like "Angular is running in development mode", DevTools extension handshake, and favicon 404 are harmless)
3. In a throwaway component, inject `Firestore`, subscribe to `collectionData(collection(fs, 'users'))`, log result — should resolve to `[]` (empty array) with no errors
4. **Remove the throwaway test code before committing** — it was only to prove the wiring works

**Gotchas:**

- **Angular 20.x is the pinned version** — AngularFire 21 doesn't exist yet, so don't accept the CLI's offer to use Angular 21 if `ng new` is interactive
- `npm install @angular/fire` against `@angular/core@20.1.x` fails with `ERESOLVE`. Either use `ng add @angular/fire` (resolves automatically) or pin to `~20.0.x` in `package.json` first
- `environment.ts` must not be committed with real secrets if the repo is public. (Firebase web config isn't secret — it's safe — but make this a conscious choice, not an oversight.)
- `ng add @angular/material` asks about typography and animations — say yes to both
- Node version for Cloud Functions is set in `functions/package.json` `engines.node` — match what Firebase supports (currently 20)
- If `firebase init` asks to overwrite existing files, say no — it'll nuke your AngularFire-generated config
- AngularFire APIs must be called inside an Angular Injection Context — keep them in services/components, not in raw `setTimeout` callbacks. See AGENTS.md Common traps.

**Definition of done:**

- [ ] Every acceptance criterion above is checked
- [ ] All manual test steps pass
- [ ] `ng serve` runs with zero console errors/warnings
- [ ] Prettier, ESLint, husky, and lint-staged installed and configured per the Files-touched list above
- [ ] `npm run lint` and `npm run format` both pass cleanly on the initial scaffold
- [ ] Pre-commit hook verified by making a trivially messy commit and watching it auto-format
- [ ] Repo initialised and pushed to remote
- [ ] Committed: `chore: scaffold angular app with firebase and material`
- [ ] Gate check: You could hand this to another developer and they could run it with `npm install && ng serve` — no hidden setup steps.

---

## FEAT-02: Read + display users

**Goal:** The Manage Users page renders a live-updating list of all users from Firestore, sorted newest first, with loading and empty states.

**Depends on:** FEAT-01 (providers wired, Firestore reachable).
**Enables:** FEAT-03, FEAT-04, FEAT-05, FEAT-06, FEAT-07 — all user interactions need the list to exist first.

**Prerequisites:**

- FEAT-01 complete
- 3 seed users manually added to Firestore with fields `username`, `role`, `disabled`, `createdAt`

**Files touched:**

- `src/app/models/user.ts` — create `User`, `UserWrite`, `Role`, `ROLES`
- `src/app/services/users.service.ts` — create service with `users` signal
- `src/app/pages/users/users.component.ts` / `.html` / `.scss` — create page
- `src/app/app.routes.ts` — route `/` or `/users` to the page
- `src/app/app.html` — add `<mat-toolbar>` + `<router-outlet>`

**Acceptance criteria:**

- [ ] Navigating to the root route shows the users page with an `<h1>Manage Users</h1>`
- [ ] All seed users are displayed in a `MatTable` (desktop) that switches to a card grid below the 600px breakpoint
- [ ] Newest user appears first (ordered by `createdAt` desc)
- [ ] `createdAt` rendered as a human-readable date (e.g. "24 Apr 2026, 14:32")
- [ ] Each row/card shows: username, role, disabled status, created date
- [ ] Loading spinner visible while initial query is in flight
- [ ] Empty state message when there are zero users
- [ ] Manually adding a doc in the Firebase Console causes the list to update without a refresh
- [ ] No `changeDetection` property set on the component — zoneless makes OnPush the implicit default (see DEC-05)

**Implementation notes:**

- The `User` / `UserWrite` split is non-negotiable — `serverTimestamp()` returns `FieldValue`, not `Timestamp`, so the write type accepts `FieldValue` and the read type is always `Timestamp`.
- `toSignal(collectionData(...), { initialValue: [] })` — the initial value is critical, otherwise your template explodes on first render.
- Use `@for (user of users(); track user.id)` — always provide `track`.
- Loading state needs a separate signal. Simplest approach: a `loading` signal that starts `true` and flips `false` in a `tap` inside the observable chain, or use `toSignal` with an explicit sentinel.
- `createdAt.toDate()` before piping through `| date:'medium'`.

**Manual test:**

1. Refresh page → 3 users render in reverse-chronological order
2. In Firebase Console → Firestore Data tab, edit alice's role → list updates live without refresh
3. Delete all users from Firebase Console → page shows empty state
4. Throttle network to "Slow 3G" in DevTools → loading spinner visible before data arrives

**Gotchas:**

- `collectionData` is a live `Observable` — if you accidentally use `getDocs`, you get a one-shot read and no live updates
- `{ idField: 'id' }` in `collectionData` options is what gives each user its `id` property — easy to forget
- `MatTable` needs `displayedColumns` array and a template per column — verbose but expected. Card grid is the responsive fallback below 600px (see DEC-20b); both views read from the same `filteredUsers()` signal.
- If you get a permissions error, your rules are still the default `allow read, write: if false` — temporarily open them or skip ahead to FEAT-10's rules
- Angular's `date` pipe doesn't accept `Timestamp` directly — always `.toDate()` first

**Definition of done:**

- [ ] Every acceptance criterion above is checked
- [ ] All manual test steps pass
- [ ] Tests written and passing: UST-01, UST-02, UST-03, INT-01, INT-02 (see `test-plan.md`)
- [ ] No console errors or warnings
- [ ] `npm run lint` and `npm run format` both pass cleanly
- [ ] Committed: `feat: display live user list from firestore`
- [ ] Gate check: Adding a user in the Firebase Console makes the list update without a page refresh — live query is definitely working.

---

## FEAT-03: Add user form

**Goal:** Click an "Add User" button, a dialog opens with a reactive form, submit creates a Firestore doc with `serverTimestamp()`.

**Depends on:** FEAT-02 (list exists to see new user appear).
**Enables:** FEAT-05 (Edit). ⚠️ **Critical**: build the dialog component to handle both add and edit modes from day one. `MAT_DIALOG_DATA` should accept an optional `user` — if absent, Add mode; if present, Edit mode. Rebuilding this in FEAT-05 costs an hour.

**Prerequisites:** FEAT-02 working

**Files touched:**

- `src/app/components/user-form-dialog/user-form-dialog.component.ts` / `.html` / `.scss` — new dialog component
- `src/app/pages/users/users.component.ts` — inject `MatDialog`, add `openAddDialog()` handler
- `src/app/pages/users/users.component.html` — add "Add User" button in page header

**Acceptance criteria:**

- [ ] "Add User" button in top-right of page header opens `MatDialog`
- [ ] Dialog has two fields: username (text input) and role (select with admin/editor/viewer)
- [ ] Submit button disabled while form invalid
- [ ] Validators: `required`, `minLength(2)`, `maxLength(50)`, `pattern(/^[a-zA-Z0-9_.-]+$/)` on username
- [ ] Role defaults to `viewer` (least privilege)
- [ ] Inline error messages appear under invalid fields
- [ ] Submit triggers `usersService.addUser()`, closes dialog on success
- [ ] Snackbar: "User added" on success, "Failed to add user" on error
- [ ] New user appears at the top of the list (live update)
- [ ] Cancel button closes dialog without saving
- [ ] Submitting `  Alice  ` stores `Alice` (trimmed)

**Implementation notes:**

- `FormBuilder` is cleaner than hand-rolled `FormGroup`.
- Dialog component gets data via `inject(MAT_DIALOG_DATA)` — for Add, pass nothing; for Edit (FEAT-05), pass the user. Design the dialog to handle both modes from day one.
- Dialog title adapts: `data?.user ? 'Edit User' : 'Add User'`.
- Close with result: `dialogRef.close({ username, role })` — the page component handles the actual service call so the dialog is pure UI.
- Error handling: wrap `addUser` in try/catch, show error snackbar on failure.
- Trim the username in the service, not the form — keeps the form value as-typed for UX.

**Manual test:**

1. Click "Add User" → dialog opens
2. Click Submit immediately → submit disabled, see "Username required"
3. Type `a` → see "Minimum 2 characters"
4. Type `alice<script>` → see pattern error
5. Type `alice123`, select `admin`, click Submit → dialog closes, snackbar shows, "alice123" appears at top of list with role "admin" and today's date
6. Click Add User again → Cancel → dialog closes, no new user

**Gotchas:**

- `MAT_DIALOG_DATA` injection is optional — use `inject(MAT_DIALOG_DATA, { optional: true })` or type it as `{ user?: User } | null`
- Material form fields need `<mat-form-field>` wrapping — forgetting this produces ugly unstyled inputs
- `MatSelect` options need `<mat-option [value]="role">` not just `value="role"` — string vs typed
- Dialog doesn't autofocus the first field by default on some setups — add `cdkFocusInitial` to the username input
- If you forget `serverTimestamp()` and use `new Date()`, ordering breaks when clocks disagree

**Definition of done:**

- [ ] Every acceptance criterion above is checked
- [ ] All manual test steps pass
- [ ] Tests written and passing: UST-04, UST-05, UST-06, UST-07, FORM-01 through FORM-08, FORM-11, FORM-12, INT-03, INT-04, INT-05
- [ ] Dialog component designed to accept optional `user` input for FEAT-05 reuse
- [ ] No console errors or warnings
- [ ] `npm run lint` and `npm run format` both pass cleanly
- [ ] Committed: `feat: add user dialog with validated reactive form`
- [ ] Gate check: Submit a user with `  alice  ` (with whitespace) and verify Firestore stores `alice` (trimmed).

---

## FEAT-04: Search by username or role

**Goal:** A search input above the list filters users in real-time by case-insensitive substring match on username or role.

**Depends on:** FEAT-02 (list to filter).
**Enables:** —

**Prerequisites:** FEAT-03 working, 5+ users with varied usernames and roles

**Files touched:**

- `src/app/pages/users/users.component.ts` — add `searchTerm` signal, `filteredUsers` computed
- `src/app/pages/users/users.component.html` — add search input, change `@for` source to `filteredUsers`

**Acceptance criteria:**

- [ ] Search input with magnifying glass icon in page header
- [ ] Typing filters the list in real time (debounced 200ms is a nice touch, not required)
- [ ] Case-insensitive substring match against username OR role
- [ ] Empty search string shows all users
- [ ] Clear button (x icon) resets search
- [ ] "No users match 'xyz'" state when filter yields zero results
- [ ] Search term persists during live updates (if a new user is added while you're searching, it only appears if it matches)

**Implementation notes:**

```ts
readonly searchTerm = signal('');
readonly users = this.usersService.users;

readonly filteredUsers = computed(() => {
  const term = this.searchTerm().trim().toLowerCase();
  if (!term) return this.users();
  return this.users().filter(u =>
    u.username.toLowerCase().includes(term) ||
    u.role.toLowerCase().includes(term)
  );
});
```

- For debounced input, use `FormControl` + `toSignal(control.valueChanges.pipe(debounceTime(200)), { initialValue: '' })`.
- Template binding: `<input matInput (input)="searchTerm.set($any($event.target).value)">` or cleaner via `FormControl`.
- Empty state needs to distinguish "no users exist" vs "no users match" — two different messages.

**Manual test:**

1. Seed users: `alice/admin`, `bob/editor`, `carol/viewer`, `dave/admin`
2. Search `ali` → only alice
3. Search `edit` → only bob
4. Search `ADMIN` → alice and dave (case-insensitive)
5. Search `xyz` → "No users match 'xyz'"
6. Clear search → all 4 back
7. With search `ali` active, add new user `alistair/viewer` → alistair appears because it matches

**Gotchas:**

- Don't try to do this server-side — Firestore has no case-insensitive `contains` query
- `computed` re-runs whenever `users()` or `searchTerm()` changes — this is correct and efficient
- If you use a `FormControl`, remember `toSignal` needs `initialValue: ''`
- Don't forget to update the empty-state template to handle filtered-empty vs actually-empty

**Definition of done:**

- [ ] Every acceptance criterion above is checked
- [ ] All manual test steps pass
- [ ] Tests written and passing: SEARCH-01 through SEARCH-08, INT-10
- [ ] No console errors or warnings
- [ ] `npm run lint` and `npm run format` both pass cleanly
- [ ] Committed: `feat: client-side search by username and role`
- [ ] Gate check: Adding a user while a matching search term is active shows the new user live in the filtered results.

---

## FEAT-05: Edit user (reuse dialog)

**Goal:** Click an edit icon on a row, the Add User dialog opens pre-filled with that user's data, submit updates Firestore.

**Depends on:** FEAT-03 (reuses `UserFormDialogComponent` — must have been built for both modes).
**Enables:** —

**Prerequisites:** FEAT-03 working

**Files touched:**

- `src/app/components/user-form-dialog/user-form-dialog.component.ts` — accept optional `user` via `MAT_DIALOG_DATA`, pre-populate form, adapt title/button text
- `src/app/pages/users/users.component.ts` — add `openEditDialog(user)` handler
- `src/app/pages/users/users.component.html` — add edit icon button per row

**Acceptance criteria:**

- [ ] Edit icon button (`<mat-icon>edit</mat-icon>`) on each row with `aria-label="Edit user"`
- [ ] Clicking opens the same dialog, pre-filled with `username` and `role`
- [ ] Dialog title reads "Edit User"
- [ ] Submit button reads "Save" instead of "Add"
- [ ] Only `username` and `role` are editable — `createdAt`, `disabled`, `id` are not in the form
- [ ] Submit triggers `usersService.updateUser(id, changes)`, closes dialog
- [ ] Snackbar: "User updated"
- [ ] List reflects changes live
- [ ] Cancel leaves user unchanged
- [ ] Submitting with no changes still closes (or button disables — either is acceptable)

**Implementation notes:**

- Pass the user via `MatDialog.open(UserFormDialogComponent, { data: { user } })`.
- Inside the dialog, `const data = inject(MAT_DIALOG_DATA, { optional: true }) as { user?: User } | null;` then `const isEdit = !!data?.user;`.
- In `ngOnInit`, if `data?.user`, call `form.patchValue({ username, role })`.
- Update the service to accept a partial: `updateUser(id: string, changes: Partial<Pick<User, 'username' | 'role'>>)` — already in the service spec.
- **Result shape from dialog:** keep it simple — `dialogRef.close({ username, role })` regardless of mode. The page knows which mode it's in because it called either `openAddDialog()` or `openEditDialog(user)` and routes to `addUser` or `updateUser(user.id, ...)` accordingly. No `mode` field on the result.

**Manual test:**

1. Click edit on alice → dialog opens with `alice123` / `admin` pre-filled, title says "Edit User"
2. Change role to `editor` → click Save → dialog closes, snackbar shows, alice's role is now editor
3. Click edit on bob → Cancel → bob unchanged
4. Click edit → clear username field → Save button disables
5. Click edit → change username to valid new value → Save → updates

**Gotchas:**

- If the dialog was built assuming `MAT_DIALOG_DATA` is always present, adding optional breaks things — design for both modes from the start
- Pre-populating must happen _after_ the form is created — `form.patchValue` in `ngOnInit` or `afterNextRender`
- Don't let the user change the Firestore document `id` — it's not in the form at all
- Live updates via `collectionData` mean if another client edits the user while the dialog is open, your form is stale — acceptable for a take-home, but worth mentioning in README trade-offs

**Definition of done:**

- [ ] Every acceptance criterion above is checked
- [ ] All manual test steps pass
- [ ] Tests written and passing: UST-08, UST-09, FORM-09, FORM-10
- [ ] Dialog component handles both add and edit modes cleanly (no duplicate code path)
- [ ] No console errors or warnings
- [ ] `npm run lint` and `npm run format` both pass cleanly
- [ ] Committed: `feat: edit user via shared dialog`
- [ ] Gate check: Opening the dialog in edit mode, cancelling, and opening in add mode immediately after — form is empty, not retaining edit data.

---

## FEAT-06: Enable / disable user

**Goal:** A slide toggle on each row flips the user's `disabled` flag, with visual feedback on the row.

**Depends on:** FEAT-02 (rows to toggle).
**Enables:** —

**Prerequisites:** FEAT-02 working

**Files touched:**

- `src/app/pages/users/users.component.html` — add `<mat-slide-toggle>` per row
- `src/app/pages/users/users.component.ts` — add `onToggleDisabled(user, checked)` handler
- `src/app/pages/users/users.component.scss` — disabled row styling

**Acceptance criteria:**

- [ ] Slide toggle per row, checked when user is _enabled_ (i.e. `!user.disabled`)
- [ ] Toggling fires `usersService.setDisabled(id, !checked)`
- [ ] Disabled rows are visually greyed (e.g. `opacity: 0.55`)
- [ ] Snackbar: "User enabled" or "User disabled"
- [ ] Works reliably across multiple rapid toggles
- [ ] Tooltip on toggle: "Enable user" / "Disable user"

**Implementation notes:**

- Use the `change` event, not `ngModel` or two-way binding — signal-derived lists don't play nicely with two-way binding on iterated items.
- Handler: `onToggleDisabled(user: User, event: MatSlideToggleChange) { this.usersService.setDisabled(user.id, !event.checked); }`
- SCSS:

```scss
&__row {
  transition: opacity 150ms ease;
  &--disabled {
    opacity: $disabled-opacity;
  }
}
```

- Toggle checked state derives from `!user.disabled` — invert your thinking carefully to avoid bugs.

**Manual test:**

1. Toggle alice off → row greys → Firestore shows `disabled: true` → snackbar "User disabled"
2. Toggle alice on → row returns to normal → `disabled: false`
3. Rapid-fire toggle 5 times — final state correct
4. Disable alice, then edit her — dialog still opens fine (disabled doesn't prevent editing)

**Gotchas:**

- `MatSlideToggleChange` has `checked` and `source` — use `checked`
- Don't bind to `user.disabled` directly in the template in a way that mutates — always go through the service
- The `opacity` change looks cheap without a `transition` — add 150ms ease
- Snackbars stacking if user toggles many — `MatSnackBar.dismiss()` before showing or accept the queue

**Definition of done:**

- [ ] Every acceptance criterion above is checked
- [ ] All manual test steps pass
- [ ] Tests written and passing: UST-10, UST-11, INT-09, INT-11
- [ ] No console errors or warnings
- [ ] `npm run lint` and `npm run format` both pass cleanly
- [ ] Committed: `feat: enable/disable users with slide toggle`
- [ ] Gate check: Toggling 5+ times rapidly settles on the correct final state in Firestore.

---

## FEAT-07: Delete user via Cloud Function

**Goal:** Click delete, confirm in a dialog, Cloud Function deletes the doc, row disappears via live update.

**Depends on:** FEAT-02 (rows to delete), FEAT-03 (dialog patterns as a template).
**Enables:** Produces the reusable `ConfirmDialogComponent` — keep its API generic (`{ title, message, confirmText, confirmColor }`) so it's useful elsewhere.

**Prerequisites:** FEAT-02 and FEAT-03 working. Functions deployed (or deferred to FEAT-10 — see Gotchas).

**Files touched:**

- `functions/src/index.ts` — `deleteUser` v2 `onCall` function
- `functions/package.json` — confirm `firebase-functions` v4+, `firebase-admin` v12+
- `functions/tsconfig.json` — confirm strict mode
- `src/app/components/confirm-dialog/confirm-dialog.component.ts` / `.html` — new reusable confirm dialog
- `src/app/pages/users/users.component.ts` — add `onDelete(user)` handler
- `src/app/pages/users/users.component.html` — add delete icon button per row

**Acceptance criteria:**

- [ ] Delete icon button (`<mat-icon>delete</mat-icon>`) on each row with `aria-label="Delete user"`
- [ ] Clicking opens a confirm dialog: title "Delete user?", body "This will permanently delete alice123. This cannot be undone."
- [ ] Confirm → calls `usersService.deleteUser(id)` which calls the Cloud Function
- [ ] Cancel → nothing happens
- [ ] Row disappears from the list after deletion (via live update)
- [ ] Snackbar: "User deleted" on success, "Failed to delete user" on error
- [ ] Cloud Function logs show the invocation
- [ ] Attempting a direct Firestore delete from the browser console is rejected by rules

**Implementation notes:**

- Cloud Function:

```ts
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

initializeApp();

export const deleteUser = onCall<{ id: string }>(async (request) => {
  const { id } = request.data;
  if (!id || typeof id !== 'string') {
    throw new HttpsError('invalid-argument', 'id is required');
  }
  await getFirestore().doc(`users/${id}`).delete();
  return { ok: true as const };
});
```

- Confirm dialog is a reusable component: accepts `{ title, message, confirmText, confirmColor }` via `MAT_DIALOG_DATA`, closes with `true`/`false`.
- Handler pattern:

```ts
async onDelete(user: User) {
  const ref = this.dialog.open(ConfirmDialogComponent, {
    data: { title: 'Delete user?', message: `This will permanently delete ${user.username}.`, confirmText: 'Delete', confirmColor: 'warn' }
  });
  const confirmed = await firstValueFrom(ref.afterClosed());
  if (!confirmed) return;
  try {
    await this.usersService.deleteUser(user.id);
    this.snackBar.open('User deleted', 'Close', { duration: 3000 });
  } catch {
    this.snackBar.open('Failed to delete user', 'Close', { duration: 5000 });
  }
}
```

**Manual test:**

1. Click delete on alice → confirm dialog → click Delete → row disappears, snackbar shows
2. Click delete on bob → click Cancel → bob still there
3. Open Firebase Console → Functions → Logs → see `deleteUser` invocation with alice's ID
4. Open browser console on deployed app → try `firebase.firestore().doc('users/bob').delete()` → permission denied

**Gotchas:**

- V2 `onCall` shape is different from v1 (`request.data` vs just `data`) — check your imports
- Generics on `httpsCallable<Input, Output>` matter for type safety
- Must `npm install` inside `functions/` separately from the Angular app
- `initializeApp()` must be called exactly once — at module level is fine
- Admin SDK bypasses security rules — that's _why_ the function works even though rules say `allow delete: if false`
- First deploy of a v2 function takes 2–3 minutes and may fail on first try if Cloud Run APIs aren't enabled — retry
- Don't forget `await` on `fn({ id })` — the promise resolves when the function returns

**Definition of done:**

- [ ] Every acceptance criterion above is checked
- [ ] All manual test steps pass
- [ ] Tests written and passing: UST-12, UST-13, CONF-01 through CONF-04, INT-06, INT-07, INT-08
- [ ] Direct Firestore delete attempt from browser console returns permission-denied
- [ ] Cloud Function logs show the invocation in Firebase Console
- [ ] `ConfirmDialogComponent` API is generic enough to reuse for non-delete confirmations
- [ ] No console errors or warnings
- [ ] `npm run lint` and `npm run format` both pass cleanly
- [ ] Committed: `feat: delete users via cloud function with confirm dialog`
- [ ] Gate check: End-to-end round trip works — UI delete → function invokes → doc removed → live query updates UI.

---

## FEAT-08: Polish baseline (states, a11y, role chips, tokens)

**Goal:** Loading / empty / error states everywhere, SCSS tokens in place, role chips styled, disabled rows visually distinct, no a11y gaps. (Theme system → FEAT-08b. Comprehensive responsive treatment → FEAT-08c.)

**Depends on:** FEAT-01 through FEAT-07 all working. All core functionality green before polish.
**Enables:** FEAT-08b (theme builds on tokens), FEAT-08c (responsive uses breakpoint tokens), FEAT-09 (differentiator builds on consistent visual baseline).

**Prerequisites:** FEAT-01 through FEAT-07 all working

**Files touched:**

- `src/styles/_tokens.scss`, `src/styles/_mixins.scss` — create
- `src/styles.scss` — add `@use` imports
- All component SCSS files — replace magic numbers with tokens, add nesting
- `src/app/pages/users/users.component.html` — loading spinner, empty state, error state
- All icon-only buttons — add `aria-label`

**Acceptance criteria:**

- [ ] `MatProgressSpinner` visible while the users query is loading
- [ ] Distinct empty state: "No users yet. Click 'Add User' to get started."
- [ ] Filtered-empty state: "No users match 'xyz'"
- [ ] Error state: caught service errors surface as snackbars with retry
- [ ] Role chips use SCSS mixin with per-role colour (admin red, editor blue, viewer grey)
- [ ] Disabled rows greyed via `opacity: 0.55` with smooth transition
- [ ] Every icon-only button has `aria-label` or `matTooltip`
- [ ] SCSS uses `@use` not `@import`
- [ ] At least one mixin genuinely used (role-chip)
- [ ] `_tokens.scss` includes breakpoint tokens (`$breakpoint-mobile: 599px`, `$breakpoint-tablet: 959px`) for FEAT-08c to consume
- [ ] All design tokens use semantic names (`--color-surface`, `--space-md`) not hardcoded values — sets up FEAT-08b
- [ ] Lighthouse accessibility score ≥ 90 on default (light) theme
- [ ] No console errors or warnings in production build
- [ ] `npm run lint` and `npm run format` both pass cleanly

**Implementation notes:**

- See `AGENTS.md` (Code conventions → SCSS) for tokens/mixins/`@use` requirements; the implementation lives in `_tokens.scss` and `_mixins.scss`.
- **Loading state pattern (locked):** wire it off the raw observable with a `tap(() => loading.set(false))` _before_ `toSignal`, in the service. Don't use the `effect` version — it's fragile because `[].length >= 0` is always true, so it fires on the initial empty value, not on first real emission. The `tap` runs exactly once on first stream emission.

```ts
// in users.service.ts
private readonly _loading = signal(true);
readonly loading = this._loading.asReadonly();

readonly users = toSignal(
  collectionData(this.usersQuery, { idField: 'id' }).pipe(
    tap(() => this._loading.set(false))
  ),
  { initialValue: [] as User[] }
);
```

- Define tokens that anticipate theming: use semantic names (`--color-surface`, `--color-text-primary`) not raw colours (`--color-grey-200`). FEAT-08b will populate these against Material's `light-dark()` outputs.
- Define breakpoint tokens up front so FEAT-08c doesn't have to retrofit them into existing SCSS.
- `matTooltip` on icon buttons doubles as `aria-label` for screen readers when paired with `aria-label`.

**Manual test:**

1. Chrome DevTools → Network → throttle "Slow 3G" → refresh → spinner visible before users arrive
2. Delete all users → see "No users yet" empty state
3. With users, search "xyz" → see "No users match 'xyz'"
4. Kill your network → try to add user → error snackbar
5. Lighthouse audit on deployed URL → Accessibility ≥ 90
6. Tab through the page with keyboard only → focus order makes sense, all actions reachable

**Gotchas:**

- `@for` has a built-in `@empty` block — use it for the empty state
- Loading signal can flicker if you're not careful — debouncing the `false` flip by 100ms avoids a visible blink
- `@use` is not a drop-in replacement for `@import` — you need explicit namespaces (`@use 'tokens' as *;`)
- Material's default theming doesn't support fully custom per-role chip colours — the mixin approach in the SCSS section bypasses this
- `aria-label` on `<button mat-icon-button>` is the accessible text — visible icon alone isn't enough
- Don't hardcode hex colours in component SCSS — always reference tokens, otherwise FEAT-08b will have to retrofit them

**Definition of done:**

- [ ] Every acceptance criterion above is checked
- [ ] All manual test steps pass
- [ ] SCSS uses `@use` not `@import` (project-wide)
- [ ] At least one mixin genuinely used (role-chip recommended)
- [ ] `_tokens.scss` and `_mixins.scss` exist and are consumed by component SCSS
- [ ] Breakpoint tokens defined in `_tokens.scss` ready for FEAT-08c to use
- [ ] All icon-only buttons have both `aria-label` and `matTooltip`
- [ ] No hardcoded hex values in component SCSS — all colours go through tokens
- [ ] Lighthouse accessibility score ≥ 90 on the users page
- [ ] No console errors or warnings
- [ ] `npm run lint` and `npm run format` both pass cleanly
- [ ] Committed: `feat: polish states, a11y, and design tokens`
- [ ] Gate check: A tester who has never seen the app can use every feature without getting stuck.

---

## FEAT-08b: Theme system (light / dark / system)

**Goal:** A theme toggle in the toolbar lets the user switch between light, dark, and system-default. Material components, the app's own SCSS, and overlays (dialog, snackbar) all switch together. Choice persists via `localStorage`. Default on first visit is "system".

**Depends on:** FEAT-08 (token system in place; tokens use semantic names ready to be themed).
**Enables:** —

**Prerequisites:** FEAT-08 done; `_tokens.scss` uses semantic names; component SCSS has no hardcoded hex values

**Files touched:**

- `src/styles.scss` — `mat.theme()` mixin call with `theme-type: color-scheme`; set `color-scheme: light dark` on `<html>`
- `src/styles/_tokens.scss` — extend with `light-dark()` semantic tokens that mirror Material's M3 scheme
- `src/app/services/theme.service.ts` — new service: signals for current preference + resolved theme, `localStorage` persistence, `prefers-color-scheme` listener
- `src/app/components/theme-toggle/theme-toggle.component.ts` / `.html` / `.scss` — new toolbar component (icon button with menu: Light / Dark / System)
- `src/app/app.html` — add `<app-theme-toggle>` to the `<mat-toolbar>` (right side)
- `index.html` — add a tiny inline `<script>` in `<head>` that reads `localStorage` and applies the right `color-scheme` to `<html>` _before_ Angular boots (prevents flash of wrong theme on initial load)

**Acceptance criteria:**

- [ ] Theme toggle button visible in toolbar with `aria-label="Theme"` and `matTooltip="Switch theme"`
- [ ] Click opens a `MatMenu` with three options: Light, Dark, System (with sun / moon / monitor icons)
- [ ] Selecting a theme updates the page immediately — Material components, app surfaces, text, borders all switch together
- [ ] Selecting "System" makes the app track the OS-level `prefers-color-scheme`; toggling the OS preference flips the app live without reload
- [ ] Choice persists across hard refresh
- [ ] First visit (no `localStorage` value) defaults to "System"
- [ ] No flash of wrong theme on page load (FOUC) — the inline `<head>` script applies `color-scheme` before paint
- [ ] Material overlays (dialog, snackbar) inherit the theme — open the Add User dialog in dark mode and confirm it's dark
- [ ] Currently-active option in the menu shows a check mark or matching icon highlight
- [ ] Toggle is keyboard accessible — Tab to it, Enter opens menu, arrow keys navigate options, Enter selects
- [ ] Lighthouse accessibility score still ≥ 90 in dark mode
- [ ] Contrast ratios still meet WCAG AA in both themes (spot-check role chips and disabled rows — these are the most likely to break)

**Implementation notes:**

```scss
// src/styles.scss
@use '@angular/material' as mat;

html {
  color-scheme: light dark;
  @include mat.theme(
    (
      color: (
        primary: mat.$azure-palette,
        tertiary: mat.$blue-palette,
        theme-type: color-scheme,
        // emits light-dark() values
      ),
      typography: Roboto,
      density: 0,
    )
  );
}

html[data-theme='light'] {
  color-scheme: light;
}
html[data-theme='dark'] {
  color-scheme: dark;
}
// 'system' = no data-theme attribute, color-scheme stays 'light dark'
```

```ts
// src/app/services/theme.service.ts
export type ThemePreference = 'light' | 'dark' | 'system';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly STORAGE_KEY = 'theme-preference';
  private readonly mq = matchMedia('(prefers-color-scheme: dark)');

  readonly preference = signal<ThemePreference>(this.load());

  readonly resolvedTheme = computed<'light' | 'dark'>(() => {
    const p = this.preference();
    if (p !== 'system') return p;
    return this.systemDark() ? 'dark' : 'light';
  });

  // Reactive mirror of the matchMedia state for `system` mode
  private readonly systemDark = signal(this.mq.matches);

  constructor() {
    effect(() => {
      const p = this.preference();
      const html = document.documentElement;
      if (p === 'system') {
        html.removeAttribute('data-theme');
      } else {
        html.setAttribute('data-theme', p);
      }
      localStorage.setItem(this.STORAGE_KEY, p);
    });

    this.mq.addEventListener('change', (e) => this.systemDark.set(e.matches));
  }

  set(preference: ThemePreference) {
    this.preference.set(preference);
  }

  private load(): ThemePreference {
    const v = localStorage.getItem(this.STORAGE_KEY);
    return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
  }
}
```

```html
<!-- index.html, in <head>, before any other scripts -->
<script>
  (function () {
    try {
      var pref = localStorage.getItem('theme-preference');
      if (pref === 'light' || pref === 'dark') {
        document.documentElement.setAttribute('data-theme', pref);
      }
    } catch (e) {}
  })();
</script>
```

- The inline script must be tiny and synchronous — it runs before Angular boots, so no Angular APIs are available.
- `theme-type: color-scheme` is the M3 way to emit `light-dark()` CSS values automatically. Confirms support in `material.angular.dev/guide/theming`.
- Use `MatMenu` not `MatSelect` for the toggle — a menu reads better for a tri-state action.

**Manual test:**

1. Hard refresh in incognito → defaults to system theme; flip the OS theme → app follows live
2. Click theme toggle → choose Dark → page goes dark, including the toolbar and any open dialog
3. Hard refresh → page comes back dark (preference persisted)
4. Click theme toggle → choose Light → page goes light → hard refresh → still light
5. Click theme toggle → choose System → flip the OS theme back and forth → app follows
6. Open the Add User dialog in dark mode → dialog is dark, not stuck in light mode
7. Open a snackbar in dark mode (delete a user) → snackbar is dark
8. DevTools → Lighthouse → accessibility score in dark mode ≥ 90
9. Reload the page slowly with throttled CPU → no flash-of-light-theme before dark applies (the inline script handles this)

**Gotchas:**

- **FOUC (flash of unstyled content / wrong theme)** is the classic trap — Angular bootstraps after CSS is applied, so without the inline `<head>` script the page paints in the default theme for ~100–200ms before the service runs. The inline `<script>` is non-negotiable.
- Material 3 overlays (`MatDialog`, `MatSnackBar`) used to need `OverlayContainer` class manipulation in M2; in M3 they read `color-scheme` from `<html>` and switch automatically. **Verify by manual test** — if a dialog is stuck in light mode, the M2-style fix is to add `data-theme="dark"` to `OverlayContainer.getContainerElement()`.
- Don't use `localStorage.setItem` outside the `effect()` — keeps a single side-effect path.
- Don't use a two-state toggle (boolean) — three states (light/dark/system) is the modern norm.
- `matchMedia('(prefers-color-scheme: dark)').addEventListener('change', ...)` works in all current browsers; the legacy `addListener` is unnecessary on Angular 20's supported browser set.
- If you want the toggle to feel snappier on slow devices, consider `view-transition-name` for a CSS view transition on the body when theme changes — out of scope for FEAT-08b but a nice touch.
- Don't theme custom role-chip colours via tokens that lose their distinctiveness in dark mode — `admin red` should still read as "alert/important" in dark; tweak the dark-mode chip colours in the role-chip mixin.

**Definition of done:**

- [ ] Every acceptance criterion above is checked
- [ ] All manual test steps pass (including the FOUC check)
- [ ] Tests written and passing: THEME-01..THEME-06 (see `test-plan.md`)
- [ ] Material dialog and snackbar visually verified in dark mode
- [ ] Role chips legible in both themes
- [ ] No console errors or warnings
- [ ] `npm run lint` and `npm run format` both pass cleanly
- [ ] Committed: `feat: light/dark/system theme toggle with persistence`
- [ ] Gate check: Hard refresh in dark mode does not flash light before going dark.

---

## FEAT-08c: Comprehensive responsive layout

**Goal:** App looks intentional at phone, tablet, and desktop sizes. Layout shifts at 600px (table → cards) and again at 960px (compact → comfortable). Everything is reachable and tap-target-sized on mobile.

**Depends on:** FEAT-08 (breakpoint tokens defined), DEC-20b (table/card grid swap pattern), DEC-32 (breakpoint values).
**Enables:** —

**Prerequisites:** FEAT-08 done; breakpoint tokens (`$breakpoint-mobile: 599px`, `$breakpoint-tablet: 959px`) exist in `_tokens.scss`

**Files touched:**

- `src/app/pages/users/users.component.scss` — media queries for header reflow, table → card swap, spacing scale per breakpoint
- `src/app/pages/users/users.component.html` — emit both the table and card-grid templates; CSS hides the inappropriate one per breakpoint
- `src/app/components/user-form-dialog/user-form-dialog.component.scss` — full-width on mobile
- `src/app/app.component.scss` — toolbar reflow on narrow screens (theme toggle remains visible)
- `src/styles/_mixins.scss` — optional `@mixin respond-to($bp)` helper

**Acceptance criteria:**

- [ ] At ≥960px (desktop): `MatTable` with comfortable spacing; page header on a single row with Add / Export / Search / Theme toggle laid out with breathing room
- [ ] At 600–959px (tablet): `MatTable` with compact spacing; page header still single row but tighter
- [ ] At <600px (mobile): card grid replaces the table (per DEC-20b); page header stacks — Search on its own row, action buttons in a row below
- [ ] No horizontal scroll at 360px (iPhone SE), 768px (iPad portrait), or 1024px+
- [ ] All interactive elements are ≥44×44px tap targets on mobile
- [ ] `MatDialog` is full-width minus 16px gutters on mobile
- [ ] Toolbar still shows the theme toggle and any branding at all widths
- [ ] Card grid items show the same data as table rows (username, role chip, disabled toggle, edit / delete buttons, created date)
- [ ] Card grid is single-column at 360px, two columns at ~480px+ where it fits
- [ ] Layout doesn't jank when resizing across the breakpoint — visual transitions (e.g. spacing changes) feel intentional
- [ ] Tested at 360px, 480px, 600px, 768px, 960px, 1280px, 1920px in DevTools

**Implementation notes:**

```scss
// src/styles/_mixins.scss
@use 'tokens' as *;

@mixin respond-to($breakpoint) {
  @if $breakpoint == 'mobile' {
    @media (max-width: #{$breakpoint-mobile}) {
      @content;
    }
  } @else if $breakpoint == 'tablet-up' {
    @media (min-width: #{$breakpoint-mobile + 1}) {
      @content;
    }
  } @else if $breakpoint == 'desktop-up' {
    @media (min-width: #{$breakpoint-tablet + 1}) {
      @content;
    }
  }
}
```

```scss
// users.component.scss (excerpt)
.users-page {
  &__header {
    display: flex;
    gap: $space-md;
    align-items: center;

    @include respond-to('mobile') {
      flex-direction: column;
      align-items: stretch;
    }
  }

  &__table {
    display: block;
  }
  &__cards {
    display: none;
  }

  @include respond-to('mobile') {
    &__table {
      display: none;
    }
    &__cards {
      display: grid;
      gap: $space-sm;
      grid-template-columns: 1fr;
    }
  }
}
```

- Both the `<table mat-table>` and the `<div class="users-page__cards">` exist in the template at all times — CSS controls visibility. This avoids destroying and recreating the DOM at the breakpoint, which would re-trigger `MatTable`'s init logic.
- Use `gap` not margins for spacing between flex/grid items. Modern, consistent.
- Don't use a JS-based breakpoint observer (e.g. `@angular/cdk/layout`'s `BreakpointObserver`) — for this scope CSS is simpler and faster.
- Touch targets: Material's `mat-icon-button` is 40×40 by default; bump to `--mat-icon-button-state-layer-size: 48px` on mobile if needed.

**Manual test:**

1. DevTools → toggle device toolbar → set to iPhone SE (375×667) → page is usable, no horizontal scroll, cards instead of table, header stacked
2. Set to iPad portrait (768×1024) → table visible, header tighter than desktop
3. Set to laptop (1366×768) → comfortable desktop layout
4. Drag the viewport from 1400 down to 320 slowly → layout transitions at 960 and 600 feel intentional, no janky reflows
5. On mobile width, open Add User dialog → dialog is full-width minus small gutters
6. On mobile width, tap the search input, Add button, theme toggle, edit, delete, slide toggle on a card → every target is comfortable to hit
7. Rotate orientation in DevTools (e.g. iPhone landscape 667×375) → page adapts (this is treated as tablet width, table re-appears)

**Gotchas:**

- **Sass interpolation in media queries:** `@media (max-width: $breakpoint-mobile)` is **wrong** if `$breakpoint-mobile` includes units. Use `@media (max-width: #{$breakpoint-mobile})` or define the token without units and add `px` in the media query. Get this wrong and the media query silently fails to match.
- **Both layouts in the DOM:** rendering both the `<table>` and the card grid means `MatTable`'s data source is bound twice if you're not careful. Bind the data source to one source-of-truth signal and let CSS handle visibility.
- **Card-grid keyboard order:** when the table is hidden via CSS, screen readers and keyboard users may still hit those elements. Use `display: none` (not `visibility: hidden`) — it removes from the a11y tree.
- **Snap to common widths during testing.** Don't only test the bizarre ones. The breakpoints exist to handle real device widths (375, 414, 768, 1024, 1280).
- **Material's `MatTable` overflows on mobile by default** — that's what the swap is for; don't paper over with `overflow-x: auto` when you have card grid as the right pattern.

**Definition of done:**

- [ ] Every acceptance criterion above is checked
- [ ] All manual test steps pass at every listed width
- [ ] Tests written and passing: RESP-01..RESP-04 (see `test-plan.md`)
- [ ] No horizontal scroll at any tested width
- [ ] Touch targets ≥44px confirmed on mobile via DevTools "Show rulers"
- [ ] Both layouts render the same data (no card-only or table-only fields)
- [ ] No console errors or warnings
- [ ] `npm run lint` and `npm run format` both pass cleanly
- [ ] Committed: `feat: responsive layout for mobile, tablet, and desktop`
- [ ] Gate check: Hand the deployed URL to someone on their phone — they can use every feature without rotating to landscape or pinch-zooming.

---

## FEAT-09: Additional Functionality — CSV export of filtered users

**Goal:** A toolbar button exports the current (filtered) user list as a properly-escaped CSV download.

**Depends on:** FEAT-04 (search/filter — export respects current filter), FEAT-02 (list to export).
**Enables:** —

**Prerequisites:** FEAT-04 working, at least 5 users in the list to make the export meaningful

**Files touched:**

- `src/app/utils/csv.util.ts` — new pure-function module with `toCsv(users)` and `escapeCell(value)`
- `src/app/utils/csv.util.spec.ts` — unit tests for the formatter (escaping, header, ISO date)
- `src/app/pages/users/users.component.ts` — `exportCsv()` handler
- `src/app/pages/users/users.component.html` — Export button in page header next to Add User

**Acceptance criteria:**

- [ ] "Export CSV" button in page header with `download` icon, `aria-label="Export users to CSV"`, and `matTooltip`
- [ ] Click triggers a download named `users-YYYY-MM-DD.csv` (today's date, ISO format)
- [ ] CSV header row: `username,role,disabled,createdAt`
- [ ] Each data row contains the four fields, in that order
- [ ] `createdAt` formatted as ISO 8601 (e.g. `2026-04-25T14:32:08.000Z`) — machine-readable, not the human-friendly display format
- [ ] Export respects the **current search filter** — if user has searched "admin", only admins are exported
- [ ] Empty filtered list → button is disabled (don't download an empty CSV)
- [ ] CSV opens correctly in Excel, Google Sheets, and Numbers — no garbled cells, no off-by-one columns
- [ ] Special characters in username (commas, double-quotes, newlines) are escaped per RFC 4180
- [ ] Disabled state survives a hard refresh of the page (no client-only state)

**Implementation notes:**

The whole feature is a pure function plus a download trigger. No services touched, no Firestore round-trip.

```ts
// src/app/utils/csv.util.ts
import { User } from '../models/user';

const HEADER = ['username', 'role', 'disabled', 'createdAt'] as const;

export function toCsv(users: readonly User[]): string {
  const rows = users.map((u) => [
    u.username,
    u.role,
    String(u.disabled),
    u.createdAt.toDate().toISOString(),
  ]);
  return [HEADER, ...rows].map((row) => row.map(escapeCell).join(',')).join('\r\n');
}

export function escapeCell(value: string): string {
  // RFC 4180: wrap in quotes if value contains comma, quote, CR, or LF.
  // Inside the wrapped value, double any existing quotes.
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}
```

```ts
// in users.component.ts
import { toCsv } from '../../utils/csv.util';

exportCsv(): void {
  const csv = toCsv(this.filteredUsers());
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const today = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
  const link = document.createElement('a');
  link.href = url;
  link.download = `users-${today}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
```

- The button's disabled state binds to `filteredUsers().length === 0`.
- No third-party CSV library needed — RFC 4180 escaping is ~5 lines.
- No streaming needed — the dataset is at most a few dozen rows.

**Manual test:**

1. Click Export → file downloads as `users-YYYY-MM-DD.csv`
2. Open in Excel/Sheets → header row + one row per user, four columns, no garbling
3. Search "admin" → click Export → CSV contains only admin users
4. Add a user with username `tricky,"name"` (commas + quotes) → Export → row in CSV is `"tricky,""name""",...` — parses correctly when reopened
5. Search "xyz" (no matches) → Export button is disabled
6. Add a user with a username containing a newline (try `alice\nbob` if the validator allows; if not, this case is moot — the validator pattern blocks it)

**Gotchas:**

- Don't generate the CSV via Cloud Function — overkill for this scope. Pure client-side.
- Don't use a third-party CSV library — five-line RFC 4180 escaping is well within scope.
- `URL.revokeObjectURL` after the click is the polite cleanup; without it the blob lingers in memory until the tab closes (harmless here, but worth doing).
- Safari sometimes blocks programmatic downloads outside of a user gesture — the click handler is fired from a real user click, so this is fine, but don't wrap the `link.click()` in a `setTimeout`.
- The `download` attribute is honoured on same-origin blob URLs in all modern browsers — no IE/Edge-Legacy fallback needed.
- ISO date in the filename, not human-readable — easier to sort multiple exports in a folder.

**Definition of done:**

- [ ] Every acceptance criterion above is checked
- [ ] All manual test steps pass
- [ ] Tests written and passing for `toCsv` and `escapeCell`: header row, plain row, comma in value, double-quote in value, multiple rows, disabled boolean, ISO date format
- [ ] CSV opens cleanly in Excel and Google Sheets
- [ ] Button disabled state correctly reflects empty filtered list
- [ ] No console errors or warnings
- [ ] `npm run lint` and `npm run format` both pass cleanly
- [ ] Committed: `feat: csv export of filtered user list`
- [ ] Gate check: Named in the README Features or Trade-offs section as a deliberate "extra" — the brief invited "any functionality you see fit" and this is the answer.

---

## FEAT-09b: Additional Functionality — Sortable table columns

**Goal:** Users can click column headers to sort the table by username, role, or created date; sort applies on top of the existing search filter and is reflected in CSV export.

**Depends on:** FEAT-09 (CSV export uses `filteredUsers()`, which is the same signal being updated here).
**Enables:** Nothing blocked on this — it's a polish/usability feature added after the core build.

**Prerequisites:**

- FEAT-09 complete (CSV export wired to `filteredUsers()`)

**Files touched:**

- `src/app/pages/users/users.component.ts` — add `MatSortModule`, `Sort` import; add `sortState` signal; update `filteredUsers` computed; add `onSortChange` method
- `src/app/pages/users/users.component.html` — add `matSort` + `(matSortChange)` to table; add `mat-sort-header` to username, role, createdAt headers
- `src/app/pages/users/users.component.spec.ts` — update `makeUser` mock to include `toMillis`; add SORT-01–06 test cases
- `README.md` — add Sort and CSV export to Features list; remove stale "CSV not yet implemented" trade-off note
- `design-decisions.md` — add DEC-33
- `feature-specs.md` — this file
- `test-plan.md` — add SORT test group (§5.8b) and row in execution order table

**Acceptance criteria:**

- [ ] Clicking a sortable column header the first time sorts ascending; clicking again sorts descending; clicking a third time resets to Firestore order
- [ ] Sortable columns: **Username**, **Role**, **Created** — sort arrow appears on hover/active
- [ ] Status and Actions columns have no sort header and are not clickable
- [ ] Sort is applied to the already-filtered set — sort + search interact correctly in both directions
- [ ] `exportCsv()` downloads rows in the active sort order (no extra wiring — it reads `filteredUsers()`)
- [ ] On mobile (card grid), no sort UI is visible — consistent with the CSS-visibility approach (table hidden below 600 px)
- [ ] No network requests triggered by sort — purely client-side

**Implementation notes:**

- Use `(matSortChange)` event binding on `<table matSort>` rather than `@ViewChild(MatSort)`. The event flows through Angular's binding mechanism and triggers zoneless CD via signal mutation. See DEC-33.
- `sortState` is a signal typed as `Sort` (from `@angular/material/sort`). Default is `{ active: '', direction: '' }` which the `filteredUsers` computed treats as "no sort active" — Firestore `createdAt` desc order is preserved.
- The computed chains: filter first (existing search logic), then sort. Spread the filtered array before sorting (`[...result].sort(...)`) to avoid mutating the signal's array in place.
- Sort comparators: `username` / `role` use `localeCompare`; `createdAt` uses `toMillis()` subtraction. The `makeUser` mock in the spec must expose `toMillis` or the `createdAt` sort tests will throw.
- `MatSortModule` must be added to the component's `imports` array (standalone component).

**Manual test:**

1. `ng serve` → open `http://localhost:4200`
2. Click **Username** header → rows sort A→Z, arrow points up
3. Click **Username** again → rows sort Z→A, arrow points down
4. Click **Username** a third time → arrow disappears, rows return to newest-first order
5. Repeat steps 2–4 for **Role** and **Created**
6. Sort by username asc → type a search term → confirm filtered results stay sorted
7. Clear search → confirm all rows still sorted
8. Sort by role → click Export CSV → open the downloaded file → confirm rows are in role sort order
9. Resize browser below 600 px → confirm no sort arrows appear in the card grid
10. Inspect **Status** and **Actions** header cells → confirm no arrow icon, no pointer cursor

**Gotchas:**

- Don't use `@ViewChild(MatSort)` + subscribe to `sortChange` — imperative subscriptions don't notify zoneless CD. Use `(matSortChange)` event binding instead (DEC-33).
- `mat-sort-header` must go on `<th mat-header-cell *matHeaderCellDef mat-sort-header>` — if the `matColumnDef` container doesn't match a key in the `MatSort` parent, Material will throw a console error about a missing sort header.
- The `Timestamp` mock in the spec needs `toMillis()` added — the existing mock only had `toDate()`. Update `makeUser` so all existing tests keep passing (the new method is only called by the sort path).
- Stable sort is not guaranteed when two rows have identical values for the active column — this is acceptable at the current dataset size.

**Definition of done:**

- [x] `matSort` + `(matSortChange)` on table element
- [x] `mat-sort-header` on username, role, createdAt headers only
- [x] `sortState` signal drives sorting inside `filteredUsers` computed
- [x] DEC-33 added to design-decisions.md
- [x] SORT-01–06 tests passing
- [x] README updated

**Commit:** `feat: sortable table columns via signal + MatSort event binding`

---

## FEAT-9c: Additional Functionality — Show / hide disabled users

**Goal:** A toggle in the page header lets the user hide disabled accounts from the list; the filter composes with search and sort.

**Depends on:** FEAT-09b (`filteredUsers` computed already chains filter → sort; this adds a third stage).
**Enables:** Nothing blocked — this is a usability polish feature.

**Prerequisites:** FEAT-09b complete.

**Files touched:**

- `src/app/pages/users/users.component.ts` — add `showDisabled` signal; update `filteredUsers` computed; add `onToggleShowDisabled` handler
- `src/app/pages/users/users.component.html` — add `MatSlideToggle` to page header; update empty-state blocks to 3-branch `@if`
- `src/app/pages/users/users.component.spec.ts` — extend `makeUser` helper with optional `disabled` param; add DISABLED-01–06 describe block
- `src/app/pages/users/users.component.integration.spec.ts` — fix INT-09 toggle selector; add INT-14
- `design-decisions.md` — add DEC-34
- `feature-specs.md` — this file
- `test-plan.md` — add §3.8, INT-14 row, §5.8c manual QA, FEAT-9c row in execution table
- `README.md` — add "Filter disabled" feature bullet

**Acceptance criteria:**

- [ ] "Include disabled" slide toggle in the page header, between the search bar and the Export button
- [ ] Toggle on (default): all users shown, including disabled accounts
- [ ] Toggle off: disabled users hidden immediately; only enabled users remain in the list
- [ ] Toggling updates both the table and the card grid (same `filteredUsers()` signal drives both)
- [ ] Toggle off + active search: both filters compose — only enabled users matching the search term are shown
- [ ] Toggle off + active sort: sort applies to the enabled-only subset
- [ ] CSV export with toggle off: downloaded file contains only enabled users
- [ ] Empty state with toggle off and all users disabled: "No enabled users." message
- [ ] State resets to "show all" on page reload (not persisted)
- [ ] Toggle has `aria-label="Include disabled users"` and is keyboard accessible

**Implementation notes:**

The filter is wired the same way as search and sort — a signal feeds a `computed`:

```ts
readonly showDisabled = signal(true);

readonly filteredUsers = computed(() => {
  const term = this.searchTerm().trim().toLowerCase();
  const { active, direction } = this.sortState();

  let result = this.showDisabled()
    ? this.users()
    : this.users().filter((u) => !u.disabled);

  if (term) {
    result = result.filter(
      (u) => u.username.toLowerCase().includes(term) || u.role.toLowerCase().includes(term),
    );
  }

  if (!active || !direction) return result;

  return [...result].sort((a, b) => { /* ...same as before... */ });
});
```

- Disabled filter runs _before_ search so the two don't interfere with the result count.
- `MatSlideToggleModule` is already imported in the component — no new imports needed.
- The header toggle is the first `MatSlideToggle` in the DOM (before per-row toggles). INT-09 queries for the per-row toggle using `By.css('tr[mat-row]')` as a scoping ancestor to avoid selecting the header toggle.
- Empty-state copy: the `@if` chain goes `users.length === 0` → `searchTerm()` → fallback `"No enabled users."`. The fallback only fires when `showDisabled()` is `false` and the list is empty; it can't be reached otherwise because the filter only removes users when active.
- Don't persist the toggle state to `localStorage` — per-session is the right UX; "show all" on reload is always a safe starting state (DEC-34).

**Manual test:**

1. `ng serve` → seed at least one disabled user (toggle it off via the per-row toggle)
2. Uncheck "Include disabled" → disabled user(s) disappear immediately
3. Re-check "Include disabled" → disabled user(s) return
4. Uncheck + type a username in search → confirm only enabled users matching the search term are visible
5. Uncheck + click a sort header → confirm sort applies to the enabled-only subset
6. Uncheck + click Export → open CSV → confirm no disabled users in the file
7. Disable all users, then uncheck → "No enabled users." empty state shown
8. Hard refresh → toggle resets to checked ("show all")

**Gotchas:**

- The header toggle is the first `MatSlideToggle` in the DOM; `fixture.debugElement.query(By.directive(MatSlideToggle))` in tests will return the header toggle, not a row toggle. Scope row-toggle queries to `By.css('tr[mat-row]')` to avoid the selector collision.
- `aria-label` set on `<mat-slide-toggle>` is forwarded by Material to the inner `<input>`, not kept on the host element. Don't query by `[aria-label="..."]` in integration tests to find the toggle component; use `By.directive(MatSlideToggle)` instead.
- No Firestore query changes needed — the full user list is always loaded; the filter is purely client-side (consistent with DEC-24).

**Definition of done:**

- [x] `showDisabled` signal + `onToggleShowDisabled` handler added to component
- [x] `filteredUsers` computed chains disabled filter → search → sort
- [x] "Include disabled" toggle in page header
- [x] Both empty-state blocks updated to 3-branch `@if`
- [x] DISABLED-01–06 unit tests passing
- [x] INT-09 selector fixed; INT-14 added and passing
- [x] DEC-34 added to design-decisions.md
- [x] test-plan.md updated (§3.8, INT-14, §5.8c, execution table)
- [x] README updated

**Commit:** `feat: toggle show/hide disabled users`

---

## FEAT-9d: Additional Functionality — Client-side pagination

**Goal:** A `MatPaginator` beneath the table (and card grid) limits visible rows to a configurable page size, with automatic page-clamp so live deletions never leave the user stranded on an empty page.

**Depends on:** FEAT-9c (`filteredUsers` computed already chains filter → sort; this adds a slice stage via `paginatedUsers`).
**Enables:** Nothing blocked — this is a usability/scalability polish feature.

**Prerequisites:** FEAT-9c complete.

**Files touched:**

- `src/app/pages/users/users.component.ts` — add `pageIndex`/`pageSize` signals; `paginatedUsers` computed; `onPageChange` handler; `effect` for page-clamp; reset `pageIndex` in search/sort/filter handlers
- `src/app/pages/users/users.component.html` — swap `filteredUsers()` → `paginatedUsers()` on table + cards; add `<mat-paginator>` after card grid
- `src/app/pages/users/users.component.scss` — `$space-xs` top margin on paginator
- `feature-specs.md` — this entry
- `test-plan.md` — add §3.9, §5.8d, FEAT-9d row in execution table

**Acceptance criteria:**

- [ ] `MatPaginator` visible below the list (below the card grid on mobile; below the table on desktop)
- [ ] Default page size is 10; page-size options are 10 / 25 / 50
- [ ] Navigating to the next page shows the correct slice of `filteredUsers()`
- [ ] Changing page size resets to page 1 and shows the right slice
- [ ] Searching, toggling the disabled filter, or changing sort resets page to 1
- [ ] Deleting the last user on a non-first page automatically moves to the highest valid page (page-clamp)
- [ ] Paginator `[length]` reflects the full filtered count, not just the current page
- [ ] CSV export always exports all `filteredUsers()`, never only the current page

**Implementation notes:**

```ts
// Two new signals
readonly pageIndex = signal(0);
readonly pageSize  = signal(10);

// Slices filteredUsers() to the current page window
readonly paginatedUsers = computed(() => {
  const start = this.pageIndex() * this.pageSize();
  return this.filteredUsers().slice(start, start + this.pageSize());
});

// Clamps pageIndex when filteredUsers shrinks (live deletions, filter changes)
constructor() {
  effect(() => {
    const maxPage = Math.max(0, Math.ceil(this.filteredUsers().length / this.pageSize()) - 1);
    if (untracked(this.pageIndex) > maxPage) {
      this.pageIndex.set(maxPage);
    }
  });
}
```

- `untracked(this.pageIndex)` reads the current index without making the effect re-run when only `pageIndex` changes — avoids an extra reactive cycle.
- `filteredUsers()` is still used for `[length]` on the paginator and in `exportCsv()` — no change to either.
- A single `<mat-paginator>` is placed after the cards `</div>` so it is always visible regardless of which layout (table vs. cards) is active at the current breakpoint.

**Manual test:**

1. `ng serve` → seed > 10 users
2. Confirm only 10 rows visible by default; paginator shows correct total
3. Navigate to page 2 → correct 10 users shown
4. Change page size to 25 → page resets to 1
5. Type a search term while on page 2 → page resets to 1
6. Toggle "Include disabled" while on page 2 → page resets to 1
7. While on page 2, delete every user on that page → paginator auto-advances to page 1
8. Export CSV with a filter active → all filtered rows in file, not just current page

**Definition of done:**

- [x] `pageIndex` / `pageSize` signals added
- [x] `paginatedUsers` computed added; table and card `@for` bound to it
- [x] `effect` page-clamp added (auto-navigate on live shrink)
- [x] `pageIndex` reset in `onSearchInput`, `onSortChange`, `onToggleShowDisabled`
- [x] `<mat-paginator>` in template with correct bindings
- [x] `exportCsv()` unchanged — still exports `filteredUsers()`
- [x] test-plan.md updated (§3.9, §5.8d, execution table)
- [x] All 91 existing tests still pass

**Commit:** `feat: add client-side pagination with auto page-clamp on live updates`

---

## FEAT-9e: Additional Functionality — Unique username validation

**Goal:** The Add and Edit dialogs reject a username (case-insensitive, trimmed) that already exists in `UsersService.users()`, so the list stays deduped by construction.

**Depends on:** FEAT-03 (Add dialog), FEAT-05 (Edit reuses the dialog).
**Enables:** Nothing blocked — UX/data-quality polish.

**Prerequisites:** FEAT-03 and FEAT-05 working; the live `users` signal in `UsersService` is in place (FEAT-02).

**Files touched:**

- `src/app/validators/unique-username.validator.ts` (new) — pure factory `(getUsers, currentId?) => ValidatorFn`
- `src/app/validators/unique-username.validator.spec.ts` (new) — six unit cases (empty, unique, exact-case collision, case+whitespace collision, edit-mode self-allow, edit-mode other collision)
- `src/app/components/user-form-dialog/user-form-dialog.component.ts` — inject `UsersService`, attach validator, add an `effect` that calls `updateValueAndValidity` when `users()` emits
- `src/app/components/user-form-dialog/user-form-dialog.component.html` — `@else if (form.controls.username.hasError('unique'))` branch with "Username already exists"
- `src/app/components/user-form-dialog/user-form-dialog.component.spec.ts` — provide a mocked `UsersService` (with a `signal<User[]>`); add FORM-13 (Add: existing name flagged), FORM-14 (Edit: keep own name OK), FORM-15 (Edit: rename to other existing flagged), FORM-16 (revalidates on signal change)
- `AGENTS.md`, `design-decisions.md` (DEC-35), `test-plan.md` — see below

**Acceptance criteria:**

- [ ] In Add mode, typing the username of an existing user (any case, any surrounding whitespace) shows "Username already exists" and disables the _Add_ button
- [ ] In Edit mode, the dialog opens valid even though the user's own name "matches" — saving without changing the name works
- [ ] In Edit mode, renaming to another existing user's name shows the same error and disables _Save_
- [ ] When a concurrent change adds a colliding user while a dialog is open, the open form re-runs validation and surfaces the error
- [ ] Existing username validators (required / minLength / maxLength / pattern) still run; the new error is only shown after the others pass
- [ ] All previous tests still pass; the new validator spec and the four new FORM-\* cases pass

**Implementation notes:**

```ts
// validator
export function uniqueUsernameValidator(
  getUsers: () => readonly Pick<User, 'id' | 'username'>[],
  currentId?: string,
): ValidatorFn {
  return (control) => {
    const raw = control.value;
    if (typeof raw !== 'string') return null;
    const needle = raw.trim().toLowerCase();
    if (!needle) return null;                          // let `required` own the empty case
    const collision = getUsers().some(
      (u) => u.id !== currentId && u.username.trim().toLowerCase() === needle,
    );
    return collision ? { unique: true } : null;
  };
}

// dialog wiring
constructor() {
  effect(() => {
    this.usersService.users();                         // subscribe
    this.form.controls.username.updateValueAndValidity({ emitEvent: false });
  });
}
```

- The validator runs synchronously off an in-memory signal; no extra Firestore reads.
- Edit-mode self-allow uses the user's id, not the username, so the user can change case (`alice` → `Alice`) without tripping the rule.
- The validator is registered alongside the existing four — order doesn't matter, the form aggregates errors.

**Manual test:**

1. `ng serve` → confirm at least one user exists (e.g. `alice`)
2. Click _Add User_, type `ALICE` → "Username already exists", _Add_ disabled
3. Append `2` → error clears, _Add_ enables
4. Cancel; click _Edit_ on `alice` → form valid, change role only → _Save_ succeeds
5. _Edit_ `alice` again → rename to another existing user → error shows, _Save_ disabled
6. _Edit_ `alice` → change to `  alice  ` (surrounding whitespace, same name) → no error
7. Open _Add_ dialog in tab A; in tab B add `charlie`; tab A's dialog now flags `charlie` immediately

**Gotchas:**

- The validator must return `null` for empty values, otherwise an empty form would show "already exists" before the user has typed anything.
- Without the `effect` re-running `updateValueAndValidity`, a concurrent add elsewhere would not update the open dialog's error state.
- Don't conflate `required` and `unique` in the template — the existing `@if/@else if` cascade already gates them in the right order.

**Definition of done:**

- [ ] Validator + spec added
- [ ] Dialog wired (validator + revalidation effect)
- [ ] Template error branch added
- [ ] Spec providers updated to mock `UsersService`; FORM-13..16 added
- [ ] AGENTS.md (Forms section + Common traps), design-decisions.md (DEC-35), test-plan.md (§3.2 Uniqueness subsection) updated
- [ ] All tests + lint pass

**Commit:** `feat: reject duplicate usernames in add/edit dialog`

---

## FEAT-10: Deploy rules + Cloud Function to production

**Goal:** Firestore security rules and the `deleteUser` function are live in the real Firebase project.

**Depends on:** Every feature using rules or functions working locally (especially FEAT-07).
**Enables:** FEAT-11 (hosting deploy needs rules + functions live).

**Prerequisites:**

- All features working locally
- `firestore.rules` hardened per `AGENTS.md` (Firestore rules invariants — schema validation, immutable `createdAt`, deny direct delete)

**Files touched:**

- `firestore.rules` — final version
- `functions/src/index.ts` — final version
- `firebase.json` — confirm `firestore.rules` path, functions source

**Acceptance criteria:**

- [ ] `firebase deploy --only firestore:rules,functions` succeeds
- [ ] Rules visible in Firebase Console → Firestore → Rules
- [ ] Function visible in Firebase Console → Functions with status "Healthy"
- [ ] Function logs appear in Console when invoked from a deployed client
- [ ] Rules Playground tests pass (see manual test)

**Manual test:**

1. `firebase deploy --only firestore:rules,functions`
2. Firebase Console → Firestore → Rules → Rules Playground:
   - Simulate `get /databases/(default)/documents/users/someId` → Allow
   - Simulate `delete /databases/(default)/documents/users/someId` → Deny
   - Simulate `create` with valid payload → Allow
   - Simulate `create` with role `superadmin` → Deny
   - Simulate `update` changing `createdAt` → Deny
3. Firebase Console → Functions → confirm `deleteUser` is deployed, region matches
4. Trigger the function from the deployed frontend → check Logs tab → see invocation

**Gotchas:**

- First deploy of v2 function may fail with "Cloud Run API not enabled" — enable it in Google Cloud Console and retry
- Region defaults to `us-central1` — if you want a different region, set it in `onCall({ region: 'europe-west1' }, ...)` AND tell the frontend: `getFunctions(app, 'europe-west1')`
- `functions/package.json` `engines.node` must match a supported version (20 at time of writing)
- If deploy hangs on "deploying functions", check that `functions/node_modules` is installed and `npm run build` runs cleanly inside `functions/`
- Rules changes are instant; function deploys take 1–3 minutes
- Without local emulators in this plan, your first real Cloud Function invocation is also your first real test — deploy frontend + functions together, then exercise delete from the live URL

**Definition of done:**

- [ ] Every acceptance criterion above is checked
- [ ] All manual test steps pass
- [ ] Rules tests written and passing: RULE-01 through RULE-10 (or verified via Rules Playground if time-constrained)
- [ ] Rules Playground confirms: read allowed, direct delete denied, invalid schema rejected, `createdAt` mutation denied
- [ ] Function visible in Firebase Console as "Healthy"
- [ ] No deploy warnings
- [ ] `npm run lint` and `npm run format` pass cleanly in both Angular app and `functions/` project before deploy
- [ ] Gate check: Deployed rules match the local `firestore.rules` file exactly — no drift.

---

## FEAT-11: Deploy to Firebase Hosting

**Goal:** The Angular app is built for production and deployed to Firebase Hosting with working SPA routing.

**Depends on:** FEAT-10 (rules + functions live, otherwise the deployed app has nothing to talk to).
**Enables:** FEAT-12 (README needs a live URL).

**Prerequisites:** FEAT-10 done. Production build works.

**Files touched:**

- `firebase.json` — confirm `hosting.public` matches Angular output path
- `angular.json` — confirm production configuration
- `src/environments/environment.production.ts` — confirm real Firebase config

**Acceptance criteria:**

- [ ] `ng build --configuration=production` succeeds with no errors
- [ ] `firebase deploy --only hosting` succeeds
- [ ] Hosted URL serves the app
- [ ] All features verified on hosted URL (full smoke test)
- [ ] Refreshing at `/users` doesn't 404 (SPA rewrite works)
- [ ] No console errors on hosted app
- [ ] Reviewer confirmed as a project member

**Manual smoke test (on hosted URL, not localhost):**

1. Open hosted URL in incognito → users page renders with existing users
2. Add user → appears at top
3. Edit user → updates live
4. Toggle disable → row greys
5. Delete user → confirm → disappears
6. Search → filters live
7. Hard refresh at `/users` → still works (no 404)
8. Open Network tab → no 4xx/5xx requests
9. Open Console → zero errors
10. Firebase Console → Project Settings → Users and permissions → confirm reviewer is listed

**Gotchas:**

- `firebase.json` `hosting.public` must match exact Angular output — on Angular 20 it's `dist/manage-users/browser`, NOT `dist/manage-users`
- Rewrite rule is non-negotiable:

```json
"rewrites": [{ "source": "**", "destination": "/index.html" }]
```

Without this, refreshing any non-root route 404s.

- Don't forget to add reviewer if you haven't already — checklist item from the top of the plan
- Deploy URL is `https://<project-id>.web.app` — also accessible at `<project-id>.firebaseapp.com`

**Definition of done:**

- [ ] Every acceptance criterion above is checked
- [ ] `npm run lint` and `npm run format` pass cleanly before the production build
- [ ] Full manual QA smoke test from `test-plan.md` section 5 completed on the hosted URL — every checkbox ticked
- [ ] Reviewer added as an Editor in Firebase Console
- [ ] Hosted URL loads in incognito with zero console errors
- [ ] Refresh at any route does not 404
- [ ] Committed: `chore: configure production hosting`
- [ ] Gate check: You can send the URL to a friend who has never seen the app, and they can use every feature without instruction.

---

## FEAT-12: README + submit

**Goal:** Submission package is polished and reviewable without friction.

**Depends on:** FEAT-11 (need live URL for the README).
**Enables:** Submission. This is the end of the line.

**Prerequisites:** Everything deployed, all smoke tests passing

**Files touched:**

- `README.md` — rewrite per the acceptance criteria below
- `.gitignore` — confirm `node_modules`, `dist`, `.firebase`, `functions/lib` excluded
- Git history — squash or clean up if needed (don't force-push after submitting)

**Acceptance criteria:**

- [ ] README under 400 words
- [ ] Live URL at the top
- [ ] Repo URL at the top
- [ ] Reviewer added to the Firebase project
- [ ] Stack summary
- [ ] Run-locally instructions that actually work (test them fresh)
- [ ] Architecture notes (service/signals, write/read type split, client-side search, delete routing, rules model, roles enum, auth posture per DEC-17 — reflecting whichever resolution applies by submission, theme system DEC-31, breakpoint system DEC-32)
- [ ] AI-assistance disclosure paragraph naming Claude as the pair-programmer, pointing at `AGENTS.md` (project conventions for the agent) and `COLLABORATION.md` (the prompting protocol)
- [ ] Trade-offs section — must explicitly name: (a) auth posture — if confirmed no auth, frame as a deliberate interpretation; if no reply was received, frame as "the interpretation I made; happy to add Firebase Auth if expected"; if confirmed auth is expected, the docs no longer reflect the build (this DoD item changes); (b) `disabled` boolean field added beyond brief's "username + role only" because enable/disable required it; (c) at least one more deliberate simplification
- [ ] Tests section (even if minimal)
- [ ] Repo pushed with meaningful commit history
- [ ] No secrets, no `.env` with real keys, no `node_modules` committed
- [ ] Submission email sent for review with live URL + repo link

**Manual test — the "fresh clone" dress rehearsal:**

1. `cd /tmp && git clone <your-repo> test-clone && cd test-clone`
2. Follow the README run instructions exactly — do they work without improvisation?
3. `ng serve` → app runs
4. Re-read the README as if you were the reviewer — does it answer the questions they'll have?
5. Scroll the commit history — does it tell a coherent story?

**Gotchas:**

- The fresh-clone test catches 80% of submission embarrassments — skipping it is asking for "hey this doesn't start"
- If your commit history is a mess, consider `git rebase -i` to clean up _before_ pushing the final version
- `environment.ts` with Firebase web config is safe to commit publicly — those keys are not secrets. But make sure there are no service-account JSON files anywhere
- Double-check the repo name doesn't reference the company

**Definition of done:**

- [ ] Every acceptance criterion above is checked
- [ ] Fresh-clone dress rehearsal passes — a clean `git clone` + `npm install` + `ng serve` works with no improvisation
- [ ] README under 400 words with live URL and repo URL at the top
- [ ] Trade-offs section in README names at least 3 deliberate simplifications
- [ ] No secrets committed (service account JSON absent; Firebase web config is fine)
- [ ] Repo pushed with clean commit history (no "fix typo" or "wip" messages; squash if needed)
- [ ] Committed: `docs: add readme with live url and architecture notes`
- [ ] Submission email sent to reviewer with live URL + repo link
- [ ] Gate check: Re-read the README pretending you are the reviewer — does it answer every question they might ask before they clone?

---

## Spec execution tips

- **Do them in order.** Each feature assumes the previous one works. Skipping ahead to delete before display works means debugging a live query and a function simultaneously.
- **Commit at the end of every feature.** Not every file save. End-of-feature commits make `git bisect` actually useful later.
- **Test each feature before moving on.** The manual test section is not optional — it's how you catch regressions from previous features.
- **If a feature feels stuck or you're churning on the same problem, stop and ask why.** Usually it's a gotcha you missed. Re-read the gotchas section.
- **Don't over-scope a spec.** If you think "I could also add X here" — note it down for FEAT-09 (differentiators) and move on.
- **Keep a running TODO.md.** Anything you cut or defer goes here, gets mentioned in the README Trade-offs section.
