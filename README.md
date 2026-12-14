# StreetWest

StreetWest uses Angular 22. Check the Node.js version range in `package.json`, then install the locked dependencies with `npm ci`.

## Development server

Run `npm start` and open `http://localhost:4200/`. The dev server reloads when source files change.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|guard|interface|enum|module`.

## Build

Run `npm run build` for a production build. Firebase Hosting serves the output from `dist/street-west/`.

## PrimeUI license

Set `PRIMEUI_LICENSE_KEY` in `.env.local` to the key from your PrimeUI account. If the file is missing, copy `.env.example` to create it. Restart `npm start` or rerun `npm run build` after changing the value. For CI builds, set the same variable in the build environment.

Keep `.env.local` out of Git. PrimeNG validates this key in the browser, so the built JavaScript contains it. For details on key coverage, see the [PrimeUI license setup guide](https://blog.primeui.dev/blog/setting-up-a-primeui-license-key/).

## Running unit tests

Run `npm test -- --watch=false` to execute the unit tests once with Vitest.

## Running end-to-end tests

Run `ng e2e` to execute the end-to-end tests via a platform of your choice. To use this command, you need to first add a package that implements end-to-end testing capabilities.

## Further help

To get more help on the Angular CLI use `ng help` or go check out the [Angular CLI Overview and Command Reference](https://angular.io/cli) page.
