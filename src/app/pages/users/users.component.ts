import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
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
import { toCsv } from '../../utils/csv.util';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [
    DatePipe,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSlideToggleModule,
    MatSortModule,
    MatTableModule,
    MatTooltipModule,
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

  readonly searchTerm = signal('');
  readonly sortState = signal<Sort>({ active: '', direction: '' });
  readonly showDisabled = signal(true);

  readonly filteredUsers = computed(() => {
    const term = this.searchTerm().trim().toLowerCase();
    const { active, direction } = this.sortState();

    let result = this.showDisabled() ? this.users() : this.users().filter((u) => !u.disabled);

    if (term) {
      result = result.filter(
        (u) => u.username.toLowerCase().includes(term) || u.role.toLowerCase().includes(term),
      );
    }

    if (!active || !direction) return result;

    return [...result].sort((a, b) => {
      let cmp = 0;
      if (active === 'username') cmp = a.username.localeCompare(b.username);
      else if (active === 'role') cmp = a.role.localeCompare(b.role);
      else if (active === 'createdAt') cmp = a.createdAt.toMillis() - b.createdAt.toMillis();
      return direction === 'asc' ? cmp : -cmp;
    });
  });

  readonly displayedColumns = ['username', 'role', 'status', 'createdAt', 'actions'];

  retryLoad(): void {
    window.location.reload();
  }

  onSearchInput(event: Event): void {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  onSortChange(sort: Sort): void {
    this.sortState.set(sort);
  }

  onToggleShowDisabled(event: MatSlideToggleChange): void {
    this.showDisabled.set(event.checked);
  }

  async onToggleDisabled(user: User, event: MatSlideToggleChange): Promise<void> {
    try {
      await this.usersService.setDisabled(user.id, !event.checked);
      this.snackBar.open(event.checked ? 'User enabled' : 'User disabled', 'Close', {
        duration: 3000,
      });
    } catch {
      this.snackBar.open('Failed to update user', 'Close', { duration: 5000 });
    }
  }

  async openEditDialog(user: User): Promise<void> {
    const ref = this.dialog.open(UserFormDialogComponent, {
      data: { user } satisfies UserFormDialogData,
    });
    const result = (await firstValueFrom(ref.afterClosed())) as UserFormDialogResult | undefined;
    if (!result) return;
    try {
      await this.usersService.updateUser(user.id, result);
      this.snackBar.open('User updated', 'Close', { duration: 3000 });
    } catch {
      this.snackBar.open('Failed to update user', 'Close', { duration: 5000 });
    }
  }

  async onDelete(user: User): Promise<void> {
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
      this.snackBar.open('User deleted', 'Close', { duration: 3000 });
    } catch {
      this.snackBar.open('Failed to delete user', 'Close', { duration: 5000 });
    }
  }

  exportCsv(): void {
    const csv = toCsv(this.filteredUsers());
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const today = new Date().toISOString().slice(0, 10);
    const link = document.createElement('a');
    link.href = url;
    link.download = `users-${today}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async openAddDialog(): Promise<void> {
    const ref = this.dialog.open(UserFormDialogComponent);
    const result = (await firstValueFrom(ref.afterClosed())) as UserFormDialogResult | undefined;
    if (!result) return;
    try {
      await this.usersService.addUser(result.username, result.role);
      this.snackBar.open('User added', 'Close', { duration: 3000 });
    } catch {
      this.snackBar.open('Failed to add user', 'Close', { duration: 5000 });
    }
  }
}
