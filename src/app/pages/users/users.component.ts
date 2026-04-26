import { Component, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import {
  UserFormDialogComponent,
  UserFormDialogResult,
} from '../../components/user-form-dialog/user-form-dialog.component';
import { UsersService } from '../../services/users.service';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [DatePipe, MatButtonModule, MatCardModule, MatProgressSpinnerModule, MatTableModule],
  templateUrl: './users.component.html',
  styleUrl: './users.component.scss',
})
export class UsersComponent {
  private readonly usersService = inject(UsersService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  readonly users = this.usersService.users;
  readonly loading = this.usersService.loading;

  readonly displayedColumns = ['username', 'role', 'status', 'createdAt'];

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
