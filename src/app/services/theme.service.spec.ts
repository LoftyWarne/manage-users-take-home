import { Injectable, provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ThemePreference, ThemeService } from './theme.service';

describe('ThemeService', () => {
  let service: ThemeService;
  let storedValue: string | null;
  let writtenValue: ThemePreference | null;
  let fakeHtml: HTMLElement;
  let changeListener: ((e: Partial<MediaQueryListEvent>) => void) | null;

  @Injectable()
  class TestableThemeService extends ThemeService {
    protected override load(): ThemePreference {
      const v = storedValue;
      return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
    }

    protected override saveToStorage(p: ThemePreference): void {
      writtenValue = p;
    }

    protected override applyToDocument(p: ThemePreference): void {
      if (p === 'system') {
        fakeHtml.removeAttribute('data-theme');
      } else {
        fakeHtml.setAttribute('data-theme', p);
      }
    }

    protected override getMediaQuery(): MediaQueryList {
      // eslint-disable-next-line @typescript-eslint/no-empty-function
      const noop = (): void => {};
      return {
        matches: false,
        addEventListener: (_: string, cb: EventListenerOrEventListenerObject) => {
          changeListener = cb as (e: Partial<MediaQueryListEvent>) => void;
        },
        removeEventListener: noop,
      } as unknown as MediaQueryList;
    }
  }

  function setup(initial: string | null = null): void {
    storedValue = initial;
    writtenValue = null;
    fakeHtml = document.createElement('html');
    changeListener = null;

    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        { provide: ThemeService, useClass: TestableThemeService },
      ],
    });
    service = TestBed.inject(ThemeService);
    TestBed.flushEffects();
  }

  afterEach(() => {
    document.documentElement.removeAttribute('data-theme');
    TestBed.resetTestingModule();
  });

  it('THEME-01: preference() defaults to "system" when localStorage is empty', () => {
    setup(null);
    expect(service.preference()).toBe('system');
  });

  it('THEME-02: preference() returns stored value if localStorage has "dark"', () => {
    setup('dark');
    expect(service.preference()).toBe('dark');
  });

  it('THEME-03: set("light") updates preference() and saves to storage', () => {
    setup(null);
    service.set('light');
    TestBed.flushEffects();
    expect(service.preference()).toBe('light');
    expect(writtenValue).toBe('light');
  });

  it('THEME-04: resolvedTheme() returns "dark" when preference is "system" and OS prefers dark', () => {
    setup(null);
    expect(service.preference()).toBe('system');
    changeListener!({ matches: true } as Partial<MediaQueryListEvent>);
    expect(service.resolvedTheme()).toBe('dark');
  });

  it('THEME-05: resolvedTheme() returns "light" when preference is "light" regardless of OS', () => {
    setup(null);
    // Simulate OS dark mode
    changeListener!({ matches: true } as Partial<MediaQueryListEvent>);
    service.set('light');
    expect(service.resolvedTheme()).toBe('light');
  });

  it('THEME-06: setting "dark" adds data-theme; setting "system" removes it', () => {
    setup(null);
    service.set('dark');
    TestBed.flushEffects();
    expect(fakeHtml.getAttribute('data-theme')).toBe('dark');

    service.set('system');
    TestBed.flushEffects();
    expect(fakeHtml.hasAttribute('data-theme')).toBeFalse();

    service.set('light');
    TestBed.flushEffects();
    expect(fakeHtml.getAttribute('data-theme')).toBe('light');
  });
});
