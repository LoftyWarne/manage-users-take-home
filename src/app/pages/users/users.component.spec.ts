import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideZonelessChangeDetection } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Timestamp } from '@angular/fire/firestore';
import { UsersComponent } from './users.component';
import { UsersService } from '../../services/users.service';
import { User } from '../../models/user';

const makeUser = (
  id: string,
  username: string,
  role: User['role'] = 'viewer',
  createdAtIso = '2026-04-24T14:32:00Z',
  disabled = false,
): User => {
  const ms = new Date(createdAtIso).getTime();
  return {
    id,
    username,
    role,
    disabled,
    createdAt: { toDate: () => new Date(createdAtIso), toMillis: () => ms } as unknown as Timestamp,
  };
};

describe('UsersComponent — filteredUsers computed signal', () => {
  let fixture: ComponentFixture<UsersComponent>;
  let usersSignal: ReturnType<typeof signal<User[]>>;

  function setup(users: User[]): void {
    usersSignal = signal(users);
    TestBed.configureTestingModule({
      imports: [UsersComponent],
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: UsersService,
          useValue: {
            users: usersSignal,
            loading: signal(false),
            error: signal(false),
            addUser: () => Promise.resolve(),
          },
        },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) },
        { provide: MatSnackBar, useValue: jasmine.createSpyObj('MatSnackBar', ['open']) },
      ],
    });
    fixture = TestBed.createComponent(UsersComponent);
    fixture.detectChanges();
  }

  it('SEARCH-01: empty searchTerm returns all users', () => {
    setup([makeUser('1', 'alice'), makeUser('2', 'bob')]);
    expect(fixture.componentInstance.filteredUsers().length).toBe(2);
  });

  it('SEARCH-02: substring of username filters to matching users', () => {
    setup([makeUser('1', 'alice'), makeUser('2', 'bob')]);
    fixture.componentInstance.searchTerm.set('ali');
    const result = fixture.componentInstance.filteredUsers();
    expect(result.length).toBe(1);
    expect(result[0].username).toBe('alice');
  });

  it('SEARCH-03: substring of role filters to matching users', () => {
    setup([makeUser('1', 'alice', 'admin'), makeUser('2', 'bob', 'editor')]);
    fixture.componentInstance.searchTerm.set('edit');
    const result = fixture.componentInstance.filteredUsers();
    expect(result.length).toBe(1);
    expect(result[0].username).toBe('bob');
  });

  it('SEARCH-04: match is case-insensitive', () => {
    setup([
      makeUser('1', 'alice', 'admin'),
      makeUser('2', 'bob', 'editor'),
      makeUser('3', 'dave', 'admin'),
    ]);
    fixture.componentInstance.searchTerm.set('ADMIN');
    const result = fixture.componentInstance.filteredUsers();
    expect(result.length).toBe(2);
    expect(result.map((u) => u.username)).toEqual(jasmine.arrayContaining(['alice', 'dave']));
  });

  it('SEARCH-05: whitespace-only term is treated as empty and returns all users', () => {
    setup([makeUser('1', 'alice'), makeUser('2', 'bob')]);
    fixture.componentInstance.searchTerm.set('   ');
    expect(fixture.componentInstance.filteredUsers().length).toBe(2);
  });

  it('SEARCH-06: term with no matches returns empty array', () => {
    setup([makeUser('1', 'alice'), makeUser('2', 'bob')]);
    fixture.componentInstance.searchTerm.set('xyz');
    expect(fixture.componentInstance.filteredUsers()).toEqual([]);
  });

  it('SEARCH-07: filteredUsers updates when users signal changes', () => {
    setup([makeUser('1', 'alice')]);
    fixture.componentInstance.searchTerm.set('ali');
    expect(fixture.componentInstance.filteredUsers().length).toBe(1);
    usersSignal.set([makeUser('1', 'alice'), makeUser('2', 'alistair')]);
    expect(fixture.componentInstance.filteredUsers().length).toBe(2);
  });

  it('SEARCH-08: filteredUsers updates when searchTerm changes', () => {
    setup([makeUser('1', 'alice'), makeUser('2', 'bob')]);
    expect(fixture.componentInstance.filteredUsers().length).toBe(2);
    fixture.componentInstance.searchTerm.set('ali');
    expect(fixture.componentInstance.filteredUsers().length).toBe(1);
    fixture.componentInstance.searchTerm.set('');
    expect(fixture.componentInstance.filteredUsers().length).toBe(2);
  });
});

describe('UsersComponent — sortable columns', () => {
  let fixture: ComponentFixture<UsersComponent>;

  function setup(users: User[]): void {
    TestBed.configureTestingModule({
      imports: [UsersComponent],
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: UsersService,
          useValue: {
            users: signal(users),
            loading: signal(false),
            error: signal(false),
            addUser: () => Promise.resolve(),
          },
        },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) },
        { provide: MatSnackBar, useValue: jasmine.createSpyObj('MatSnackBar', ['open']) },
      ],
    });
    fixture = TestBed.createComponent(UsersComponent);
    fixture.detectChanges();
  }

  it('SORT-01: no active sort preserves original order', () => {
    setup([makeUser('1', 'zara'), makeUser('2', 'alice'), makeUser('3', 'mike')]);
    const usernames = fixture.componentInstance.filteredUsers().map((u) => u.username);
    expect(usernames).toEqual(['zara', 'alice', 'mike']);
  });

  it('SORT-02: sort by username asc orders A→Z', () => {
    setup([makeUser('1', 'zara'), makeUser('2', 'alice'), makeUser('3', 'mike')]);
    fixture.componentInstance.onSortChange({ active: 'username', direction: 'asc' });
    const usernames = fixture.componentInstance.filteredUsers().map((u) => u.username);
    expect(usernames).toEqual(['alice', 'mike', 'zara']);
  });

  it('SORT-03: sort by username desc orders Z→A', () => {
    setup([makeUser('1', 'zara'), makeUser('2', 'alice'), makeUser('3', 'mike')]);
    fixture.componentInstance.onSortChange({ active: 'username', direction: 'desc' });
    const usernames = fixture.componentInstance.filteredUsers().map((u) => u.username);
    expect(usernames).toEqual(['zara', 'mike', 'alice']);
  });

  it('SORT-04: sort by role asc orders alphabetically', () => {
    setup([
      makeUser('1', 'a', 'viewer'),
      makeUser('2', 'b', 'admin'),
      makeUser('3', 'c', 'editor'),
    ]);
    fixture.componentInstance.onSortChange({ active: 'role', direction: 'asc' });
    const roles = fixture.componentInstance.filteredUsers().map((u) => u.role);
    expect(roles).toEqual(['admin', 'editor', 'viewer']);
  });

  it('SORT-05: sort by createdAt asc puts oldest first', () => {
    setup([
      makeUser('1', 'newest', 'viewer', '2026-04-26T00:00:00Z'),
      makeUser('2', 'oldest', 'viewer', '2026-04-24T00:00:00Z'),
      makeUser('3', 'middle', 'viewer', '2026-04-25T00:00:00Z'),
    ]);
    fixture.componentInstance.onSortChange({ active: 'createdAt', direction: 'asc' });
    const usernames = fixture.componentInstance.filteredUsers().map((u) => u.username);
    expect(usernames).toEqual(['oldest', 'middle', 'newest']);
  });

  it('SORT-06: sort + search — sort applied to filtered subset only', () => {
    setup([
      makeUser('1', 'zara_admin', 'admin'),
      makeUser('2', 'alice_admin', 'admin'),
      makeUser('3', 'mike_viewer', 'viewer'),
    ]);
    fixture.componentInstance.searchTerm.set('admin');
    fixture.componentInstance.onSortChange({ active: 'username', direction: 'asc' });
    const usernames = fixture.componentInstance.filteredUsers().map((u) => u.username);
    expect(usernames).toEqual(['alice_admin', 'zara_admin']);
  });
});

describe('UsersComponent — disabled filter', () => {
  let fixture: ComponentFixture<UsersComponent>;
  let usersSignal: ReturnType<typeof signal<User[]>>;

  function setup(users: User[]): void {
    usersSignal = signal(users);
    TestBed.configureTestingModule({
      imports: [UsersComponent],
      providers: [
        provideZonelessChangeDetection(),
        {
          provide: UsersService,
          useValue: {
            users: usersSignal,
            loading: signal(false),
            error: signal(false),
            addUser: () => Promise.resolve(),
          },
        },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) },
        { provide: MatSnackBar, useValue: jasmine.createSpyObj('MatSnackBar', ['open']) },
      ],
    });
    fixture = TestBed.createComponent(UsersComponent);
    fixture.detectChanges();
  }

  it('DISABLED-01: showDisabled defaults to true — all users shown including disabled', () => {
    setup([makeUser('1', 'alice'), makeUser('2', 'bob', 'viewer', undefined, true)]);
    expect(fixture.componentInstance.filteredUsers().length).toBe(2);
  });

  it('DISABLED-02: showDisabled(false) hides disabled users', () => {
    setup([makeUser('1', 'alice'), makeUser('2', 'bob', 'viewer', undefined, true)]);
    fixture.componentInstance.showDisabled.set(false);
    const result = fixture.componentInstance.filteredUsers();
    expect(result.length).toBe(1);
    expect(result[0].username).toBe('alice');
  });

  it('DISABLED-03: showDisabled(false) keeps enabled users in the list', () => {
    setup([
      makeUser('1', 'alice'),
      makeUser('2', 'bob', 'viewer', undefined, true),
      makeUser('3', 'carol'),
    ]);
    fixture.componentInstance.showDisabled.set(false);
    const usernames = fixture.componentInstance.filteredUsers().map((u) => u.username);
    expect(usernames).toEqual(jasmine.arrayContaining(['alice', 'carol']));
    expect(usernames).not.toContain('bob');
  });

  it('DISABLED-04: filter updates reactively when showDisabled changes', () => {
    setup([makeUser('1', 'alice'), makeUser('2', 'bob', 'viewer', undefined, true)]);
    fixture.componentInstance.showDisabled.set(false);
    expect(fixture.componentInstance.filteredUsers().length).toBe(1);
    fixture.componentInstance.showDisabled.set(true);
    expect(fixture.componentInstance.filteredUsers().length).toBe(2);
  });

  it('DISABLED-05: showDisabled(false) + search — both filters compose', () => {
    setup([
      makeUser('1', 'alice_enabled'),
      makeUser('2', 'alice_disabled', 'viewer', undefined, true),
      makeUser('3', 'bob'),
    ]);
    fixture.componentInstance.showDisabled.set(false);
    fixture.componentInstance.searchTerm.set('alice');
    const result = fixture.componentInstance.filteredUsers();
    expect(result.length).toBe(1);
    expect(result[0].username).toBe('alice_enabled');
  });

  it('DISABLED-06: setting showDisabled back to true restores disabled users', () => {
    setup([makeUser('1', 'alice'), makeUser('2', 'bob', 'viewer', undefined, true)]);
    fixture.componentInstance.showDisabled.set(false);
    expect(fixture.componentInstance.filteredUsers().length).toBe(1);
    fixture.componentInstance.showDisabled.set(true);
    expect(fixture.componentInstance.filteredUsers().length).toBe(2);
    expect(fixture.componentInstance.filteredUsers().map((u) => u.username)).toContain('bob');
  });
});
