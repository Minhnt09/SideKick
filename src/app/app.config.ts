import { provideServiceWorker } from '@angular/service-worker';
import { ApplicationConfig, provideBrowserGlobalErrorListeners, isDevMode } from '@angular/core';

import { provideRouter } from '@angular/router';
import { routes } from './app.routes';
export const appConfig: ApplicationConfig = {
  providers: [
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerImmediately',
    }),
    provideRouter(routes),
    provideBrowserGlobalErrorListeners(),
  ],
};
