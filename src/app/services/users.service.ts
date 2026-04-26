import { Injectable, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  DocumentData,
  DocumentReference,
  Firestore,
  addDoc,
  collection,
  collectionData,
  orderBy,
  query,
  serverTimestamp,
} from '@angular/fire/firestore';
import { Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { Role, User, UserWrite } from '../models/user';

@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly firestore = inject(Firestore);

  protected queryUsers(): Observable<User[]> {
    const q = query(collection(this.firestore, 'users'), orderBy('createdAt', 'desc'));
    return collectionData(q, { idField: 'id' }) as Observable<User[]>;
  }

  protected callAddDoc(data: UserWrite): Promise<DocumentReference<DocumentData, DocumentData>> {
    return addDoc(collection(this.firestore, 'users'), data);
  }

  private readonly _loading = signal(true);
  readonly loading = this._loading.asReadonly();

  readonly users = toSignal(
    this.queryUsers().pipe(
      tap(() => this._loading.set(false)),
      catchError((err) => {
        this._loading.set(false);
        console.error('[UsersService] Firestore error:', err);
        return of([] as User[]);
      }),
    ),
    { initialValue: [] as User[] },
  );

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
