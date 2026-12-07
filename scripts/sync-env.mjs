// Houni na9raw configuration locale w nwajdou fichier elli Angular yesta3mlou.
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = resolve(projectRoot, '.env');
const examplePath = resolve(projectRoot, '.env.example');
const outputPath = resolve(projectRoot, 'src', 'environments', 'app-config.generated.ts');
const legacyOutputPath = resolve(projectRoot, 'src', 'environments', 'tmdb-config.generated.ts');

// Houni na9raw les variables men fichier env bla ma n'affichiw valeurs.
function readEnvFile(path) {
  const values = {};

  if (!existsSync(path)) {
    return values;
  }

  for (const [index, line] of readFileSync(path, 'utf8').split(/\r?\n/).entries()) {
    const trimmedLine = line.trim();

    if (!trimmedLine || trimmedLine.startsWith('#')) {
      continue;
    }

    const match = trimmedLine.match(/^(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)$/);

    if (!match) {
      throw new Error(`Invalid environment entry on line ${index + 1}.`);
    }

    const [, name, rawValue] = match;
    const value = rawValue.trim().replace(/^(['"])(.*)\1$/, '$2');
    values[name] = value;
  }

  return values;
}

const exampleValues = readEnvFile(examplePath);
const localValues = readEnvFile(envPath);
const fileValues = { ...exampleValues, ...localValues };

// Houni nwajdou configuration elli Angular bech yesta3melha mel env.
const firebaseConfig = {
  apiKey: process.env.FIREBASE_API_KEY || localValues.FIREBASE_API_KEY,
  authDomain: process.env.FIREBASE_AUTH_DOMAIN || localValues.FIREBASE_AUTH_DOMAIN,
  projectId: process.env.FIREBASE_PROJECT_ID || localValues.FIREBASE_PROJECT_ID,
  storageBucket: process.env.FIREBASE_STORAGE_BUCKET || localValues.FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || localValues.FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.FIREBASE_APP_ID || localValues.FIREBASE_APP_ID,
};

const tmdbConfig = {
  apiUrl: process.env.TMDB_API_URL || fileValues.TMDB_API_URL,
  readAccessToken: process.env.TMDB_API_READ_ACCESS_TOKEN || localValues.TMDB_API_READ_ACCESS_TOKEN,
  imageBaseUrl: process.env.TMDB_IMAGE_BASE_URL || fileValues.TMDB_IMAGE_BASE_URL,
};

const requiredValues = [
  ['FIREBASE_API_KEY', firebaseConfig.apiKey],
  ['FIREBASE_AUTH_DOMAIN', firebaseConfig.authDomain],
  ['FIREBASE_PROJECT_ID', firebaseConfig.projectId],
  ['FIREBASE_STORAGE_BUCKET', firebaseConfig.storageBucket],
  ['FIREBASE_MESSAGING_SENDER_ID', firebaseConfig.messagingSenderId],
  ['FIREBASE_APP_ID', firebaseConfig.appId],
  ['TMDB_API_URL', tmdbConfig.apiUrl],
  ['TMDB_API_READ_ACCESS_TOKEN', tmdbConfig.readAccessToken],
  ['TMDB_IMAGE_BASE_URL', tmdbConfig.imageBaseUrl],
];

const missingValues = requiredValues.filter(([, value]) => !value).map(([name]) => name);

// Houni nwa9fou build ken fama variable na9sa wala mazelt placeholder.
if (missingValues.length > 0) {
  throw new Error(`Missing configuration values: ${missingValues.join(', ')}`);
}

const placeholderPattern = /^(?:YOUR(?:_|$).*|your_value|CHANGE_ME|<.*>)$/i;
const placeholderNames = requiredValues
  .filter(([name, value]) => name !== 'TMDB_API_URL' && name !== 'TMDB_IMAGE_BASE_URL' && placeholderPattern.test(value))
  .map(([name]) => name);

if (placeholderNames.length > 0) {
  throw new Error(`Replace placeholder configuration values: ${placeholderNames.join(', ')}`);
}

const generatedFile = [
  `export const firebaseConfig = ${JSON.stringify(firebaseConfig, null, 2)} as const;`,
  `export const tmdbConfig = ${JSON.stringify(tmdbConfig, null, 2)} as const;`,
  '',
].join('\n');

// Houni nktbou configuration fi fichier w nfas5ou version l9dima ken mazel.
writeFileSync(outputPath, generatedFile, 'utf8');
if (existsSync(legacyOutputPath)) {
  unlinkSync(legacyOutputPath);
}
console.log('Application configuration generated. Values are not displayed.');
