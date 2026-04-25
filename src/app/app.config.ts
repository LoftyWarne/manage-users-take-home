import { ApplicationConfig, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { getFirestore, provideFirestore } from '@angular/fire/firestore';
import { getFunctions, provideFunctions } from '@angular/fire/functions';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes), provideFirebaseApp(() => initializeApp({ projectId: "manage-users-take-home", appId: "1:641798563102:web:539cc17e8e8a4fb79e150f", storageBucket: "manage-users-take-home.firebasestorage.app", apiKey: "AIzaSyBjgUiwrNapNNZXAB0Mpf5cdWJXdOwmoW0", authDomain: "manage-users-take-home.firebaseapp.com", messagingSenderId: "641798563102"})), provideFirestore(() => getFirestore()), provideFunctions(() => getFunctions())
  ]
};
