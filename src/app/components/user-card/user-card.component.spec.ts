import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { Timestamp } from '@angular/fire/firestore';
import { MatSlideToggleChange } from '@angular/material/slide-toggle';
import { User } from '../../models/user';
import { UserCardComponent } from './user-card.component';

const mockUser: User = {
  id: 'u1',
  username: 'alice',
  role: 'viewer',
  disabled: false,
  createdAt: { toDate: () => new Date('2026-04-25T14:32:08.000Z') } as unknown as Timestamp,
};

describe('UserCardComponent', () => {
  let fixture: ComponentFixture<UserCardComponent>;
  let component: UserCardComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [UserCardComponent],
      providers: [provideZonelessChangeDetection(), provideNoopAnimations()],
    });

    fixture = TestBed.createComponent(UserCardComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('user', mockUser);
    fixture.detectChanges();
  });

  it('CARD-01: onEdit emits the current user', () => {
    let emitted: User | undefined;
    component.edit.subscribe((u) => (emitted = u));
    component.onEdit();
    expect(emitted).toBe(mockUser);
  });

  it('CARD-02: onDelete emits the current user', () => {
    let emitted: User | undefined;
    component.remove.subscribe((u) => (emitted = u));
    component.onDelete();
    expect(emitted).toBe(mockUser);
  });

  it('CARD-03: onToggle emits the user with the slide toggle event', () => {
    let emitted: { user: User; event: MatSlideToggleChange } | undefined;
    component.toggleDisabled.subscribe((e) => (emitted = e));
    const event = { checked: false } as MatSlideToggleChange;
    component.onToggle(event);
    expect(emitted).toEqual({ user: mockUser, event });
  });
});
