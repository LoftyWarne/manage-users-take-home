import { Injectable, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Firestore, collection, collectionData, orderBy, query } from '@angular/fire/firestore';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { User } from '../models/user';

@Injectable({ providedIn: 'root' })
export class UsersService {
  private readonly firestore = inject(Firestore);

  protected queryUsers(): Observable<User[]> {
    const q = query(collection(this.firestore, 'users'), orderBy('createdAt', 'desc'));
    return collectionData(q, { idField: 'id' }) as Observable<User[]>;
  }

  private readonly _loading = signal(true);
  readonly loading = this._loading.asReadonly();

  readonly users = toSignal(this.queryUsers().pipe(tap(() => this._loading.set(false))), {
    initialValue: [] as User[],
  });
}
