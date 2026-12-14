import { ApplicationConfig, LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeVi from '@angular/common/locales/vi';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { ReCaptchaEnterpriseProvider, initializeAppCheck } from 'firebase/app-check';
import { connectAuthEmulator, getAuth, provideAuth } from '@angular/fire/auth';
import { connectFirestoreEmulator, getFirestore, provideFirestore } from '@angular/fire/firestore';
import { connectFunctionsEmulator, getFunctions, provideFunctions } from '@angular/fire/functions';
import { connectStorageEmulator, getStorage, provideStorage } from '@angular/fire/storage';
import { getAnalytics, provideAnalytics } from '@angular/fire/analytics';
import { MessageService, ConfirmationService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { definePreset } from '@primeuix/themes';
import Lara from '@primeuix/themes/lara';
import { environment } from '../environments/environment';
import { routes } from './app.routes';

declare const PRIMEUI_LICENSE_KEY: string | undefined;
declare const FIREBASE_EMULATORS: boolean;
declare const FIREBASE_APP_CHECK_SITE_KEY: string | undefined;

registerLocaleData(localeVi);
const theme = definePreset(Lara, {
  semantic: {
    primary: {
      50: '{blue.50}', 100: '{blue.100}', 200: '{blue.200}', 300: '{blue.300}',
      400: '{blue.400}', 500: '{blue.500}', 600: '{blue.600}', 700: '{blue.700}',
      800: '{blue.800}', 900: '{blue.900}', 950: '{blue.950}',
    },
  },
});
const primeNg = providePrimeNG({
  theme: { preset: theme, options: { darkModeSelector: false } },
  license: PRIMEUI_LICENSE_KEY,
});

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: LOCALE_ID, useValue: 'vi' },
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'enabled' })),
    provideFirebaseApp(() => {
      const app = initializeApp(FIREBASE_EMULATORS ? {
        projectId: 'demo-streetwest', apiKey: 'demo-api-key',
        authDomain: 'demo-streetwest.firebaseapp.com', storageBucket: 'demo-streetwest.appspot.com',
      } : environment.firebase);
      if (!FIREBASE_EMULATORS && FIREBASE_APP_CHECK_SITE_KEY) {
        initializeAppCheck(app, {
          provider: new ReCaptchaEnterpriseProvider(FIREBASE_APP_CHECK_SITE_KEY),
          isTokenAutoRefreshEnabled: true,
        });
      }
      return app;
    }),
    provideAuth(() => {
      const auth = getAuth();
      if (FIREBASE_EMULATORS) connectAuthEmulator(auth, 'http://127.0.0.1:9099');
      return auth;
    }),
    provideFirestore(() => {
      const firestore = getFirestore();
      if (FIREBASE_EMULATORS) connectFirestoreEmulator(firestore, '127.0.0.1', 8080);
      return firestore;
    }),
    provideFunctions(() => {
      const functions = getFunctions();
      if (FIREBASE_EMULATORS) connectFunctionsEmulator(functions, '127.0.0.1', 5001);
      return functions;
    }),
    provideStorage(() => {
      const storage = getStorage();
      if (FIREBASE_EMULATORS) connectStorageEmulator(storage, '127.0.0.1', 9199);
      return storage;
    }),
    ...(FIREBASE_EMULATORS ? [] : [provideAnalytics(() => getAnalytics())]),
    primeNg,
    MessageService,
    ConfirmationService,
  ],
};
