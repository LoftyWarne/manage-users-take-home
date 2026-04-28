import { AbstractControl, ValidatorFn } from '@angular/forms';
import { User } from '../models/user';

/**
 * Synchronous validator that rejects a username already taken by
 * another user (case-insensitive, trimmed). In edit mode `currentId`
 * is excluded so a user can resave their own name unchanged.
 *
 * Client-side enforcement only — see DEC-35 for the documented race
 * window and why a server-side check was rejected.
 */
export function uniqueUsernameValidator(
  getUsers: () => readonly Pick<User, 'id' | 'username'>[],
  currentId?: string,
): ValidatorFn {
  return (control: AbstractControl) => {
    const raw = control.value;
    if (typeof raw !== 'string') return null;
    const needle = raw.trim().toLowerCase();
    if (!needle) return null;
    const collision = getUsers().some(
      (u) => u.id !== currentId && u.username.trim().toLowerCase() === needle,
    );
    return collision ? { unique: true } : null;
  };
}
