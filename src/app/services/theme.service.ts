import { Injectable, computed, effect, signal } from '@angular/core';

export type ThemePreference = 'light' | 'dark' | 'system';

// `data-theme` on <html> is also read by the inline boot script in
// index.html before Angular bootstraps — must stay in sync to avoid
// a flash-of-wrong-theme on reload. See DEC-31.
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly STORAGE_KEY = 'theme-preference';
  protected readonly mq: MediaQueryList;

  readonly preference = signal<ThemePreference>(this.load());
  protected readonly systemDark;

  readonly resolvedTheme = computed<'light' | 'dark'>(() => {
    const p = this.preference();
    if (p !== 'system') return p;
    return this.systemDark() ? 'dark' : 'light';
  });

  constructor() {
    this.mq = this.getMediaQuery();
    this.systemDark = signal(this.mq.matches);

    effect(() => {
      const p = this.preference();
      this.applyToDocument(p);
      this.saveToStorage(p);
    });
    this.mq.addEventListener('change', (e) =>
      this.systemDark.set((e as MediaQueryListEvent).matches),
    );
  }

  /** Updates the user's theme preference; persisted via the effect above. */
  set(preference: ThemePreference): void {
    this.preference.set(preference);
  }

  protected load(): ThemePreference {
    const v = localStorage.getItem(this.STORAGE_KEY);
    return v === 'light' || v === 'dark' || v === 'system' ? v : 'system';
  }

  protected saveToStorage(p: ThemePreference): void {
    localStorage.setItem(this.STORAGE_KEY, p);
  }

  protected applyToDocument(p: ThemePreference): void {
    const html = document.documentElement;
    // 'system' clears the attribute so the `color-scheme: light dark`
    // declaration in styles.scss falls back to OS preference via
    // light-dark(). Setting data-theme="system" would just be a dead
    // selector.
    if (p === 'system') {
      html.removeAttribute('data-theme');
    } else {
      html.setAttribute('data-theme', p);
    }
  }

  protected getMediaQuery(): MediaQueryList {
    return matchMedia('(prefers-color-scheme: dark)');
  }
}
