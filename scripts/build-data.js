// Preprocesses raw SSA files (data/raw/yobYYYY.txt, rows of "Name,Sex,Count")
// into the JSON the app fetches at runtime:
//
//   public/data/<letter>.json  { "sofia": [[year, countF, countM, rankF, rankM], ...], ... }
//   public/data/meta.json      { minYear, maxYear, years: { "<year>": [totalF, totalM] } }
//
// Ranks are per sex within a year (1 = most popular) and must be computed here:
// the client only ever loads one letter file, so it can never rank across all names.
// A rank of 0 means the name had no recorded births of that sex that year.
// Names with fewer than 5 occurrences in a year are absent from the SSA data
// entirely, so missing years stay missing — the app renders those gaps honestly.
import { mkdirSync, readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const rawDir = join(root, 'data', 'raw');
const outDir = join(root, 'public', 'data');

const yearFiles = readdirSync(rawDir)
  .filter((f) => /^yob\d{4}\.txt$/.test(f))
  .sort();
if (yearFiles.length === 0) {
  console.error('No yobYYYY.txt files in data/raw/ — run `npm run fetch-data` first.');
  process.exit(1);
}

// byName: lowercased name -> Map(year -> [countF, countM, rankF, rankM])
const byName = new Map();
const yearTotals = {}; // year -> [totalF, totalM]

for (const file of yearFiles) {
  const year = Number(file.slice(3, 7));
  const totals = [0, 0];
  // Rows within one file are sorted by sex (F first) then descending count,
  // so rank per sex is just the row's position within its sex block.
  const sexRank = { F: 0, M: 0 };

  for (const line of readFileSync(join(rawDir, file), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const [name, sex, countStr] = line.trim().split(',');
    const count = Number(countStr);
    const sexIdx = sex === 'F' ? 0 : 1;
    totals[sexIdx] += count;
    sexRank[sex] += 1;

    const key = name.toLowerCase();
    let years = byName.get(key);
    if (!years) byName.set(key, (years = new Map()));
    let entry = years.get(year);
    if (!entry) years.set(year, (entry = [0, 0, 0, 0]));
    entry[sexIdx] = count;
    entry[2 + sexIdx] = sexRank[sex];
  }
  yearTotals[year] = totals;
}

// Group into per-letter output objects.
const byLetter = new Map();
for (const [name, years] of byName) {
  const letter = name[0];
  if (letter < 'a' || letter > 'z') continue;
  let bucket = byLetter.get(letter);
  if (!bucket) byLetter.set(letter, (bucket = {}));
  bucket[name] = [...years.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, [f, m, rf, rm]]) => [year, f, m, rf, rm]);
}

mkdirSync(outDir, { recursive: true });
let totalBytes = 0;
for (const [letter, bucket] of [...byLetter.entries()].sort()) {
  const path = join(outDir, `${letter}.json`);
  writeFileSync(path, JSON.stringify(bucket));
  const kb = statSync(path).size / 1024;
  totalBytes += statSync(path).size;
  console.log(`${letter}.json  ${Object.keys(bucket).length} names, ${kb.toFixed(0)} KB`);
}

const allYears = Object.keys(yearTotals).map(Number);
const meta = {
  minYear: Math.min(...allYears),
  maxYear: Math.max(...allYears),
  years: yearTotals,
};
writeFileSync(join(outDir, 'meta.json'), JSON.stringify(meta));

console.log(
  `\n${byName.size} names, ${meta.minYear}–${meta.maxYear}, ` +
    `${(totalBytes / 1024 / 1024).toFixed(1)} MB total`
);
