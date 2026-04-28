# Test Plan — Manage Users

A practical test plan scoped for the take-home. Defines what is tested, how, at which level, and — explicitly — what is out of scope and why.

---

## 1. Strategy

### Philosophy

For a take-home of this size, the goal is **demonstrable confidence**, not test completeness. A reviewer wants to see:

- We know what to test and what not to test
- The tests we wrote actually run, actually pass, and actually exercise meaningful behaviour
- Manual QA is structured, not ad-hoc

What matters most:

1. **The service** — the single source of truth for Firestore interactions. Bugs here corrupt data.
2. **Form validation** — client-side validators that mirror security rules. Bugs here produce confusing UX.
3. **Critical user flows** — add, edit, delete, search. End-to-end manual verification.

What matters less (for a take-home):

- Exhaustive component template coverage
- Third-party library behaviour (Material, AngularFire — we trust they work)
- Visual regression

### Test pyramid for this app

```
           ┌──────────────┐
           │  Manual E2E  │   Smoke test on deployed URL before submission
           ├──────────────┤
           │ Integration  │   Users page with mocked service
           ├──────────────┤
           │  Unit tests  │   Service methods, computed signals, validators
           └──────────────┘
```

Heavy on unit, one integration test, manual E2E. No automated E2E (Playwright, Cypress) — out of scope for this take-home.

### Coverage targets

- **`UsersService`: 88.88% statements** — `addUser`, `updateUser`, `setDisabled`, `deleteUser`, and the `users` signal are covered via a `TestableUsersService` subclass that overrides the 5 `protected` `callX` / `queryUsers` wrappers. The wrappers themselves are intentionally untested: they are zero-logic forwarders to AngularFire module functions, which Karma + ESBuild prevents us from `spyOn`-ing at module level. The `catchError` arm of the users stream and the `refresh()` helper are also uncovered — exercising them would need either a Firestore emulator (out of scope) or a DI-gateway refactor.
- **Form validators: 90% statements** — every rule covered in happy and sad paths; the only gap is a defensive `typeof raw !== 'string'` guard that the form's typed value can't actually produce.
- **Components: ≥60% line coverage** — focus on behaviour, not templates
- **Overall project: ≥70%**

Coverage is a guide, not a ceiling. Don't chase 100% overall — that's where tests start testing the framework instead of our code.

---

## 2. Tooling

| Tool                              | Purpose                        | Why                                                                                                                                            |
| --------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Karma + Jasmine                   | Unit & integration test runner | Angular CLI default on v20 (deprecated in v21 in favour of Vitest, but we're pinned to v20). Reconfiguring isn't worth the time on this scope. |
| `@angular/core/testing`           | `TestBed` for component setup  | Standard                                                                                                                                       |
| Firebase Console Rules Playground | Manual rules verification      | No automated rules harness — that needs the Firestore emulator, which we're not running. Playground covers the same cases.                     |
| Istanbul (built in)               | Code coverage reporting        | Default with `ng test --code-coverage`                                                                                                         |

### Run commands

```bash
# Unit + integration tests (one-off)
ng test --watch=false --browsers=ChromeHeadless

# With coverage
ng test --watch=false --browsers=ChromeHeadless --code-coverage

# Interactive watch mode while developing
ng test
```

---

## 3. Unit tests

### 3.1 `UsersService`

**File:** `src/app/services/users.service.spec.ts`

**Setup:** Mock `Firestore` and `Functions` via `TestBed` providers.

**Test cases:**

| #      | Description                                                      | Covers                            |
| ------ | ---------------------------------------------------------------- | --------------------------------- |
| UST-01 | `users` signal has `[]` as initial value                         | `toSignal` initial value handling |
| UST-02 | `users` signal emits a list after `collectionData` resolves      | Live query wiring                 |
| UST-03 | `users` signal updates when the collection changes               | Live update behaviour             |
| UST-04 | `addUser()` writes correct shape to Firestore                    | Write payload correctness         |
| UST-05 | `addUser()` trims whitespace from username                       | Username normalisation            |
| UST-06 | `addUser()` writes `serverTimestamp()` for `createdAt`           | Server-side time correctness      |
| UST-07 | `addUser()` rejects if Firestore throws                          | Error propagation                 |
| UST-08 | `updateUser()` writes only the fields passed in                  | Partial update semantics          |
| UST-09 | `updateUser()` trims username if provided                        | Edit path normalisation           |
| UST-10 | `setDisabled(id, true)` writes `{ disabled: true }`              | Enable/disable                    |
| UST-11 | `setDisabled(id, false)` writes `{ disabled: false }`            | Enable/disable                    |
| UST-12 | `deleteUser(id)` invokes the `deleteUser` callable with `{ id }` | Correct Cloud Function wiring     |
| UST-13 | `deleteUser()` surfaces errors from the function                 | Error propagation                 |
| UST-14 | `loading` signal starts as `true` before any emission            | Loading initial state             |
| UST-15 | `loading` signal flips to `false` after `collectionData` emits   | Loading flip on first emission    |

**Mocking modular AngularFire functions**

`addDoc`, `collectionData`, `updateDoc`, etc. are tree-shakeable module-level functions — they cannot be provided via `TestBed` as a class mock. The reliable approach is to spy on the imported module namespace:

```ts
import * as firestoreApi from '@angular/fire/firestore';
// then in each test:
spyOn(firestoreApi, 'addDoc').and.resolveTo({ id: 'x' } as any);
spyOn(firestoreApi, 'collectionData').and.returnValue(of([]));
```

`Firestore` and `Functions` tokens still need to be provided so the service constructs without error, but the actual AngularFire calls are intercepted at the module level, not via the token.

**Example skeleton:**

```ts
import * as firestoreApi from '@angular/fire/firestore';

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(() => {
    spyOn(firestoreApi, 'collectionData').and.returnValue(of([]));
    TestBed.configureTestingModule({
      providers: [
        UsersService,
        { provide: Firestore, useValue: {} },
        { provide: Functions, useValue: {} },
      ],
    });
    service = TestBed.inject(UsersService);
  });

  it('UST-01: users signal starts as empty array', () => {
    expect(service.users()).toEqual([]);
  });

  it('UST-05: addUser trims whitespace', async () => {
    const addDocSpy = spyOn(firestoreApi, 'addDoc').and.resolveTo({ id: 'x' } as any);
    await service.addUser('  alice  ', 'admin');
    expect(addDocSpy.calls.mostRecent().args[1]).toEqual(
      jasmine.objectContaining({
        username: 'alice',
      }),
    );
  });

  // ... etc
});
```

### 3.2 Form validation (`UserFormDialogComponent`)

**File:** `src/app/components/user-form-dialog/user-form-dialog.component.spec.ts`

**Test cases:**

| #       | Description                                                     | Covers                        |
| ------- | --------------------------------------------------------------- | ----------------------------- |
| FORM-01 | Form starts invalid when empty                                  | Required validators           |
| FORM-02 | Username with 1 char → `minlength` error                        | `minLength(2)`                |
| FORM-03 | Username with 51 chars → `maxlength` error                      | `maxLength(50)` matching rule |
| FORM-04 | Username with special chars (`<`, space, `@`) → `pattern` error | Pattern validator             |
| FORM-05 | Valid username (`alice_123`) → form valid                       | Happy path                    |
| FORM-06 | Role defaults to `viewer`                                       | Safe default                  |
| FORM-07 | Submit disabled while form invalid                              | Button state                  |
| FORM-08 | Submit enabled when form valid                                  | Button state                  |
| FORM-09 | In edit mode, form pre-populated with user data                 | Edit mode                     |
| FORM-10 | Dialog title adapts to add/edit mode                            | Mode handling                 |
| FORM-11 | Cancel closes dialog with no result                             | Cancel behaviour              |
| FORM-12 | Submit closes dialog with form values                           | Submit behaviour              |
| FORM-13 | Add mode: existing username (any case) flags `unique` error     | Uniqueness — Add              |
| FORM-14 | Edit mode: keeping own username remains valid                   | Uniqueness — self-allow       |
| FORM-15 | Edit mode: rename to another existing user flags `unique` error | Uniqueness — Edit collision   |
| FORM-16 | Form revalidates when `users()` signal updates                  | Live revalidation             |

**Uniqueness validator (`uniqueUsernameValidator`)** — `src/app/validators/unique-username.validator.spec.ts`:

| #         | Description                                                      | Covers                  |
| --------- | ---------------------------------------------------------------- | ----------------------- |
| UNIQUE-01 | Empty / whitespace-only value → `null` (let `required` own it)   | Empty short-circuit     |
| UNIQUE-02 | Unique value → `null`                                            | Happy path              |
| UNIQUE-03 | Exact-case collision → `{ unique: true }`                        | Basic collision         |
| UNIQUE-04 | Case + surrounding whitespace collision → `{ unique: true }`     | Case/trim normalisation |
| UNIQUE-05 | Edit mode: `currentId` matches → `null`                          | Self-allow              |
| UNIQUE-06 | Edit mode: collision against a different id → `{ unique: true }` | Self-allow scoped       |

### 3.3 Search computed signal

**File:** `src/app/pages/users/users.component.spec.ts` (focused block)

**Test cases:**

| #         | Description                                      | Covers            |
| --------- | ------------------------------------------------ | ----------------- |
| SEARCH-01 | Empty search returns all users                   | No-filter path    |
| SEARCH-02 | Search term matches username substring           | Username filter   |
| SEARCH-03 | Search term matches role substring               | Role filter       |
| SEARCH-04 | Case-insensitive match (`ADMIN` matches `admin`) | Case handling     |
| SEARCH-05 | Whitespace-only term treated as empty            | Trim behaviour    |
| SEARCH-06 | No matches returns empty array                   | Empty-result path |
| SEARCH-07 | Filter re-runs when `users()` changes            | Reactivity        |
| SEARCH-08 | Filter re-runs when `searchTerm()` changes       | Reactivity        |

### 3.4a User card (mobile layout)

**File:** `src/app/components/user-card/user-card.component.spec.ts`

| #       | Description                                                          | Covers        |
| ------- | -------------------------------------------------------------------- | ------------- |
| CARD-01 | `onEdit()` emits the current `user` via the `edit` output            | Edit wiring   |
| CARD-02 | `onDelete()` emits the current `user` via the `remove` output        | Delete wiring |
| CARD-03 | `onToggle()` emits `{ user, event }` via the `toggleDisabled` output | Toggle wiring |

### 3.4 Confirm dialog

**File:** `src/app/components/confirm-dialog/confirm-dialog.component.spec.ts`

**Test cases:**

| #       | Description                                                    |
| ------- | -------------------------------------------------------------- |
| CONF-01 | Renders `title` and `message` from `MAT_DIALOG_DATA`           |
| CONF-02 | Confirm button uses `confirmText` and `confirmColor` from data |
| CONF-03 | Confirm click closes with `true`                               |
| CONF-04 | Cancel click closes with `false`                               |

### 3.5 CSV utility (FEAT-09 additional feature)

**File:** `src/app/utils/csv.util.spec.ts`

**Test cases:**

| #      | Description                                                             | Covers               |
| ------ | ----------------------------------------------------------------------- | -------------------- |
| CSV-01 | `toCsv([])` returns just the header row                                 | Header presence      |
| CSV-02 | `toCsv([oneUser])` returns header + one data row                        | Basic shape          |
| CSV-03 | Header row matches `username,role,disabled,createdAt` exactly           | Schema lock          |
| CSV-04 | `escapeCell('plain')` returns `plain` unchanged                         | No-escape path       |
| CSV-05 | `escapeCell('a,b')` returns `"a,b"`                                     | Comma escaping       |
| CSV-06 | `escapeCell('say "hi"')` returns `"say ""hi"""`                         | Quote escaping       |
| CSV-07 | `escapeCell('line\\nbreak')` returns the value wrapped in quotes        | Newline escaping     |
| CSV-08 | `disabled` is serialised as the string `"true"` or `"false"`            | Boolean format       |
| CSV-09 | `createdAt` is serialised as ISO 8601 (e.g. `2026-04-25T14:32:08.000Z`) | Date format          |
| CSV-10 | Rows are joined with CRLF (`\\r\\n`), not LF                            | RFC 4180 line ending |

These tests are pure-function and run in milliseconds — no `TestBed` needed.

**File:** `src/app/utils/download.util.spec.ts`

| #     | Description                                                                                       | Covers                  |
| ----- | ------------------------------------------------------------------------------------------------- | ----------------------- |
| DL-01 | `downloadBlob()` creates an `<a>`, sets `href`/`download`, clicks it, then revokes the object URL | Browser-download wiring |

`URL.createObjectURL`, `URL.revokeObjectURL`, `document.createElement`, and the anchor's `click()` are spied so the test asserts the wiring without triggering an actual browser download.

### 3.6 Theme service (FEAT-08b)

**File:** `src/app/services/theme.service.spec.ts`

**Setup:** Mock `localStorage` via `Object.defineProperty(window, 'localStorage', ...)` and mock `matchMedia` via `Object.defineProperty(window, 'matchMedia', ...)`. Call `TestBed.runInInjectionContext(() => ...)` to use the service since it has signals + effects.

**Test cases:**

| #        | Description                                                                                               | Covers              |
| -------- | --------------------------------------------------------------------------------------------------------- | ------------------- |
| THEME-01 | `preference()` defaults to `'system'` when `localStorage` is empty                                        | First-visit default |
| THEME-02 | `preference()` returns the stored value if `localStorage` has `'dark'`                                    | Persistence read    |
| THEME-03 | `set('light')` updates `preference()` to `'light'` and writes `'light'` to `localStorage`                 | Persistence write   |
| THEME-04 | `resolvedTheme()` returns `'dark'` when preference is `'system'` and `prefers-color-scheme: dark` matches | System resolution   |
| THEME-05 | `resolvedTheme()` returns `'light'` when preference is `'light'` regardless of system preference          | Explicit override   |
| THEME-06 | Setting `'system'` removes `data-theme` attribute on `<html>`; setting `'light'` or `'dark'` adds it      | DOM side effect     |

THEME-06 mutates `document.documentElement`, which is a shared global in Karma's real browser DOM. Add an `afterEach` to reset the attribute so it doesn't bleed into other tests:

```ts
afterEach(() => document.documentElement.removeAttribute('data-theme'));
```

### 3.9 Pagination (FEAT-9d)

**File:** `src/app/pages/users/users.component.spec.ts` (focused block)

**Test cases:**

| #      | Description                                                                                               | Covers                |
| ------ | --------------------------------------------------------------------------------------------------------- | --------------------- |
| PAG-01 | `pageIndex` defaults to 0 and `pageSize` defaults to 10                                                   | Default state         |
| PAG-02 | `paginatedUsers()` returns the first `pageSize` items from `filteredUsers()`                              | Slice — first page    |
| PAG-03 | `paginatedUsers()` returns the correct slice on page 2                                                    | Slice — second page   |
| PAG-04 | `onPageChange()` updates `pageIndex` and `pageSize`                                                       | Handler               |
| PAG-05 | `onSearchInput()` resets `pageIndex` to 0                                                                 | Reset on search       |
| PAG-06 | `onSortChange()` resets `pageIndex` to 0                                                                  | Reset on sort         |
| PAG-07 | `onToggleShowDisabled()` resets `pageIndex` to 0                                                          | Reset on filter       |
| PAG-08 | Page-clamp: when `filteredUsers()` shrinks so current page is empty, `pageIndex` moves to last valid page | Live-update edge case |

---

### 3.8 Disabled filter (FEAT-9c)

**File:** `src/app/pages/users/users.component.spec.ts` (focused block)

**Test cases:**

| #           | Description                                                            | Covers             |
| ----------- | ---------------------------------------------------------------------- | ------------------ |
| DISABLED-01 | `showDisabled` defaults to `true` — all users shown including disabled | Default state      |
| DISABLED-02 | `showDisabled(false)` hides disabled users                             | Hide-disabled path |
| DISABLED-03 | `showDisabled(false)` keeps enabled users in the list                  | Positive filter    |
| DISABLED-04 | Filter updates reactively when `showDisabled` changes                  | Signal reactivity  |
| DISABLED-05 | `showDisabled(false)` + search term — both filters compose             | Filter composition |
| DISABLED-06 | `showDisabled(true)` after being `false` — disabled users return       | Toggle off→on      |

---

### 3.7 Responsive layout (FEAT-08c)

Responsive layout is exercised by manual test at multiple viewport widths (see section 5.9). No automated tests beyond what's already in the integration suite — Karma with a fixed viewport doesn't usefully cover media-query behaviour, and adding a Playwright/Cypress harness for this alone is out of scope.

| #       | Description                                                                                                                                                                                             | Covers                                                      |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| RESP-01 | Component renders both table and card-grid containers in DOM (one is `display: none` per CSS)                                                                                                           | Dual-emit pattern                                           |
| RESP-02 | Card grid and table iterate the same `filteredUsers()` signal                                                                                                                                           | No data drift between layouts                               |
| RESP-03 | `MatDialog` panel element has CSS that makes it full-width on mobile (verify that no `maxWidth` or `width` override in the `open()` call fights the CSS; confirmed via fixture snapshot or manual test) | Dialog responsive wiring — CSS-only, no JS breakpoint check |
| RESP-04 | Theme toggle is present in the toolbar at all widths (verified via fixture inspection)                                                                                                                  | Toolbar reflow doesn't drop critical controls               |

Note on RESP-03: the CSS-only responsive mandate (AGENTS.md) means the dialog's full-width behaviour on mobile must come from a stylesheet rule, not from passing `panelClass` in TypeScript based on a `BreakpointObserver` check. Do not write this test to assert a `panelClass` argument on `MatDialog.open` — that would require JS-based breakpoint detection which is out of scope. The automated test verifies nothing in the component code fights the CSS; the manual test at 375px is the real verification.

---

## 4. Integration tests

### 4.1 Users page with mocked service

**File:** `src/app/pages/users/users.component.integration.spec.ts`

Scope: the page component + its template, with a mocked `UsersService`. Proves that user interactions produce the right service calls.

**Test cases:**

| #      | Description                                                               |
| ------ | ------------------------------------------------------------------------- |
| INT-01 | Empty user list renders the empty state                                   |
| INT-02 | Non-empty user list renders a row per user                                |
| INT-03 | Clicking "Add User" opens the dialog                                      |
| INT-04 | Successful add shows success snackbar                                     |
| INT-05 | Failed add shows error snackbar                                           |
| INT-06 | Clicking delete icon opens confirm dialog                                 |
| INT-07 | Confirming delete calls `usersService.deleteUser(id)`                     |
| INT-08 | Cancelling delete does not call the service                               |
| INT-09 | Toggling slide toggle calls `setDisabled(id, value)`                      |
| INT-10 | Typing in search input updates the filtered list                          |
| INT-11 | Disabled row has the `--disabled` modifier class                          |
| INT-12 | Export button is disabled when filtered list is empty                     |
| INT-13 | Clicking Export with non-empty list calls `exportCsv()` on the component  |
| INT-14 | Unchecking "Include disabled" toggle removes disabled users from the list |

Note on INT-13: `URL.createObjectURL` and `link.click()` are browser download APIs that cannot be meaningfully asserted in Karma (ChromeHeadless doesn't trigger file saves). The integration test should spy on the component's `exportCsv` method to confirm it is called when the button is clicked. The actual download is verified by the manual test in section 5.8.

**Setup pattern:** use `MatDialogModule` properly via `TestBed`, mock `MatDialog.open()` to return a ref with a controllable `afterClosed()`.

---

## 5. Manual QA — smoke test checklist

Run this on the **deployed URL**, not localhost, before submitting. Everything below must pass.

### 5.1 Environment

- [ ] Hosted URL loads without errors
- [ ] Browser console has zero errors or warnings
- [ ] Network tab shows no 4xx or 5xx responses on initial load
- [ ] Reviewer listed in Firebase Console → Project Settings → Users and permissions

### 5.2 Read + display

- [ ] Users list renders with at least 3 seeded users
- [ ] Newest user appears first
- [ ] Dates are human-readable (not raw Timestamp objects)
- [ ] Loading spinner visible on hard refresh before data arrives

### 5.3 Add

- [ ] Click "Add User" → dialog opens
- [ ] Submit empty → shows "Username is required", button disabled
- [ ] Enter `a` → shows minimum length error
- [ ] Enter 51-char username → shows max length error
- [ ] Enter `alice<script>` → shows pattern error
- [ ] Enter `alice_123`, select role, submit → user appears at top, snackbar shows "User added"
- [ ] Cancel closes dialog with no changes
- [ ] Whitespace trimmed from submitted username

### 5.4 Search

- [ ] Type partial username → filters to matches
- [ ] Type role name → filters to matches
- [ ] ALL CAPS search matches lowercase values
- [ ] Nonsense search → "No users match 'xyz'" empty state
- [ ] Clear search → all users return

### 5.5 Edit

- [ ] Click edit icon → dialog opens with data pre-filled
- [ ] Dialog title reads "Edit User"
- [ ] Change role → Save → list updates, snackbar shows
- [ ] Cancel edit → user unchanged

### 5.6 Enable / disable

- [ ] Toggle off → row greys with transition
- [ ] Toggle on → row returns to normal
- [ ] Snackbar shows "User disabled" / "User enabled"
- [ ] Firestore document `disabled` field updated (verify in Console)

### 5.7 Delete

- [ ] Click delete icon → confirm dialog shows with user's name
- [ ] Cancel → user remains
- [ ] Confirm → user disappears, snackbar shows
- [ ] Firebase Console → Functions → Logs show `deleteUser` invocation
- [ ] Direct delete attempt from browser console is rejected by rules:
  ```js
  // Should fail with permission-denied
  firebase.firestore().doc('users/<id>').delete();
  ```

### 5.8 CSV export (FEAT-09 additional functionality)

- [ ] Export button visible in page header with download icon
- [ ] Click → file downloads as `users-YYYY-MM-DD.csv`
- [ ] Open in Excel or Google Sheets → 4 columns (`username,role,disabled,createdAt`), header row present, one row per user, no garbling
- [ ] `createdAt` column shows ISO 8601 strings, not Firestore Timestamp objects
- [ ] Apply search filter → click Export → CSV contains only filtered users
- [ ] Add user with comma or quote in username → Export → CSV row escapes correctly when reopened
- [ ] Search to empty result → Export button is disabled (no empty CSV download)
- [ ] Apply sort → click Export → CSV rows are in the active sort order

### 5.8b Sortable columns (FEAT-09b)

**Unit tests (automated):**

| ID      | Description                                                                   | Pass? |
| ------- | ----------------------------------------------------------------------------- | ----- |
| SORT-01 | No active sort → `filteredUsers()` preserves Firestore `createdAt` desc order | ✅    |
| SORT-02 | Sort by username asc → rows ordered A→Z                                       | ✅    |
| SORT-03 | Sort by username desc → rows ordered Z→A                                      | ✅    |
| SORT-04 | Sort by role asc → rows ordered alphabetically by role                        | ✅    |
| SORT-05 | Sort by createdAt asc → oldest first                                          | ✅    |
| SORT-06 | Sort + search combined → sort applied to filtered subset only                 | ✅    |

**Manual QA:**

- [ ] Click Username header → arrow appears, rows sort A→Z
- [ ] Click Username header again → arrow flips, rows sort Z→A
- [ ] Click Username header a third time → arrow gone, reverts to `createdAt` desc order
- [ ] Repeat above for Role and Created columns
- [ ] Status and Actions columns have no sort arrow and are not clickable
- [ ] Apply search filter while sorted → filtered subset stays sorted
- [ ] Apply sort while filtered → sort applies to filtered subset only
- [ ] Export CSV while sorted → downloaded file rows are in sort order
- [ ] On mobile width → no sort arrows visible in card grid

### 5.8c Show/hide disabled (FEAT-9c)

- [ ] "Include disabled" toggle visible in page header (between search bar and Export button)
- [ ] Toggle off → disabled users disappear immediately; enabled users remain
- [ ] Toggle on → disabled users reappear
- [ ] Toggle off + search → search applies only to enabled users
- [ ] Toggle off + sort → sort applies only to enabled subset
- [ ] Export CSV with toggle off → CSV contains only enabled users
- [ ] Empty state (all users disabled, toggle off) → "No enabled users." message shown

### 5.8d Pagination (FEAT-9d)

- [ ] Paginator visible below the list; default page size is 10
- [ ] Seed > 10 users → only 10 rows shown; paginator displays correct total count
- [ ] Navigate to page 2 → correct next batch of users shown
- [ ] Change page size to 25 → page resets to 1; 25 (or fewer) rows visible
- [ ] Search while on page 2 → page resets to 1
- [ ] Toggle "Include disabled" while on page 2 → page resets to 1
- [ ] Sort while on page 2 → page resets to 1
- [ ] Delete every user on page 2 → paginator automatically moves to page 1 (page-clamp)
- [ ] Export CSV with filter active → file contains all filtered rows, not just the current page
- [ ] On mobile width → paginator visible below card grid

### 5.9 Polish & a11y

- [ ] Role chips coloured per role
- [ ] Icon-only buttons have tooltips
- [ ] Tab through page with keyboard only — focus order logical, all actions reachable
- [ ] Lighthouse accessibility score ≥ 90 in light theme
- [ ] Lighthouse accessibility score ≥ 90 in dark theme

### 5.9b Theme system (FEAT-08b)

- [ ] Theme toggle visible in toolbar
- [ ] Click → menu opens with Light / Dark / System options
- [ ] Active option indicated (check mark or icon highlight)
- [ ] Selecting Dark → page goes dark immediately, including the open menu
- [ ] Open Add User dialog while in Dark → dialog is dark, not light
- [ ] Trigger a snackbar (delete a user) while in Dark → snackbar is dark
- [ ] Hard refresh → theme persists
- [ ] Open in incognito (no `localStorage`) → defaults to system preference
- [ ] Set theme to System → flip OS dark mode → page follows live without reload
- [ ] Hard refresh in dark mode → no flash of light theme before dark applies (FOUC check)
- [ ] Role chip colours legible in both themes
- [ ] Disabled-row opacity still reads as "disabled" in both themes

### 5.9c Responsive layout (FEAT-08c)

Test at every listed width in DevTools' device toolbar:

- [ ] **360×640 (iPhone SE-ish):** card grid, header stacked, no horizontal scroll, all targets tappable
- [ ] **414×896 (iPhone 11):** as above, slightly more breathing room
- [ ] **768×1024 (iPad portrait):** `MatTable` visible, header in single row, tighter spacing
- [ ] **1024×768 (iPad landscape):** `MatTable` with comfortable spacing
- [ ] **1366×768 (laptop):** comfortable desktop layout
- [ ] **1920×1080 (desktop):** layout doesn't feel sparse
- [ ] Drag viewport from 1400 → 320 slowly → transitions at 960 and 600 feel intentional, no jank
- [ ] On mobile width: open Add User dialog → full-width minus small gutters
- [ ] On mobile width: every interactive element ≥44px tap target
- [ ] Theme toggle is reachable at every width (not hidden by toolbar reflow)

### 5.10 Refresh & state

- [ ] Refresh at `/users` (or whatever route) — doesn't 404, page re-renders correctly
- [ ] Open app in two browser tabs — add user in tab A, appears in tab B within 1-2 seconds
- [ ] Set theme to Dark in tab A → open tab B → tab B also opens in dark (shared `localStorage`)

---

## 6. Security rules verification (manual via Rules Playground)

Rules are verified manually in the Firebase Console → Firestore → Rules → Rules Playground after deploying. No automated harness — that would require running the Firestore emulator, which is out of scope for this plan.

**Where:** Firebase Console → Firestore Database → Rules tab → "Rules Playground" panel on the right.

**Test cases (each is a Playground simulation):**

| #       | Simulation                                                                                                                          | Expected   |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| RULE-01 | `get` on `/databases/(default)/documents/users/anyId`                                                                               | ✅ Allowed |
| RULE-02 | `create` on `users/newId` with valid payload `{ username: 'alice', role: 'admin', disabled: false, createdAt: <server timestamp> }` | ✅ Allowed |
| RULE-03 | `create` with payload missing `username`                                                                                            | ❌ Denied  |
| RULE-04 | `create` with `role: 'superadmin'` (not in enum)                                                                                    | ❌ Denied  |
| RULE-05 | `create` with `createdAt` as a string instead of timestamp                                                                          | ❌ Denied  |
| RULE-06 | `create` with `username` of 51 characters                                                                                           | ❌ Denied  |
| RULE-07 | `update` changing `username` and `role` only                                                                                        | ✅ Allowed |
| RULE-08 | `update` changing `createdAt` to a different timestamp                                                                              | ❌ Denied  |
| RULE-09 | `update` with `role: 'superadmin'`                                                                                                  | ❌ Denied  |
| RULE-10 | `delete` on `users/anyId`                                                                                                           | ❌ Denied  |

**How to run a simulation:**

1. Open Rules Playground
2. Set Simulation type (`get`, `create`, `update`, `delete`)
3. Set Location (e.g. `/databases/(default)/documents/users/abc`)
4. For mutations, paste the document body into the simulation form
5. Click "Run" — top of pane shows ✅ Allowed or ❌ Denied with the matching rule line highlighted
6. Tick the corresponding RULE-XX checkbox above as you go

This is slower than automated rule tests but every case is exercisable with no extra tooling. Run all 10 simulations as a block after `firebase deploy --only firestore:rules`.

---

## 7. Out of scope (and why)

These are deliberate exclusions. Called out in the README Trade-offs section.

| Not tested                                                | Reason                                                                                                                      |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Cloud Function internal logic beyond shape                | The function is a three-line pass-through to Admin SDK — testing it adds little over testing the rules and service together |
| Visual regression (Percy, Chromatic)                      | Out of scope for take-home; costly to set up                                                                                |
| Load / performance testing                                | App handles dozens of users; load is not a realistic concern                                                                |
| Cross-browser beyond Chrome/Firefox/Safari latest         | Material handles this; no custom CSS hacks                                                                                  |
| Automated E2E (Playwright/Cypress)                        | Would take 3+ hours to set up and write meaningfully; manual QA covers the same flows                                       |
| Network failure scenarios beyond manual kill-switch test  | Hard to simulate reliably in automated tests; Firestore's own retry logic handles most cases                                |
| Accessibility beyond baseline (screen reader walkthrough) | Basic a11y (aria-label, keyboard focus) covered; full audit is production-grade work                                        |
| i18n                                                      | Not required by brief, not implemented                                                                                      |

---

## 9. Test execution order (when building)

Don't write all tests at the end. Write them alongside each feature, per the build order:

| Build step                | Tests to write                                                  |
| ------------------------- | --------------------------------------------------------------- |
| FEAT-02 (read/display)    | UST-01, UST-02, UST-03, INT-01, INT-02                          |
| FEAT-03 (add)             | UST-04–07, FORM-01–08, FORM-11, FORM-12, INT-03, INT-04, INT-05 |
| FEAT-04 (search)          | SEARCH-01–08, INT-10                                            |
| FEAT-05 (edit)            | UST-08, UST-09, FORM-09, FORM-10                                |
| FEAT-06 (disable)         | UST-10, UST-11, INT-09, INT-11                                  |
| FEAT-07 (delete)          | UST-12, UST-13, CONF-01–04, INT-06, INT-07, INT-08              |
| FEAT-08 (polish baseline) | UST-14, UST-15 + (manual QA section 5.9, 5.10)                  |
| FEAT-08b (theme)          | THEME-01–06 + manual QA section 5.9b                            |
| FEAT-08c (responsive)     | RESP-01–04 + manual QA section 5.9c                             |
| FEAT-09 (CSV export)      | CSV-01–10, INT-12, INT-13                                       |
| FEAT-09b (sort)           | SORT-01–06                                                      |
| FEAT-9c (disabled filter) | DISABLED-01–06, INT-14, manual QA section 5.8c                  |
| FEAT-9d (pagination)      | PAG-01–08, manual QA section 5.8d                               |
| FEAT-10 (rules deploy)    | RULE-01–10                                                      |
| FEAT-11 (hosting deploy)  | Full manual QA (section 5)                                      |

If you need to trim, cut in this order: rules tests (rely on Rules Playground manual) → integration tests → advanced unit tests. Never cut: the service unit tests and the manual QA checklist.
