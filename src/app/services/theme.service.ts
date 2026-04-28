import { Injectable, computed, effect, signal } from '@angular/core';

export type ThemePreference = 'light' | 'dark' | 'system';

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
