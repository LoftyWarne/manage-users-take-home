import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideZonelessChangeDetection } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of } from 'rxjs';
import { Timestamp } from '@angular/fire/firestore';
import { UsersComponent } from './users.component';
import { UsersService } from '../../services/users.service';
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

  function setup(users: User[], loading = false): void {
    addUserSpy = jasmine.createSpy('addUser').and.returnValue(Promise.resolve());
    dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);

    // Default: simulate an immediately-cancelled dialog
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    dialogSpy.open.and.returnValue({ afterClosed: () => of(undefined) } as any);

    const mockService = {
      users: signal(users),
      loading: signal(loading),
      addUser: addUserSpy,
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
});
