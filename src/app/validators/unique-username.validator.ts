import { AbstractControl, ValidatorFn } from '@angular/forms';
import { User } from '../models/user';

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
