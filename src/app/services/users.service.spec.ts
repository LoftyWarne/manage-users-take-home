import { Injectable, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Firestore, Timestamp } from '@angular/fire/firestore';
import { Functions } from '@angular/fire/functions';
import { Subject, Observable } from 'rxjs';
import { UsersService } from './users.service';
import { User } from '../models/user';

const makeUser = (id: string, username: string): User => ({
  id,
  username,
  role: 'viewer',
  disabled: false,
  createdAt: {} as Timestamp,
});

describe('UsersService', () => {
  let service: UsersService;
  let usersSubject: Subject<User[]>;

  @Injectable()
  class TestableUsersService extends UsersService {
    protected override queryUsers(): Observable<User[]> {
      return usersSubject.asObservable();
    }
  }

  beforeEach(() => {
    usersSubject = new Subject<User[]>();

    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: UsersService, useClass: TestableUsersService },
        { provide: Firestore, useValue: {} },
        { provide: Functions, useValue: {} },
      ],
    });
    service = TestBed.inject(UsersService);
  });

  it('UST-01: users signal has [] as initial value', () => {
    expect(service.users()).toEqual([]);
  });

  it('UST-02: users signal emits a list after collectionData resolves', () => {
    const users = [makeUser('1', 'alice')];
    usersSubject.next(users);
    expect(service.users()).toEqual(users);
  });

  it('UST-03: users signal updates when the collection changes', () => {
    const first = [makeUser('1', 'alice')];
    const second = [makeUser('1', 'alice'), makeUser('2', 'bob')];
    usersSubject.next(first);
    expect(service.users()).toEqual(first);
    usersSubject.next(second);
    expect(service.users()).toEqual(second);
  });
});
