import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideZonelessChangeDetection } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Timestamp } from '@angular/fire/firestore';
import { UsersComponent } from './users.component';
import { UsersService } from '../../services/users.service';
import { User } from '../../models/user';

const makeUser = (id: string, username: string, role: User['role'] = 'viewer'): User => ({
  id,
  username,
  role,
  disabled: false,
  createdAt: { toDate: () => new Date('2026-04-24T14:32:00Z') } as unknown as Timestamp,
});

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
