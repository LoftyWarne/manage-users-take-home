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
  let capturedUpdateId: string | null;
  let capturedUpdateData: { username?: string; role?: string } | null;
  let capturedSetDisabledId: string | null;
  let capturedSetDisabledValue: boolean | null;
  let capturedDeleteId: string | null;
  let deleteShouldFail: boolean;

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

    protected override callUpdateDoc(
      id: string,
      data: { username?: string; role?: string },
    ): Promise<void> {
      capturedUpdateId = id;
      capturedUpdateData = data;
      return Promise.resolve();
    }

    protected override callSetDisabled(id: string, disabled: boolean): Promise<void> {
      capturedSetDisabledId = id;
      capturedSetDisabledValue = disabled;
      return Promise.resolve();
    }

    protected override callDeleteUser(id: string): Promise<unknown> {
      capturedDeleteId = id;
      if (deleteShouldFail) return Promise.reject(new Error('Function error'));
      return Promise.resolve({ ok: true });
    }
  }

  beforeEach(() => {
    usersSubject = new Subject<User[]>();
    capturedWrite = null;
    addDocShouldFail = false;
    capturedUpdateId = null;
    capturedUpdateData = null;
    capturedSetDisabledId = null;
    capturedSetDisabledValue = null;
    capturedDeleteId = null;
    deleteShouldFail = false;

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

  it('UST-08: updateUser() writes only the fields passed in', async () => {
    await service.updateUser('user-1', { role: 'admin' });
    expect(capturedUpdateId).toBe('user-1');
    expect(capturedUpdateData).toEqual({ role: 'admin' });
    expect(capturedUpdateData?.['username']).toBeUndefined();
  });

  it('UST-09: updateUser() trims username if provided', async () => {
    await service.updateUser('user-1', { username: '  alice  ', role: 'viewer' });
    expect(capturedUpdateData?.username).toBe('alice');
  });

  it('UST-10: setDisabled(id, true) writes { disabled: true }', async () => {
    await service.setDisabled('user-1', true);
    expect(capturedSetDisabledId).toBe('user-1');
    expect(capturedSetDisabledValue).toBeTrue();
  });

  it('UST-11: setDisabled(id, false) writes { disabled: false }', async () => {
    await service.setDisabled('user-1', false);
    expect(capturedSetDisabledId).toBe('user-1');
    expect(capturedSetDisabledValue).toBeFalse();
  });

  it('UST-12: deleteUser(id) invokes the deleteUser callable with { id }', async () => {
    await service.deleteUser('user-1');
    expect(capturedDeleteId).toBe('user-1');
  });

  it('UST-13: deleteUser() surfaces errors from the function', async () => {
    deleteShouldFail = true;
    await expectAsync(service.deleteUser('user-1')).toBeRejected();
  });

  it('UST-14: loading signal starts as true before any emission', () => {
    expect(service.loading()).toBeTrue();
  });

  it('UST-15: loading signal flips to false after collectionData emits', () => {
    usersSubject.next([]);
    expect(service.loading()).toBeFalse();
  });
});
