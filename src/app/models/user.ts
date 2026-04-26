import { FieldValue, Timestamp } from '@angular/fire/firestore';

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
