import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule, MatSlideToggleChange } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { User } from '../../models/user';

@Component({
  selector: 'app-user-card',
  standalone: true,
  imports: [
    DatePipe,
    MatButtonModule,
    MatCardModule,
    MatIconModule,
    MatSlideToggleModule,
    MatTooltipModule,
  ],
  templateUrl: './user-card.component.html',
  styleUrl: './user-card.component.scss',
  host: {
    '[class.user-card--disabled]': 'user().disabled',
  },
})
export class UserCardComponent {
  readonly user = input.required<User>();
  readonly edit = output<User>();
  readonly remove = output<User>();
  readonly toggleDisabled = output<{ user: User; event: MatSlideToggleChange }>();

  onEdit(): void {
    this.edit.emit(this.user());
  }

  onDelete(): void {
    this.remove.emit(this.user());
  }

  onToggle(event: MatSlideToggleChange): void {
    this.toggleDisabled.emit({ user: this.user(), event });
  }
}
