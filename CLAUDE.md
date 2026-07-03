# CLAUDE.md — Name Popularity Time Machine

## What this is
Enter a first name and a birth year; see how rare or common that name was the year you were born vs. now, plotted as a rise-and-fall curve across all available years. Emotional hook: "you were one of 43 Sofias born that year" style facts, not just a chart.

## Stack
- Static site: Vite + React, deployed on GitHub Pages or Vercel
- Data: SSA baby names dataset (public domain, yearly national files, `yobYYYY.txt` format: name,sex,count)
- Charting: Recharts (line/area chart is all we need)
- NO backend, NO runtime API. All data is preprocessed at build time.

## Architecture
- `scripts/build-data.js` — Node script run manually/at build: reads raw SSA files from `data/raw/`, outputs compact JSON to `public/data/`. Do not commit raw files if repo size becomes a problem; commit the processed JSON instead and document the pipeline.
- Data shape decision: one JSON file per first letter (`a.json`, `b.json`, ...) mapping name → array of [year, countF, countM]. Keeps any single fetch small and lookup trivial. Do NOT ship one giant all-names file.
- `src/App.jsx` — name input with debounced lookup, year selector, chart, facts panel
- `src/facts.js` — pure functions that compute the fun facts (rank that year, peak year, rarity percentile, "rising or falling" trend)

## Conventions
- Name matching is case-insensitive, trimmed. Show a "did you mean" using simple prefix match when a name isn't found — do not add a fuzzy-matching dependency.
- All rank/percentile math lives in `facts.js` as pure, tested functions. The SSA data has quirks (names under 5 occurrences/year are excluded from the dataset entirely) — document this in the UI as a footnote, not buried in the README.
- Numbers displayed to users are always formatted (`toLocaleString`), never raw.

## Gotchas
- SSA data starts in 1880 and lags ~1 year behind present. Handle years outside the range gracefully.
- A name can be missing in some years and present in others — the chart must render gaps honestly, not interpolate across them.
- Sex is recorded as M/F counts separately; default view should combine them but offer a toggle, since some names have wildly different curves by sex.

## Definition of done
- Live URL
- Sub-second lookup after first data fetch
- At least 3 computed facts beyond the chart
- README explains the preprocessing pipeline and the under-5-count data caveat
