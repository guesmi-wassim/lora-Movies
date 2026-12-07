// Houni na9raw configuration locale w nwajdou fichier elli Angular yesta3mlou.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = resolve(projectRoot, '.env');
const examplePath = resolve(projectRoot, '.env.example');
const outputPath = resolve(projectRoot, 'src', 'environments', 'tmdb-config.generated.ts');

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

const tmdbConfig = {
  apiUrl: process.env.TMDB_API_URL || fileValues.TMDB_API_URL,
  readAccessToken: process.env.TMDB_API_READ_ACCESS_TOKEN || localValues.TMDB_API_READ_ACCESS_TOKEN,
  imageBaseUrl: process.env.TMDB_IMAGE_BASE_URL || fileValues.TMDB_IMAGE_BASE_URL,
};

const variableNames = {
  apiUrl: 'TMDB_API_URL',
  readAccessToken: 'TMDB_API_READ_ACCESS_TOKEN',
  imageBaseUrl: 'TMDB_IMAGE_BASE_URL',
};

const missingValues = Object.entries(tmdbConfig)
  .filter(([, value]) => !value)
  .map(([name]) => variableNames[name]);

if (missingValues.length > 0) {
  throw new Error(`Missing TMDB configuration values: ${missingValues.join(', ')}`);
}

if (/^YOUR(?:_|$)/i.test(tmdbConfig.readAccessToken)) {
  throw new Error('Set a real TMDB Read Access Token in .env or the build environment.');
}

const generatedFile = `export const tmdbConfig = ${JSON.stringify(tmdbConfig, null, 2)} as const;\n`;
writeFileSync(outputPath, generatedFile, 'utf8');
console.log('TMDB configuration generated. Values are not displayed.');
