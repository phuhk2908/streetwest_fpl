# Repository Guidelines

## Project Structure

StreetWest is a standalone Angular 22 storefront and admin app using PrimeNG. Storefront routes live in `src/app/pages/`, admin routes in `src/app/admin/`, and shared components and services in `src/app/components/` and `src/app/core/`. Bundled assets live in `src/assets/`.

Firebase callable functions and their tests live in `functions/`. Firestore rules, Storage rules, and Firestore indexes live at the repository root. Emulator tests are in `tests/`, and browser tests are in `tests/e2e/`.

## Build, Test, and Development

Use the Node.js version in `.nvmrc`. Install dependencies with `npm ci` and `npm ci --prefix functions`.

- `npm start` serves the app at `http://localhost:4200`.
- `npm run build` produces the Firebase Hosting build in `dist/street-west/`.
- `npm test -- --watch=false` runs Angular unit tests with Vitest.
- `npm test --prefix functions` runs Cloud Functions unit tests with Node’s test runner.
- `npm run test:firebase` runs rules, integration, and Playwright tests against the isolated `demo-streetwest` emulators. Install Java 21 and run `npx playwright install chromium` first.

## Coding Style and File Names

Follow `.editorconfig` with two-space indentation, single quotes in TypeScript, and a final newline. Use lowercase kebab-case for filenames and folders. Keep Angular type suffixes and matching basenames, such as `admin-order.component.ts`, `admin-order.component.html`, and `admin-order.component.spec.ts`. Use Prettier for targeted formatting of changed files.

## Testing Expectations

Keep Angular `*.spec.ts` files beside the code they test and use `*.test.mjs` for Node tests. Add regression tests for behavior changes, especially checkout pricing, inventory, recovery, and authorization. Use the Firebase emulators for data and rules tests.

## Commits and Pull Requests

Use short, imperative commit subjects, following examples such as `Complete Angular 22 migration and secure Firebase checkout`. In pull requests, summarize user-facing changes, link related issues when available, and list the checks you ran. Include screenshots for visible UI changes and call out Firebase rule changes, index updates, or backfills.

## Configuration

Keep license keys, local environment files, and emulator artifacts out of Git. Use the templates and staging rollout checklist in [README.md](README.md) for PrimeUI, Firebase App Check, and deployment configuration.
