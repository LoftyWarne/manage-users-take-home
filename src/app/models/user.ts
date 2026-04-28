import { FieldValue, Timestamp } from '@angular/fire/firestore';

// Read/write split: serverTimestamp() returns FieldValue at write time
// but Firestore reads back a Timestamp. Keeping a single interface
// would force a union onto every reader. See DEC-08.

export interface User {
  id: string;
  username: string;
  role: Role;
  disabled: boolean;
  createdAt: Timestamp;
}

export interface UserWrite {
  username: string;
  role: Role;
  disabled: boolean;
  createdAt: FieldValue;
}

export const ROLES = ['admin', 'editor', 'viewer'] as const;
export type Role = (typeof ROLES)[number];
