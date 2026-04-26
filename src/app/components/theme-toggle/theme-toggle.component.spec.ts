import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ThemeToggleComponent } from './theme-toggle.component';
import { ThemePreference, ThemeService } from '../../services/theme.service';

describe('ThemeToggleComponent', () => {
  let fixture: ComponentFixture<ThemeToggleComponent>;
  let preferenceSignal: ReturnType<typeof signal<ThemePreference>>;

  function setup(initial: ThemePreference = 'system'): void {
    preferenceSignal = signal(initial);

    TestBed.configureTestingModule({
      imports: [ThemeToggleComponent],
      providers: [
        provideZonelessChangeDetection(),
        provideNoopAnimations(),
        {
          provide: ThemeService,
          useValue: {
            preference: preferenceSignal,
            set: (p: ThemePreference) => preferenceSignal.set(p),
          },
        },
      ],
    });

    fixture = TestBed.createComponent(ThemeToggleComponent);
    fixture.detectChanges();
  }

  afterEach(() => TestBed.resetTestingModule());

  it('TGL-01: renders a button with aria-label="Theme"', () => {
    setup();
    const btn = fixture.nativeElement.querySelector('[aria-label="Theme"]');
    expect(btn).toBeTruthy();
  });

  it('TGL-02: renders three menu options', () => {
    setup();
    const component = fixture.componentInstance as unknown as {
      options: { value: ThemePreference }[];
    };
    expect(component.options.length).toBe(3);
    expect(component.options.map((o) => o.value)).toEqual(['light', 'dark', 'system']);
  });

  it('TGL-03: currentIcon reflects the active preference', () => {
    setup('dark');
    const component = fixture.componentInstance as unknown as { currentIcon: string };
    expect(component.currentIcon).toBe('dark_mode');

    preferenceSignal.set('light');
    expect(component.currentIcon).toBe('wb_sunny');

    preferenceSignal.set('system');
    expect(component.currentIcon).toBe('monitor');
  });
});
