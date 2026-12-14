# StreetWest

The storefront uses Angular 22, standalone components, and PrimeNG 22. Use the Node.js version in `.nvmrc` and install with `npm ci`. Cloud Functions use Node.js 22 and their own lockfile. Install them with `npm ci --prefix functions`.

## Run and test locally

- `npm start` starts the storefront at `http://localhost:4200`.
- `npm test -- --watch=false` runs the Angular tests.
- `npm test --prefix functions` runs the checkout unit tests.
- Install Java 21 and run `npx playwright install chromium`, then run `npm run test:firebase`. This starts Firebase emulators under the isolated `demo-streetwest` project, tests Security Rules and simultaneous orders, and runs the browser tests.
- To use the emulators interactively, run `npx firebase-tools@15.39.0 emulators:start --project demo-streetwest` and `FIREBASE_EMULATORS=true npm start` in separate terminals. The local demo needs fixture data to show products.

## File naming

Use lowercase kebab-case for source files, folders, and bundled assets. Keep Angular type suffixes such as `.component.ts`, `.service.ts`, `.guard.ts`, and `.pipe.ts`. Component templates, styles, and specs share the base name, for example `admin-order.component.html` and `admin-order.component.spec.ts`.

## PrimeUI license

Set `PRIMEUI_LICENSE_KEY` in the Git-ignored `.env.local` file, or set it in the environment that builds the site. Use `.env.example` to create the file if it is missing. Restart the development server or rebuild after changing the value. PrimeNG validates the key in the browser, so the production JavaScript contains it. [PrimeUI setup guide](https://blog.primeui.dev/blog/setting-up-a-primeui-license-key/)

## Firebase rollout

1. In a staging Firebase project, enable Email/Password and Google Auth and configure the authorized hosting domain. Compare the project's deployed Firestore and Storage rules and indexes with the repository before replacing them. Cloud Storage Rules use Firestore to check admin roles, so enable the requested cross-service IAM permission when applying those rules. Provision admin access through the Firebase Admin SDK or console by assigning numeric `role: 1` on the canonical `users/{uid}` document.
2. Run `node functions/scripts/normalize-product-prices.mjs --project PROJECT_ID` with Application Default Credentials to report older string prices. Add `--apply` to convert valid integer VND prices. Review older blog records with no explicit `block` value before publishing them. Public readers only see records where `block` is `true`.
3. Deploy indexes and the functions to staging and wait for the indexes to finish building. Verify Auth, checkout, admin image upload, and legacy order-detail reads there. Deploy Hosting and the new rules in the same release window, since the old client writes order and inventory documents directly. The new client uses the callable checkout function and direct order creation is denied by the new rules. Keep the previous Hosting release, rules, and indexes available for rollback.
4. Use `npm run build` with the production PrimeUI key and emulator mode off. Firebase Hosting serves `dist/street-west/`. Verify Google sign-in, one test order, the resulting stock count, and admin upload against the target environment before releasing.

## Checkout and search release notes

- Deploy the checkout functions before switching Hosting to this client. The new checkout requires the displayed total and unit prices for new orders, so customers with an older storefront tab must reload before placing an order. The transaction returns updated prices for confirmation before changing stock. After an interrupted request, checkout recovers the saved receipt or closes the unfinished attempt before allowing a new one.
- Checkout and recovery each allow 12 new requests per minute per signed-in account. Reading an already completed or closed attempt remains available after the limit. To add App Check, register the web app with the Firebase reCAPTCHA Enterprise provider, set `FIREBASE_APP_CHECK_SITE_KEY` in the storefront build environment, and verify the client in staging. Then set `CHECKOUT_ENFORCE_APP_CHECK=true` in the Functions environment and redeploy the callable functions. [Firebase App Check setup](https://firebase.google.com/docs/app-check/web/recaptcha-enterprise-provider)
- Before releasing the indexed keyword search, deploy the new Firestore indexes and wait until they are ready. Run `node functions/scripts/backfill-product-search.mjs --project PROJECT_ID` to preview legacy products that need search data. Rerun with `--apply` to populate their search fragments. The admin saves the fragments on new and edited products. Verify the backfill is complete before switching Hosting.

Removing an order from admin does not restore inventory automatically. The contact page links to the existing store email and phone.
