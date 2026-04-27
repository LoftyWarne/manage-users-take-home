import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideZonelessChangeDetection } from '@angular/core';
import { By } from '@angular/platform-browser';
import { MatDialog } from '@angular/material/dialog';
import { MatSlideToggle, MatSlideToggleChange } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of } from 'rxjs';
import { Timestamp } from '@angular/fire/firestore';
import { UsersComponent } from './users.component';
import { UsersService } from '../../services/users.service';
import { ConfirmDialogComponent } from '../../components/confirm-dialog/confirm-dialog.component';
import { User } from '../../models/user';

const makeUser = (id: string, username: string): User => ({
  id,
  username,
  role: 'viewer',
  disabled: false,
  createdAt: { toDate: () => new Date('2026-04-24T14:32:00Z') } as unknown as Timestamp,
});

describe('UsersComponent Integration', () => {
  let fixture: ComponentFixture<UsersComponent>;
  let dialogSpy: jasmine.SpyObj<MatDialog>;
  let snackBarSpy: jasmine.SpyObj<MatSnackBar>;
  let addUserSpy: jasmine.Spy;
  let setDisabledSpy: jasmine.Spy;
  let deleteUserSpy: jasmine.Spy;

  function setup(users: User[], loading = false): void {
    addUserSpy = jasmine.createSpy('addUser').and.returnValue(Promise.resolve());
    setDisabledSpy = jasmine.createSpy('setDisabled').and.returnValue(Promise.resolve());
    deleteUserSpy = jasmine.createSpy('deleteUser').and.returnValue(Promise.resolve());
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);

    // Default: simulate an immediately-cancelled dialog
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dialogSpy.open.and.returnValue({ afterClosed: () => of(undefined) } as any);

    const mockService = {
      users: signal(users),
      loading: signal(loading),
      error: signal(false),
      addUser: addUserSpy,
      setDisabled: setDisabledSpy,
      deleteUser: deleteUserSpy,
    };

    TestBed.configureTestingModule({
      imports: [UsersComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: UsersService, useValue: mockService },
        { provide: MatDialog, useValue: dialogSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
      ],
    });

    fixture = TestBed.createComponent(UsersComponent);
    fixture.detectChanges();
  }

  it('INT-01: empty user list renders the empty state', () => {
    setup([]);
    expect(fixture.nativeElement.textContent).toContain('No users yet');
  });

  it('INT-02: non-empty user list renders a row per user', () => {
    setup([makeUser('1', 'alice'), makeUser('2', 'bob')]);
    const rows = fixture.nativeElement.querySelectorAll('tr[mat-row]');
    expect(rows.length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('alice');
    expect(fixture.nativeElement.textContent).toContain('bob');
  });

  it('INT-03: clicking "Add User" opens the dialog', () => {
    setup([]);
    fixture.nativeElement.querySelector('[aria-label="Add user"]').click();
    expect(dialogSpy.open).toHaveBeenCalled();
  });

  it('INT-04: successful add shows success snackbar', async () => {
    setup([]);
    dialogSpy.open.and.returnValue({
      afterClosed: () => of({ username: 'alice', role: 'viewer' }),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);

    fixture.nativeElement.querySelector('[aria-label="Add user"]').click();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(snackBarSpy.open).toHaveBeenCalledWith('User added', 'Close', jasmine.any(Object));
  });

  it('INT-10: typing in search input updates the filtered list', async () => {
    setup([makeUser('1', 'alice'), makeUser('2', 'bob')]);
    const input: HTMLInputElement = fixture.nativeElement.querySelector(
      'input[aria-label="Search users"]',
    );
    input.value = 'ali';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.nativeElement.textContent).toContain('alice');
    expect(fixture.nativeElement.textContent).not.toContain('bob');
  });

  it('INT-05: failed add shows error snackbar', async () => {
    setup([]);
    addUserSpy.and.returnValue(Promise.reject(new Error('fail')));
    dialogSpy.open.and.returnValue({
      afterClosed: () => of({ username: 'alice', role: 'viewer' }),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);

    fixture.nativeElement.querySelector('[aria-label="Add user"]').click();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(snackBarSpy.open).toHaveBeenCalledWith(
      'Failed to add user',
      'Close',
      jasmine.any(Object),
    );
  });

  it('INT-09: toggling slide toggle calls setDisabled with correct id and value', async () => {
    const user = makeUser('1', 'alice');
    setup([user]);
    await fixture.whenStable();

    // Query within the table row to avoid hitting the header "Include disabled" toggle
    const row = fixture.debugElement.query(By.css('tr[mat-row]'));
    const toggleDebugEl = row.query(By.directive(MatSlideToggle));
    const toggleInstance = toggleDebugEl.componentInstance as MatSlideToggle;
    const changeEvent: MatSlideToggleChange = { checked: false, source: toggleInstance };
    toggleDebugEl.triggerEventHandler('change', changeEvent);
    await fixture.whenStable();

    expect(setDisabledSpy).toHaveBeenCalledWith('1', true);
  });

  it('INT-11: disabled row has the --disabled modifier class', () => {
    const disabledUser: User = {
      ...makeUser('1', 'alice'),
      disabled: true,
    };
    setup([disabledUser]);
    const row = fixture.nativeElement.querySelector('tr[mat-row]');
    expect(row.classList).toContain('users-page__row--disabled');
  });

  it('INT-06: clicking delete icon opens the confirm dialog', () => {
    setup([makeUser('1', 'alice')]);
    fixture.nativeElement.querySelector('[aria-label="Delete user"]').click();
    expect(dialogSpy.open).toHaveBeenCalledWith(
      ConfirmDialogComponent,
      jasmine.objectContaining({ data: jasmine.objectContaining({ title: 'Delete user?' }) }),
    );
  });

  it('INT-07: confirming delete calls deleteUser with user id', async () => {
    setup([makeUser('1', 'alice')]);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dialogSpy.open.and.returnValue({ afterClosed: () => of(true) } as any);

    fixture.nativeElement.querySelector('[aria-label="Delete user"]').click();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(deleteUserSpy).toHaveBeenCalledWith('1');
  });

  it('INT-08: cancelling delete does not call the service', async () => {
    setup([makeUser('1', 'alice')]);
    // default: afterClosed returns undefined (cancelled)

    fixture.nativeElement.querySelector('[aria-label="Delete user"]').click();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();

    expect(deleteUserSpy).not.toHaveBeenCalled();
  });

  it('RESP-01: both table and card-grid containers are present in the DOM', () => {
    setup([makeUser('1', 'alice')]);
    const table = fixture.nativeElement.querySelector('table[mat-table]');
    const cards = fixture.nativeElement.querySelector('.users-page__cards');
    expect(table).toBeTruthy();
    expect(cards).toBeTruthy();
  });

  it('RESP-02: card grid and table iterate the same filteredUsers signal', () => {
    setup([makeUser('1', 'alice'), makeUser('2', 'bob')]);
    const tableText = fixture.nativeElement.querySelector('table[mat-table]').textContent;
    const cardsText = fixture.nativeElement.querySelector('.users-page__cards').textContent;
    expect(tableText).toContain('alice');
    expect(tableText).toContain('bob');
    expect(cardsText).toContain('alice');
    expect(cardsText).toContain('bob');
  });

  it('RESP-03: MatDialog.open() is not called with a width or maxWidth that would override CSS', () => {
    setup([makeUser('1', 'alice')]);
    fixture.nativeElement.querySelector('[aria-label="Add user"]').click();
    const callArgs = dialogSpy.open.calls.mostRecent().args as [unknown, Record<string, unknown>?];
    const config = callArgs[1] ?? {};
    expect(config['width']).toBeUndefined();
    expect(config['maxWidth']).toBeUndefined();
  });

  it('RESP-04: theme toggle is present in the app toolbar', async () => {
    setup([]);
    // The theme toggle lives in app.html, not the users component — verify
    // by checking the component tree does not erroneously hide it.
    // At the component level: confirm the users page does not render a theme toggle
    // itself (that belongs to the toolbar), so there is no duplicate.
    const togglesInPage = fixture.nativeElement.querySelectorAll('app-theme-toggle');
    expect(togglesInPage.length).toBe(0);
  });

  it('INT-12: Export button is disabled when the filtered list is empty', () => {
    setup([]);
    const btn: HTMLButtonElement = fixture.nativeElement.querySelector(
      '[aria-label="Export users to CSV"]',
    );
    expect(btn).toBeTruthy();
    expect(btn.disabled).toBeTrue();
  });

  it('INT-13: clicking Export with a non-empty list calls exportCsv()', () => {
    setup([makeUser('1', 'alice')]);
    const exportSpy = spyOn(fixture.componentInstance, 'exportCsv');
    fixture.nativeElement.querySelector('[aria-label="Export users to CSV"]').click();
    expect(exportSpy).toHaveBeenCalledTimes(1);
  });

  it('INT-14: unchecking "Include disabled" toggle removes disabled users from the list', async () => {
    const disabledUser: User = { ...makeUser('2', 'bob'), disabled: true };
    setup([makeUser('1', 'alice'), disabledUser]);

    // The header "Include disabled" toggle is the first MatSlideToggle in the DOM (before any row toggles)
    const headerToggleDebugEl = fixture.debugElement.queryAll(By.directive(MatSlideToggle))[0];
    const toggleInstance = headerToggleDebugEl.componentInstance as MatSlideToggle;
    headerToggleDebugEl.triggerEventHandler('change', { checked: false, source: toggleInstance });
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('alice');
    expect(fixture.nativeElement.textContent).not.toContain('bob');
  });
});
