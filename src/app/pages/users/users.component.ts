import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatSlideToggleModule, MatSlideToggleChange } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  ConfirmDialogComponent,
  ConfirmDialogData,
} from '../../components/confirm-dialog/confirm-dialog.component';
import {
  UserFormDialogComponent,
  UserFormDialogData,
  UserFormDialogResult,
} from '../../components/user-form-dialog/user-form-dialog.component';
import { UsersService } from '../../services/users.service';
import { User } from '../../models/user';
import { UserCardComponent } from '../../components/user-card/user-card.component';
import { toCsv } from '../../utils/csv.util';
import { downloadBlob } from '../../utils/download.util';

const SNACK_SUCCESS_MS = 3000;
const SNACK_ERROR_MS = 5000;

const DISPLAYED_COLUMNS = ['username', 'role', 'status', 'createdAt', 'actions'] as const;
// Sentinel id for the add dialog's pending lock — real user ids are
// Firestore-generated, so this can never collide.
const ADD_DIALOG_KEY = '__add__';

function applySearch(users: readonly User[], term: string): readonly User[] {
  const needle = term.trim().toLowerCase();
  if (!needle) return users;
  return users.filter(
    (u) => u.username.toLowerCase().includes(needle) || u.role.toLowerCase().includes(needle),
  );
}

function applySort(users: readonly User[], sort: Sort): readonly User[] {
  const { active, direction } = sort;
  if (!active || !direction) return users;
  const dir = direction === 'asc' ? 1 : -1;
  return [...users].sort((a, b) => {
    let cmp = 0;
    if (active === 'username') cmp = a.username.localeCompare(b.username);
    else if (active === 'role') cmp = a.role.localeCompare(b.role);
    else if (active === 'createdAt') cmp = a.createdAt.toMillis() - b.createdAt.toMillis();
    return cmp * dir;
  });
}

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [
    DatePipe,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSlideToggleModule,
    MatPaginatorModule,
    MatSortModule,
    MatTableModule,
    MatTooltipModule,
    UserCardComponent,
  ],
  templateUrl: './users.component.html',
  styleUrl: './users.component.scss',
})
export class UsersComponent {
  private readonly usersService = inject(UsersService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly users = this.usersService.users;
  readonly loading = this.usersService.loading;
  readonly error = this.usersService.error;

  private readonly pendingIds = signal<ReadonlySet<string>>(new Set());

  readonly searchTerm = signal('');
  readonly sortState = signal<Sort>({ active: '', direction: '' });
  readonly showDisabled = signal(true);
  readonly pageIndex = signal(0);
  readonly pageSize = signal(10);

  // Filter chain: showDisabled → search → sort. All three derivations
  // run client-side over the in-memory list; see DEC-24 (search) and
  // DEC-33 (signal-bound sort, no @ViewChild).
  readonly filteredUsers = computed(() => {
    const visible = this.showDisabled() ? this.users() : this.users().filter((u) => !u.disabled);
    const searched = applySearch(visible, this.searchTerm());
    return applySort(searched, this.sortState());
  });

  readonly paginatedUsers = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.filteredUsers().slice(start, start + this.pageSize());
  });

  readonly displayedColumns = DISPLAYED_COLUMNS;

  readonly emptyMessage = computed(() => {
    if (this.users().length === 0) return "No users yet. Click 'Add User' to get started.";
    const term = this.searchTerm();
    if (term) return `No users match '${term}'`;
    return 'No enabled users.';
  });

  constructor() {
    // Clamp pageIndex when the filtered list shrinks (search, toggle,
    // delete). pageIndex is read via untracked() so this effect won't
    // re-fire from its own write.
    effect(() => {
      const maxPage = Math.max(0, Math.ceil(this.filteredUsers().length / this.pageSize()) - 1);
      if (untracked(this.pageIndex) > maxPage) {
        this.pageIndex.set(maxPage);
      }
    });
  }

  isPending(id: string): boolean {
    return this.pendingIds().has(id);
  }

  // Per-id mutex: drops re-entrant calls (double-click, repeated
  // toggle) and feeds isPending() so per-row buttons can disable
  // themselves while a mutation is in flight.
  private async withPending(id: string, fn: () => Promise<void>): Promise<void> {
    if (this.pendingIds().has(id)) return;
    this.pendingIds.update((s) => new Set(s).add(id));
    try {
      await fn();
    } finally {
      this.pendingIds.update((s) => {
        const next = new Set(s);
        next.delete(id);
        return next;
      });
    }
  }

  retryLoad(): void {
    this.usersService.refresh();
  }

  onSearchInput(event: Event): void {
    this.pageIndex.set(0);
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  onSortChange(sort: Sort): void {
    this.pageIndex.set(0);
    this.sortState.set(sort);
  }

  onToggleShowDisabled(event: MatSlideToggleChange): void {
    this.pageIndex.set(0);
    this.showDisabled.set(event.checked);
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  onToggleDisabled(user: User, event: MatSlideToggleChange): Promise<void> {
    return this.withPending(user.id, async () => {
      try {
        await this.usersService.setDisabled(user.id, !event.checked);
        this.snackBar.open(event.checked ? 'User enabled' : 'User disabled', 'Close', {
          duration: SNACK_SUCCESS_MS,
        });
      } catch {
        this.snackBar.open('Failed to update user', 'Close', { duration: SNACK_ERROR_MS });
      }
    });
  }

  openEditDialog(user: User): Promise<void> {
    return this.withPending(user.id, async () => {
      const ref = this.dialog.open(UserFormDialogComponent, {
        data: { user } satisfies UserFormDialogData,
      });
      const result = (await firstValueFrom(ref.afterClosed())) as UserFormDialogResult | undefined;
      if (!result) return;
      try {
        await this.usersService.updateUser(user.id, result);
        this.snackBar.open('User updated', 'Close', { duration: SNACK_SUCCESS_MS });
      } catch {
        this.snackBar.open('Failed to update user', 'Close', { duration: SNACK_ERROR_MS });
      }
    });
  }

  onDelete(user: User): Promise<void> {
    return this.withPending(user.id, async () => {
      const ref = this.dialog.open(ConfirmDialogComponent, {
        data: {
          title: 'Delete user?',
          message: `This will permanently delete ${user.username}. This cannot be undone.`,
          confirmText: 'Delete',
          confirmColor: 'warn',
        } satisfies ConfirmDialogData,
      });
      const confirmed = await firstValueFrom(ref.afterClosed());
      if (!confirmed) return;
      try {
        await this.usersService.deleteUser(user.id);
        this.snackBar.open('User deleted', 'Close', { duration: SNACK_SUCCESS_MS });
      } catch {
        this.snackBar.open('Failed to delete user', 'Close', { duration: SNACK_ERROR_MS });
      }
    });
  }

  exportCsv(): void {
    const csv = toCsv(this.filteredUsers());
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const today = new Date().toISOString().slice(0, 10);
    downloadBlob(`users-${today}.csv`, blob);
  }

  openAddDialog(): Promise<void> {
    return this.withPending(ADD_DIALOG_KEY, async () => {
      const ref = this.dialog.open(UserFormDialogComponent);
      const result = (await firstValueFrom(ref.afterClosed())) as UserFormDialogResult | undefined;
      if (!result) return;
      try {
        await this.usersService.addUser(result.username, result.role);
        this.snackBar.open('User added', 'Close', { duration: SNACK_SUCCESS_MS });
      } catch {
        this.snackBar.open('Failed to add user', 'Close', { duration: SNACK_ERROR_MS });
      }
    });
  }
}
