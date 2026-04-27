import { Component, OnInit, inject } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ROLES, Role, User } from '../../models/user';

export interface UserFormDialogData {
  user?: User;
}

export interface UserFormDialogResult {
  username: string;
  role: Role;
}

@Component({
  selector: 'app-user-form-dialog',
  standalone: true,
  imports: [
    TitleCasePipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
  ],
  templateUrl: './user-form-dialog.component.html',
  styleUrl: './user-form-dialog.component.scss',
})
export class UserFormDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<UserFormDialogComponent>);
  private readonly data = inject<UserFormDialogData>(MAT_DIALOG_DATA, { optional: true });

  readonly roles = ROLES;
  readonly isEditMode = !!this.data?.user;

  readonly form = this.fb.group({
    username: [
      '',
      [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(50),
        Validators.pattern(/^[a-zA-Z0-9_.-]+$/),
      ],
    ],
    role: ['viewer' as Role, Validators.required],
  });

  ngOnInit(): void {
    if (this.data?.user) {
      this.form.patchValue({
        username: this.data.user.username,
        role: this.data.user.role,
      });
    }
  }

  submit(): void {
    if (this.form.invalid) return;
    const { username, role } = this.form.getRawValue();
    this.dialogRef.close({ username, role } as UserFormDialogResult);
  }

  cancel(): void {
    this.dialogRef.close();
  }
}
