import { Component, OnInit, effect, inject } from '@angular/core';
import { TitleCasePipe } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { ROLES, Role, User } from '../../models/user';
import { UsersService } from '../../services/users.service';
import { uniqueUsernameValidator } from '../../validators/unique-username.validator';

// Material's default ErrorStateMatcher only surfaces errors after the
// form is submitted. We want errors as soon as the user has interacted
// with the field (dirty || touched) so the validator feedback is live.
class ImmediateErrorStateMatcher implements ErrorStateMatcher {
  isErrorState(control: AbstractControl | null): boolean {
    return !!control && control.invalid && (control.dirty || control.touched);
  }
}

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
  providers: [{ provide: ErrorStateMatcher, useClass: ImmediateErrorStateMatcher }],
})
export class UserFormDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly dialogRef = inject(MatDialogRef<UserFormDialogComponent>);
  private readonly data = inject<UserFormDialogData>(MAT_DIALOG_DATA, { optional: true });
  private readonly usersService = inject(UsersService);

  readonly roles = ROLES;
  // One dialog, two modes: presence of `data.user` toggles edit. See DEC-23.
  readonly isEditMode = !!this.data?.user;

  readonly form = this.fb.group({
    username: [
      '',
      [
        Validators.required,
        Validators.minLength(2),
        Validators.maxLength(50),
        Validators.pattern(/^[a-zA-Z0-9_.-]+$/),
        uniqueUsernameValidator(() => this.usersService.users(), this.data?.user?.id),
      ],
    ],
    role: ['viewer' as Role, Validators.required],
  });

  constructor() {
    // Re-run the unique-username validator whenever the live users list
    // changes, so a concurrent add/edit elsewhere updates the open
    // dialog's error state. See DEC-35.
    effect(() => {
      this.usersService.users();
      this.form.controls.username.updateValueAndValidity({ emitEvent: false });
    });
  }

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
