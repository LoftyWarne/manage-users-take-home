import { User } from '../models/user';

const HEADER = ['username', 'role', 'disabled', 'createdAt'] as const;

/** Serialises users to RFC 4180 CSV (CRLF line endings, quoted cells). */
export function toCsv(users: readonly User[]): string {
  const rows = users.map((u) => [
    u.username,
    u.role,
    String(u.disabled),
    u.createdAt.toDate().toISOString(),
  ]);
  return [HEADER, ...rows].map((row) => row.map(escapeCell).join(',')).join('\r\n');
}

export function escapeCell(value: string): string {
  // Quote any cell containing a double quote, comma, CR or LF, and
  // double up embedded quotes. Per RFC 4180.
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}
