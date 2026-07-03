// Downloads the SSA national baby names dataset and unzips it into data/raw/.
// Run once (or whenever the SSA publishes a new year): npm run fetch-data
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA_URL = 'https://www.ssa.gov/oact/babynames/names.zip';
const rawDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'raw');
const zipPath = join(rawDir, 'names.zip');

mkdirSync(rawDir, { recursive: true });

if (!existsSync(zipPath)) {
  console.log(`Downloading ${DATA_URL} ...`);
  // ssa.gov sits behind a WAF that 403s bare curl; browser-like headers
  // (including the Referer) are required for the download to succeed.
  execFileSync(
    'curl',
    [
      '-fL',
      '--retry',
      '3',
      '-H',
      'User-Agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
      '-H',
      'Accept: text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      '-H',
      'Accept-Language: en-US,en;q=0.9',
      '-H',
      'Referer: https://www.ssa.gov/oact/babynames/limits.html',
      '-H',
      'Sec-Fetch-Dest: document',
      '-H',
      'Sec-Fetch-Mode: navigate',
      '-H',
      'Sec-Fetch-Site: same-origin',
      '-o',
      zipPath,
      DATA_URL,
    ],
    { stdio: 'inherit' }
  );
} else {
  console.log('names.zip already present, skipping download');
}

console.log('Unzipping ...');
execFileSync('unzip', ['-oq', zipPath, 'yob*.txt', '-d', rawDir], {
  stdio: 'inherit',
});

const years = readdirSync(rawDir).filter((f) => /^yob\d{4}\.txt$/.test(f));
console.log(`Done: ${years.length} yearly files in data/raw/`);
