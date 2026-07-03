// Data loading and name lookup. One JSON file per first letter is fetched on
// demand and cached in memory, so the first lookup of a letter pays one small
// fetch and every lookup after that is instant.

const letterCache = new Map(); // letter -> Promise<object>
let metaPromise = null;

const dataUrl = (file) => `${import.meta.env.BASE_URL}data/${file}`;

async function fetchJson(file) {
  const res = await fetch(dataUrl(file));
  if (!res.ok) throw new Error(`Failed to load ${file}: ${res.status}`);
  return res.json();
}

export function loadMeta() {
  if (!metaPromise) metaPromise = fetchJson('meta.json');
  return metaPromise;
}

export function loadLetter(letter) {
  if (!letterCache.has(letter)) {
    letterCache.set(letter, fetchJson(`${letter}.json`));
  }
  return letterCache.get(letter);
}

export function normalizeName(input) {
  return input.trim().toLowerCase();
}

export function displayName(key) {
  return key.charAt(0).toUpperCase() + key.slice(1);
}

// Simple prefix-based "did you mean": try the longest prefix of the query that
// matches anything in the letter bucket, and return the most popular matches.
// Deliberately no fuzzy-matching dependency (per CLAUDE.md).
export function didYouMean(bucket, key, limit = 5) {
  for (let len = key.length; len >= 1; len--) {
    const prefix = key.slice(0, len);
    const matches = Object.keys(bucket).filter(
      (n) => n !== key && n.startsWith(prefix)
    );
    if (matches.length > 0) {
      const total = (n) =>
        bucket[n].reduce((sum, e) => sum + e[1] + e[2], 0);
      return matches
        .sort((a, b) => total(b) - total(a))
        .slice(0, limit)
        .map(displayName);
    }
  }
  return [];
}

/**
 * Look up a name. Resolves to:
 *   { status: 'found', name, series }
 *   { status: 'notfound', suggestions: [...] }
 *   { status: 'invalid' }  — empty or non-alphabetic input
 */
export async function lookupName(rawInput) {
  const key = normalizeName(rawInput);
  const letter = key.charAt(0);
  if (!key || letter < 'a' || letter > 'z') return { status: 'invalid' };

  const bucket = await loadLetter(letter);
  const series = bucket[key];
  if (series) return { status: 'found', name: displayName(key), series };
  return { status: 'notfound', suggestions: didYouMean(bucket, key) };
}
