# Name Time Machine

Enter a first name and a birth year — see how rare or common that name was the
year you were born vs. now, plotted as a rise-and-fall curve across every year
the SSA has published (1880–present), plus facts like *"you were one of 2,094
Sofias born that year."*

Static site: Vite + React + Recharts. **No backend, no runtime API** — all data
is preprocessed at build time into small JSON files the browser fetches directly.

## Running locally

```bash
npm install
npm run dev
```

The processed data in `public/data/` is committed, so the app works immediately
after cloning — you only need the pipeline below to refresh the data.

## Data pipeline

The data comes from the Social Security Administration's public-domain
[national baby names dataset](https://www.ssa.gov/oact/babynames/limits.html)
(`names.zip`, one `yobYYYY.txt` file per year, rows of `Name,Sex,Count`).

```bash
npm run fetch-data    # downloads names.zip from ssa.gov, unzips into data/raw/ (gitignored)
npm run build-data    # writes public/data/{a..z}.json + meta.json (committed)
npm test              # unit tests for the fact-computation functions
```

`scripts/build-data.js` produces:

- **One JSON file per first letter** (`a.json` … `z.json`), mapping each
  lowercased name to `[year, countF, countM, rankF, rankM]` tuples. Splitting by
  letter keeps any single fetch small (the app loads at most one letter file per
  lookup and caches it in memory).
- **`meta.json`** — the year range plus total births per year by sex, used for
  the "1 in N babies" math without loading any other letter file.

Ranks (a name's popularity position within its sex for a year) are computed at
build time because the client only ever sees one letter's worth of names.

Note: `npm run fetch-data` sends browser-like headers — ssa.gov's WAF rejects
plain `curl`/script user agents.

## Data caveats

- **Names with fewer than 5 births of a sex in a year are excluded** from the
  SSA dataset entirely. A missing year means "under 5, possibly zero" — the app
  renders these as honest gaps in the curve (and lone surviving years as dots)
  rather than interpolating across them, and says so in the UI footnote.
- The data starts in 1880 and lags about a year behind the present.
- Counts cover Social Security card applications only, so very early years
  undercount (SSNs didn't exist until 1936; pre-1937 births are people who later
  applied).

## Deploying

The build is fully static (`npm run build` → `dist/`), with relative asset paths
(`base: './'`), so it works from any subpath.

**GitHub Pages** — [.github/workflows/deploy.yml](.github/workflows/deploy.yml)
builds, tests, and deploys on every push to `main`:

1. Create a GitHub repo and push this project to it.
2. In the repo: Settings → Pages → Source → **GitHub Actions**.
3. Push to `main` (or run the workflow manually). The site appears at
   `https://<user>.github.io/<repo>/`.

**Vercel** — `npx vercel` (or import the repo in the Vercel dashboard). Defaults
work: framework Vite, build `npm run build`, output `dist`.
