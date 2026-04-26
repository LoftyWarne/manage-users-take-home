import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Timestamp } from '@angular/fire/firestore';
import { UserFormDialogComponent } from './user-form-dialog.component';
import { User } from '../../models/user';

const makeUser = (id: string, username: string): User => ({
  id,
  username,
  role: 'admin',
  disabled: false,
  createdAt: {} as Timestamp,
});

describe('UserFormDialogComponent', () => {
  let fixture: ComponentFixture<UserFormDialogComponent>;
  let component: UserFormDialogComponent;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<UserFormDialogComponent>>;

  function setup(dialogData: { user?: User } | null = null): void {
    dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['close']);

    TestBed.configureTestingModule({
      imports: [UserFormDialogComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideNoopAnimations(),
        { provide: MatDialogRef, useValue: dialogRefSpy },
        { provide: MAT_DIALOG_DATA, useValue: dialogData },
      ],
    });

    fixture = TestBed.createComponent(UserFormDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  it('FORM-01: form starts invalid when empty', () => {
    setup();
    expect(component.form.invalid).toBeTrue();
  });

  it('FORM-02: username with 1 char produces minlength error', () => {
    setup();
    component.form.controls.username.setValue('a');
    expect(component.form.controls.username.hasError('minlength')).toBeTrue();
  });

  it('FORM-03: username with 51 chars produces maxlength error', () => {
    setup();
    component.form.controls.username.setValue('a'.repeat(51));
    expect(component.form.controls.username.hasError('maxlength')).toBeTrue();
  });

  it('FORM-04: username with special chars produces pattern error', () => {
    setup();
    component.form.controls.username.setValue('alice<script>');
    expect(component.form.controls.username.hasError('pattern')).toBeTrue();
  });

  it('FORM-05: valid username passes validation', () => {
    setup();
    component.form.controls.username.setValue('alice_123');
    expect(component.form.valid).toBeTrue();
  });

  it('FORM-06: role defaults to viewer', () => {
    setup();
    expect(component.form.controls.role.value).toBe('viewer');
  });

  it('FORM-07: submit button is disabled when form invalid', () => {
    setup();
    fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll(
      'button',
    ) as NodeListOf<HTMLButtonElement>;
    const submitBtn = buttons[buttons.length - 1];
    expect(submitBtn.disabled).toBeTrue();
  });

  it('FORM-08: submit button is enabled when form valid', () => {
    setup();
    component.form.controls.username.setValue('alice');
    fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll(
      'button',
    ) as NodeListOf<HTMLButtonElement>;
    const submitBtn = buttons[buttons.length - 1];
    expect(submitBtn.disabled).toBeFalse();
  });

  it('FORM-09: in edit mode, form is pre-populated with user data', () => {
    const user = makeUser('1', 'alice');
    setup({ user });
    expect(component.form.controls.username.value).toBe('alice');
    expect(component.form.controls.role.value).toBe('admin');
  });

  it('FORM-10: dialog title reads "Edit User" in edit mode and "Add User" in add mode', () => {
    setup();
    expect(fixture.nativeElement.textContent).toContain('Add User');
  });

  it('FORM-10b: dialog title reads "Edit User" in edit mode', () => {
    setup({ user: makeUser('1', 'alice') });
    expect(fixture.nativeElement.textContent).toContain('Edit User');
  });

  it('FORM-11: cancel closes dialog with no result', () => {
    setup();
    component.cancel();
    expect(dialogRefSpy.close).toHaveBeenCalledWith();
  });

  it('FORM-12: submit closes dialog with form values', () => {
    setup();
    component.form.controls.username.setValue('alice');
    component.form.controls.role.setValue('admin');
    component.submit();
    expect(dialogRefSpy.close).toHaveBeenCalledWith({ username: 'alice', role: 'admin' });
  });
});
