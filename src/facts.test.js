import { describe, it, expect } from 'vitest';
import {
  countForSex,
  entryForYear,
  birthYearFact,
  rankFact,
  peakFact,
  rarityFact,
  trendFact,
  computeFacts,
} from './facts.js';

// [year, countF, countM, rankF, rankM]
const series = [
  [1990, 500, 20, 300, 900],
  [1991, 800, 0, 250, 0],
  // 1992 missing — under-5 gap year
  [1993, 1200, 30, 180, 850],
  [2021, 100, 0, 1400, 0],
  [2022, 90, 0, 1500, 0],
  [2023, 80, 0, 1600, 0],
  [2024, 70, 0, 1700, 0],
  [2025, 60, 0, 1800, 0],
];

const meta = {
  minYear: 1880,
  maxYear: 2025,
  years: {
    1990: [1000000, 1100000],
    1991: [1000000, 1100000],
    1993: [1200000, 1300000],
    2025: [900000, 950000],
  },
};

describe('countForSex / entryForYear', () => {
  it('combines sexes by default and splits on demand', () => {
    const e = entryForYear(series, 1990);
    expect(countForSex(e, 'both')).toBe(520);
    expect(countForSex(e, 'F')).toBe(500);
    expect(countForSex(e, 'M')).toBe(20);
  });

  it('returns null for gap years', () => {
    expect(entryForYear(series, 1992)).toBeNull();
    expect(entryForYear(series, 1800)).toBeNull();
  });
});

describe('birthYearFact', () => {
  it('reports the combined count with a sex split when both exist', () => {
    const fact = birthYearFact(series, 'Alex', 1990, 'both');
    expect(fact.headline).toBe('One of 520');
    expect(fact.detail).toContain('500 girls and 20 boys');
  });

  it('formats large numbers with separators', () => {
    const fact = birthYearFact(series, 'Alex', 1993, 'both');
    expect(fact.headline).toBe('One of 1,230');
  });

  it('is honest about gap years instead of claiming zero', () => {
    const fact = birthYearFact(series, 'Alex', 1992, 'both');
    expect(fact.headline).toBe('Fewer than 5 recorded');
    expect(fact.detail).toContain('excluded');
  });

  it('treats a zero count for the selected sex as under-5', () => {
    const fact = birthYearFact(series, 'Alex', 1991, 'M');
    expect(fact.headline).toBe('Fewer than 5 recorded');
  });
});

describe('rankFact', () => {
  it('shows both ranks in combined view, best first in headline', () => {
    const fact = rankFact(series, 'Alex', 1990, 'both');
    expect(fact.headline).toBe('#300');
    expect(fact.detail).toContain("#300 girls' name");
    expect(fact.detail).toContain("#900 boys' name");
  });

  it('shows only the selected sex rank', () => {
    const fact = rankFact(series, 'Alex', 1990, 'M');
    expect(fact.headline).toBe('#900');
    expect(fact.detail).not.toContain('girls');
  });

  it('returns null when the sex has no rank that year', () => {
    expect(rankFact(series, 'Alex', 1991, 'M')).toBeNull();
    expect(rankFact(series, 'Alex', 1992, 'both')).toBeNull();
  });
});

describe('peakFact', () => {
  it('finds the peak year for the selected sex', () => {
    const both = peakFact(series, 'Alex', 1990, 'both');
    expect(both.headline).toBe('Peaked in 1993');
    expect(both.detail).toContain('1,230');
    expect(both.detail).toContain('3 years before the peak');
  });

  it('relates birth years after the peak', () => {
    const fact = peakFact(series, 'Alex', 2021, 'both');
    expect(fact.detail).toContain('28 years after the peak');
  });

  it('celebrates being born in the peak year', () => {
    const fact = peakFact(series, 'Alex', 1993, 'both');
    expect(fact.detail).toContain('impeccable timing');
  });

  it('peak can differ by sex', () => {
    const m = peakFact(series, 'Alex', 1990, 'M');
    expect(m.headline).toBe('Peaked in 1993');
    const f = peakFact(series, 'Alex', 1990, 'F');
    expect(f.headline).toBe('Peaked in 1993');
  });
});

describe('rarityFact', () => {
  it('computes 1-in-N against that year’s total births', () => {
    const fact = rarityFact(series, 'Alex', 1990, 'both', meta);
    // 2,100,000 total / 520 ≈ 4038
    expect(fact.headline).toBe('1 in 4,038');
  });

  it('uses the sex-specific denominator', () => {
    const fact = rarityFact(series, 'Alex', 1990, 'F', meta);
    // 1,000,000 / 500 = 2000
    expect(fact.headline).toBe('1 in 2,000');
  });

  it('returns null for gap years or missing totals', () => {
    expect(rarityFact(series, 'Alex', 1992, 'both', meta)).toBeNull();
    expect(rarityFact(series, 'Alex', 2021, 'both', meta)).toBeNull();
  });
});

describe('trendFact', () => {
  it('reports falling when the recent average is well below the birth year', () => {
    const fact = trendFact(series, 'Alex', 1993, 'both', meta);
    // recent 5y avg = (100+90+80+70+60)/5 = 80 vs 1230
    expect(fact.headline).toBe('Falling');
    expect(fact.detail).toContain('80');
  });

  it('reports rising when the recent average is well above', () => {
    const rising = [
      [1990, 50, 0, 2000, 0],
      [2021, 500, 0, 300, 0],
      [2022, 550, 0, 290, 0],
      [2023, 600, 0, 280, 0],
      [2024, 650, 0, 270, 0],
      [2025, 700, 0, 260, 0],
    ];
    const fact = trendFact(rising, 'Alex', 1990, 'both', meta);
    expect(fact.headline).toBe('Rising');
  });

  it('reports nearly gone when the name has disappeared', () => {
    const gone = [[1950, 300, 0, 500, 0]];
    const fact = trendFact(gone, 'Alex', 1950, 'both', meta);
    expect(fact.headline).toBe('Nearly gone');
  });

  it('returns null for gap birth years', () => {
    expect(trendFact(series, 'Alex', 1992, 'both', meta)).toBeNull();
  });
});

describe('computeFacts', () => {
  it('returns at least 3 facts for a well-covered year', () => {
    const facts = computeFacts(series, 'Alex', 1990, 'both', meta);
    expect(facts.length).toBeGreaterThanOrEqual(3);
    const ids = facts.map((f) => f.id);
    expect(ids).toContain('birth-count');
    expect(ids).toContain('rank');
    expect(ids).toContain('peak');
  });

  it('still returns the honest birth-count fact for gap years', () => {
    const facts = computeFacts(series, 'Alex', 1992, 'both', meta);
    expect(facts.map((f) => f.id)).toContain('birth-count');
  });
});
