import { Injectable, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DocumentData, DocumentReference, Firestore, Timestamp } from '@angular/fire/firestore';
import { Functions } from '@angular/fire/functions';
import { Subject, Observable } from 'rxjs';
import { UsersService } from './users.service';
import { User, UserWrite } from '../models/user';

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
  let capturedWrite: UserWrite | null;
  let addDocShouldFail: boolean;

  @Injectable()
  class TestableUsersService extends UsersService {
    protected override queryUsers(): Observable<User[]> {
      return usersSubject.asObservable();
    }

    protected override callAddDoc(
      data: UserWrite,
    ): Promise<DocumentReference<DocumentData, DocumentData>> {
      capturedWrite = data;
      if (addDocShouldFail) return Promise.reject(new Error('Firestore error'));
      return Promise.resolve({ id: 'new-id' } as unknown as DocumentReference<
        DocumentData,
        DocumentData
      >);
    }
  }

  beforeEach(() => {
    usersSubject = new Subject<User[]>();
    capturedWrite = null;
    addDocShouldFail = false;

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

  it('UST-04: addUser() writes correct shape to Firestore', async () => {
    await service.addUser('alice', 'admin');
    expect(capturedWrite).toEqual(
      jasmine.objectContaining({ username: 'alice', role: 'admin', disabled: false }),
    );
  });

  it('UST-05: addUser() trims whitespace from username', async () => {
    await service.addUser('  alice  ', 'admin');
    expect(capturedWrite?.username).toBe('alice');
  });

  it('UST-06: addUser() writes serverTimestamp() for createdAt (not a Date)', async () => {
    await service.addUser('alice', 'admin');
    expect(capturedWrite?.createdAt).toBeTruthy();
    expect(capturedWrite?.createdAt instanceof Date).toBeFalse();
  });

  it('UST-07: addUser() rejects if Firestore throws', async () => {
    addDocShouldFail = true;
    await expectAsync(service.addUser('alice', 'admin')).toBeRejected();
  });
});
