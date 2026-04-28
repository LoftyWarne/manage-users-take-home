import { FormControl } from '@angular/forms';
import { uniqueUsernameValidator } from './unique-username.validator';

const list = [
  { id: '1', username: 'alice' },
  { id: '2', username: 'Bob' },
];

describe('uniqueUsernameValidator', () => {
  it('UNIQUE-01: returns null for empty value', () => {
    const v = uniqueUsernameValidator(() => list);
    expect(v(new FormControl(''))).toBeNull();
    expect(v(new FormControl('   '))).toBeNull();
  });

  it('UNIQUE-02: returns null for a unique value', () => {
    const v = uniqueUsernameValidator(() => list);
    expect(v(new FormControl('charlie'))).toBeNull();
  });

  it('UNIQUE-03: flags exact-case collision', () => {
    const v = uniqueUsernameValidator(() => list);
    expect(v(new FormControl('alice'))).toEqual({ unique: true });
  });

  it('UNIQUE-04: flags collision ignoring case and surrounding whitespace', () => {
    const v = uniqueUsernameValidator(() => list);
    expect(v(new FormControl('  ALICE  '))).toEqual({ unique: true });
    expect(v(new FormControl('bob'))).toEqual({ unique: true });
  });

  it('UNIQUE-05: in edit mode, allows a user to keep their own name', () => {
    const v = uniqueUsernameValidator(() => list, '1');
    expect(v(new FormControl('alice'))).toBeNull();
    expect(v(new FormControl('ALICE'))).toBeNull();
  });

  it('UNIQUE-06: in edit mode, still flags collision against a different user', () => {
    const v = uniqueUsernameValidator(() => list, '1');
    expect(v(new FormControl('bob'))).toEqual({ unique: true });
  });
});
