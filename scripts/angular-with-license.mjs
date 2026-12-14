import runAngular from '@angular/cli';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

if (existsSync('.env.local')) {
  loadEnvFile('.env.local');
}

const cliArgs = process.argv.slice(2);
const license = process.env.PRIMEUI_LICENSE_KEY?.trim();

if (license) {
  cliArgs.push('--define', `PRIMEUI_LICENSE_KEY=${JSON.stringify(license)}`);
}

if (process.env.FIREBASE_EMULATORS === 'true') {
  cliArgs.push('--define', 'FIREBASE_EMULATORS=true');
}

process.exitCode = await runAngular({ cliArgs });
