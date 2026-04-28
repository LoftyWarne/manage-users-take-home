import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideZonelessChangeDetection(), provideRouter([])],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the toolbar', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const toolbar = (fixture.nativeElement as HTMLElement).querySelector('mat-toolbar');
    expect(toolbar).toBeTruthy();
    expect(toolbar?.textContent).toContain('Manage Users');
  });

  it('RESP-04: theme toggle is present in the app toolbar', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const toggle = (fixture.nativeElement as HTMLElement).querySelector(
      'mat-toolbar app-theme-toggle',
    );
    expect(toggle).toBeTruthy();
  });
});
