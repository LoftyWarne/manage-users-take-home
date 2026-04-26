import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideZonelessChangeDetection } from '@angular/core';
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

  function setup(users: User[], loading = false): void {
    const mockService = {
      users: signal(users),
      loading: signal(loading),
    };

    TestBed.configureTestingModule({
      imports: [UsersComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: UsersService, useValue: mockService },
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
});
