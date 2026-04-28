import { Injectable, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  DocumentData,
  DocumentReference,
  Firestore,
  addDoc,
  collection,
  collectionData,
  doc,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from '@angular/fire/firestore';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { Observable, Subject, of } from 'rxjs';
import { catchError, startWith, switchMap, tap } from 'rxjs/operators';
import { Role, User, UserWrite } from '../models/user';

@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly firestore = inject(Firestore);
  private readonly functions = inject(Functions);

  // The protected wrappers below are test seams: subclasses in specs override
  // them so we don't have to spy on AngularFire module functions (incompatible
  // with Karma + ESBuild). They're thin pass-throughs, so excluded from coverage.

  /* istanbul ignore next */
  protected queryUsers(): Observable<User[]> {
    const q = query(collection(this.firestore, 'users'), orderBy('createdAt', 'desc'));
    return collectionData(q, { idField: 'id' }) as Observable<User[]>;
  }

  /* istanbul ignore next */
  protected callAddDoc(data: UserWrite): Promise<DocumentReference<DocumentData, DocumentData>> {
    return addDoc(collection(this.firestore, 'users'), data);
  }

  /* istanbul ignore next */
  protected callUpdateDoc(id: string, data: { username?: string; role?: Role }): Promise<void> {
    return updateDoc(doc(this.firestore, 'users', id), data);
  }

  /* istanbul ignore next */
  protected callSetDisabled(id: string, disabled: boolean): Promise<void> {
    return updateDoc(doc(this.firestore, 'users', id), { disabled });
  }

  /* istanbul ignore next */
  protected callDeleteUser(id: string): Promise<unknown> {
    return httpsCallable<{ id: string }, { ok: boolean }>(this.functions, 'deleteUser')({ id });
  }

  private readonly _loading = signal(true);
  readonly loading = this._loading.asReadonly();

  private readonly _error = signal(false);
  readonly error = this._error.asReadonly();

  // Resubscribe trigger. collectionData's stream terminates after the
  // catchError below, so retryLoad() pushes here to tear down and
  // re-establish the live listener.
  private readonly refresh$ = new Subject<void>();

  readonly users = toSignal(
    this.refresh$.pipe(
      startWith(undefined as void),
      switchMap(() => {
        this._loading.set(true);
        this._error.set(false);
        return this.queryUsers().pipe(
          tap(() => this._loading.set(false)),
          catchError((err) => {
            this._loading.set(false);
            this._error.set(true);
            console.error('[UsersService] Firestore error:', err);
            return of([] as User[]);
          }),
        );
      }),
    ),
    { initialValue: [] as User[] },
  );

  refresh(): void {
    this.refresh$.next();
  }

  /** Patches username and/or role. Trims username before write. */
  async updateUser(id: string, changes: Partial<Pick<User, 'username' | 'role'>>): Promise<void> {
    const data: { username?: string; role?: Role } = {};
    if (changes.username !== undefined) data.username = changes.username.trim();
    if (changes.role !== undefined) data.role = changes.role;
    await this.callUpdateDoc(id, data);
  }

  async setDisabled(id: string, disabled: boolean): Promise<void> {
    await this.callSetDisabled(id, disabled);
  }

  /**
   * Deletes via the deleteUser Cloud Function. Firestore rules deny
   * client deletes; the function uses the Admin SDK to bypass them.
   * See DEC-14, DEC-18.
   */
  async deleteUser(id: string): Promise<void> {
    await this.callDeleteUser(id);
  }

  /** Creates a user with serverTimestamp() createdAt and disabled=false. Trims username. */
  async addUser(username: string, role: Role): Promise<void> {
    const data: UserWrite = {
      username: username.trim(),
      role,
      disabled: false,
      createdAt: serverTimestamp(),
    };
    await this.callAddDoc(data);
  }
}
