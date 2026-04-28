import {
  ApplicationConfig,
  inject,
  provideEnvironmentInitializer,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter, withPreloading, PreloadAllModules } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { getApp, initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { getFirestore, provideFirestore } from '@angular/fire/firestore';
import { getFunctions, provideFunctions } from '@angular/fire/functions';

import { routes } from './app.routes';
import { environment } from '../environments/environment';
import { ThemeService } from './services/theme.service';

export const appConfig: ApplicationConfig = {
  providers: [
    // Zoneless: state mutations must flow through signals/toSignal/
    // async pipe — raw Promise/setTimeout side-effects won't render.
    // See DEC-05.
    provideZonelessChangeDetection(),
    provideRouter(routes, withPreloading(PreloadAllModules)),
    provideAnimationsAsync(),
    provideFirebaseApp(() => initializeApp(environment.firebase)),
    provideFirestore(() => getFirestore(getApp(), 'manage-users-take-home')),
    provideFunctions(() => getFunctions()),
    // Eagerly instantiate ThemeService so its constructor's
    // matchMedia listener and effect() are wired up before first
    // paint. Without this, no consumer would inject the service
    // until the theme toggle component renders.
    provideEnvironmentInitializer(() => {
      inject(ThemeService);
    }),
  ],
};
