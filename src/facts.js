// Pure fact-computation functions over a name's series and the dataset meta.
//
// A series is the array stored per name in the letter files:
//   [[year, countF, countM, rankF, rankM], ...]  sorted by year ascending.
// Years where the name had fewer than 5 recorded births (per sex) are absent
// from the SSA data entirely, so a missing year means "under 5 or none",
// never zero-with-certainty. Callers should surface that honestly.
//
// meta is public/data/meta.json: { minYear, maxYear, years: { year: [totalF, totalM] } }
//
// `sex` is 'both' | 'F' | 'M' throughout.

const F = 1;
const M = 2;
const RANK_F = 3;
const RANK_M = 4;

export function countForSex(entry, sex) {
  if (sex === 'F') return entry[F];
  if (sex === 'M') return entry[M];
  return entry[F] + entry[M];
}

export function entryForYear(series, year) {
  return series.find((e) => e[0] === year) ?? null;
}

const fmt = (n) => n.toLocaleString('en-US');

/** "You were one of 2,094 babies named Sofia born in 2000." */
export function birthYearFact(series, name, year, sex) {
  const entry = entryForYear(series, year);
  if (!entry || countForSex(entry, sex) === 0) {
    return {
      id: 'birth-count',
      headline: `Fewer than 5 recorded`,
      detail:
        `The SSA recorded fewer than 5 babies named ${name}` +
        (sex === 'both' ? '' : sex === 'F' ? ' (girls)' : ' (boys)') +
        ` in ${year} — possibly none at all. Names under 5 occurrences a year are excluded from the public data.`,
    };
  }
  const count = countForSex(entry, sex);
  const parts = [];
  if (sex === 'both' && entry[F] > 0 && entry[M] > 0) {
    parts.push(`${fmt(entry[F])} girls and ${fmt(entry[M])} boys`);
  }
  return {
    id: 'birth-count',
    headline: `One of ${fmt(count)}`,
    detail:
      `${fmt(count)} babies named ${name} were born in ${year}` +
      (parts.length ? ` (${parts[0]})` : '') +
      '.',
  };
}

/** Rank among all names of that sex that year: "#161 girls' name of 2000". */
export function rankFact(series, name, year, sex) {
  const entry = entryForYear(series, year);
  if (!entry) return null;
  const ranks = [];
  if ((sex === 'both' || sex === 'F') && entry[RANK_F] > 0) {
    ranks.push({ label: "girls' name", rank: entry[RANK_F] });
  }
  if ((sex === 'both' || sex === 'M') && entry[RANK_M] > 0) {
    ranks.push({ label: "boys' name", rank: entry[RANK_M] });
  }
  if (ranks.length === 0) return null;
  const best = ranks.reduce((a, b) => (a.rank <= b.rank ? a : b));
  return {
    id: 'rank',
    headline: `#${fmt(best.rank)}`,
    detail:
      ranks
        .map((r) => `the #${fmt(r.rank)} ${r.label}`)
        .join(' and ') + ` of ${year}.`,
  };
}

/** Peak year for the name and how the birth year relates to it. */
export function peakFact(series, name, year, sex) {
  let peak = null;
  for (const entry of series) {
    const count = countForSex(entry, sex);
    if (count > 0 && (!peak || count > countForSex(peak, sex))) peak = entry;
  }
  if (!peak) return null;
  const peakYear = peak[0];
  const diff = peakYear - year;
  const relation =
    diff === 0
      ? `${year} was the peak — you had impeccable timing`
      : diff > 0
        ? `${Math.abs(diff)} year${Math.abs(diff) === 1 ? '' : 's'} before the peak`
        : `${Math.abs(diff)} year${Math.abs(diff) === 1 ? '' : 's'} after the peak`;
  return {
    id: 'peak',
    headline: `Peaked in ${peakYear}`,
    detail: `${name} hit its high of ${fmt(countForSex(peak, sex))} babies in ${peakYear}. You were born ${relation}.`,
  };
}

/** "About 1 in 1,800 babies born that year" rarity framing. */
export function rarityFact(series, name, year, sex, meta) {
  const entry = entryForYear(series, year);
  const totals = meta.years[year];
  if (!entry || !totals) return null;
  const count = countForSex(entry, sex);
  if (count === 0) return null;
  const totalBirths =
    sex === 'F' ? totals[0] : sex === 'M' ? totals[1] : totals[0] + totals[1];
  const oneIn = Math.round(totalBirths / count);
  return {
    id: 'rarity',
    headline: `1 in ${fmt(oneIn)}`,
    detail: `About 1 in every ${fmt(oneIn)} babies born in ${year} was named ${name}.`,
  };
}

/** Rising or falling: recent 5-year average vs. the birth-year count. */
export function trendFact(series, name, year, sex, meta) {
  const entry = entryForYear(series, year);
  if (!entry) return null;
  const birthCount = countForSex(entry, sex);
  if (birthCount === 0) return null;

  const recentYears = [];
  for (let y = meta.maxYear - 4; y <= meta.maxYear; y++) recentYears.push(y);
  const recentTotal = recentYears.reduce((sum, y) => {
    const e = entryForYear(series, y);
    return sum + (e ? countForSex(e, sex) : 0);
  }, 0);
  const recentAvg = recentTotal / recentYears.length;

  const ratio = recentAvg / birthCount;
  let verdict;
  if (recentAvg < 5) {
    verdict = `${name} has all but vanished — the SSA barely records it anymore.`;
  } else if (ratio >= 1.15) {
    verdict = `${name} is on the rise: about ${fmt(Math.round(recentAvg))} a year now vs. ${fmt(birthCount)} the year you were born.`;
  } else if (ratio <= 0.85) {
    verdict = `${name} is fading: about ${fmt(Math.round(recentAvg))} a year now vs. ${fmt(birthCount)} the year you were born.`;
  } else {
    verdict = `${name} is holding steady at about ${fmt(Math.round(recentAvg))} a year.`;
  }
  return {
    id: 'trend',
    headline:
      recentAvg < 5
        ? 'Nearly gone'
        : ratio >= 1.15
          ? 'Rising'
          : ratio <= 0.85
            ? 'Falling'
            : 'Steady',
    detail: verdict,
  };
}

/** All facts for the panel, in display order, nulls dropped. */
export function computeFacts(series, name, year, sex, meta) {
  return [
    birthYearFact(series, name, year, sex),
    rankFact(series, name, year, sex),
    rarityFact(series, name, year, sex, meta),
    peakFact(series, name, year, sex),
    trendFact(series, name, year, sex, meta),
  ].filter(Boolean);
}
