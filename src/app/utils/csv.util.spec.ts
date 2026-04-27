import { Timestamp } from '@angular/fire/firestore';
import { User } from '../models/user';
import { escapeCell, toCsv } from './csv.util';

const makeUser = (overrides: Partial<User> = {}): User => ({
  id: '1',
  username: 'alice',
  role: 'viewer',
  disabled: false,
  createdAt: { toDate: () => new Date('2026-04-25T14:32:08.000Z') } as unknown as Timestamp,
  ...overrides,
});

describe('csv.util', () => {
  describe('toCsv', () => {
    it('CSV-01: empty array returns just the header row', () => {
      expect(toCsv([])).toBe('username,role,disabled,createdAt');
    });

    it('CSV-02: single user returns header plus one data row', () => {
      const result = toCsv([makeUser()]);
      const lines = result.split('\r\n');
      expect(lines.length).toBe(2);
    });

    it('CSV-03: header row matches expected columns exactly', () => {
      const header = toCsv([]).split('\r\n')[0];
      expect(header).toBe('username,role,disabled,createdAt');
    });

    it('CSV-08: disabled field is serialised as the string "true" or "false"', () => {
      const falseRow = toCsv([makeUser({ disabled: false })]).split('\r\n')[1];
      expect(falseRow).toContain('false');
      const trueRow = toCsv([makeUser({ disabled: true })]).split('\r\n')[1];
      expect(trueRow).toContain('true');
    });

    it('CSV-09: createdAt is serialised as ISO 8601', () => {
      const row = toCsv([makeUser()]).split('\r\n')[1];
      expect(row).toContain('2026-04-25T14:32:08.000Z');
    });

    it('CSV-10: rows are joined with CRLF, not LF', () => {
      const result = toCsv([makeUser(), makeUser({ id: '2', username: 'bob' })]);
      expect(result).toContain('\r\n');
      expect(result.split('\r\n').length).toBe(3);
    });
  });

  describe('escapeCell', () => {
    it('CSV-04: plain value is returned unchanged', () => {
      expect(escapeCell('plain')).toBe('plain');
    });

    it('CSV-05: value containing a comma is wrapped in quotes', () => {
      expect(escapeCell('a,b')).toBe('"a,b"');
    });

    it('CSV-06: value containing a double-quote has the quote doubled and is wrapped', () => {
      expect(escapeCell('say "hi"')).toBe('"say ""hi"""');
    });

    it('CSV-07: value containing a newline is wrapped in quotes', () => {
      expect(escapeCell('line\nbreak')).toBe('"line\nbreak"');
    });
  });
});
