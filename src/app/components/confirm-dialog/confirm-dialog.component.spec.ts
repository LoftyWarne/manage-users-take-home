import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ConfirmDialogComponent, ConfirmDialogData } from './confirm-dialog.component';

const TEST_DATA: ConfirmDialogData = {
  title: 'Delete user?',
  message: 'This will permanently delete alice. This cannot be undone.',
  confirmText: 'Delete',
  confirmColor: 'warn',
};

describe('ConfirmDialogComponent', () => {
  let fixture: ComponentFixture<ConfirmDialogComponent>;
  let dialogRefSpy: jasmine.SpyObj<MatDialogRef<ConfirmDialogComponent>>;

  beforeEach(() => {
    dialogRefSpy = jasmine.createSpyObj('MatDialogRef', ['close']);

    TestBed.configureTestingModule({
      imports: [ConfirmDialogComponent],
      providers: [
        provideZonelessChangeDetection(),
        { provide: MAT_DIALOG_DATA, useValue: TEST_DATA },
        { provide: MatDialogRef, useValue: dialogRefSpy },
      ],
    });

    fixture = TestBed.createComponent(ConfirmDialogComponent);
    fixture.detectChanges();
  });

  it('CONF-01: renders title and message from MAT_DIALOG_DATA', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain(TEST_DATA.title);
    expect(text).toContain(TEST_DATA.message);
  });

  it('CONF-02: confirm button shows confirmText and confirmColor from data', () => {
    const confirmBtn: HTMLButtonElement = fixture.nativeElement.querySelector(
      'button[color="warn"], button.mat-warn',
    );
    expect(confirmBtn).toBeTruthy();
    expect(confirmBtn.textContent?.trim()).toBe(TEST_DATA.confirmText);
  });

  it('CONF-03: clicking confirm closes with true', () => {
    fixture.componentInstance.confirm();
    expect(dialogRefSpy.close).toHaveBeenCalledWith(true);
  });

  it('CONF-04: clicking cancel closes with false', () => {
    fixture.componentInstance.cancel();
    expect(dialogRefSpy.close).toHaveBeenCalledWith(false);
  });
});
