import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { loadMeta, lookupName } from './lookup.js';
import { computeFacts, countForSex, entryForYear } from './facts.js';

// Chart colors come from JS (Recharts takes them as props), so dark mode is
// resolved here rather than in CSS. Values mirror the tokens in styles.css.
const CHART_COLORS = {
  light: {
    series: '#2a78d6',
    grid: '#e1e0d9',
    axis: '#c3c2b7',
    muted: '#898781',
    marker: '#e34948',
    surface: '#fcfcfb',
    ink: '#0b0b0b',
  },
  dark: {
    series: '#3987e5',
    grid: '#2c2c2a',
    axis: '#383835',
    muted: '#898781',
    marker: '#e66767',
    surface: '#1a1a19',
    ink: '#ffffff',
  },
};

function useDarkMode() {
  const [dark, setDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e) => setDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return dark;
}

function useDebounced(value, delayMs) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

const fmt = (n) => n.toLocaleString('en-US');

const SEX_OPTIONS = [
  { value: 'both', label: 'Everyone' },
  { value: 'F', label: 'Girls' },
  { value: 'M', label: 'Boys' },
];

function ChartTooltip({ active, payload, label, name }) {
  if (!active || !payload?.length || payload[0].value == null) return null;
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-year">{label}</div>
      <div className="chart-tooltip-value">
        {fmt(payload[0].value)} {payload[0].value === 1 ? 'baby' : 'babies'} named {name}
      </div>
    </div>
  );
}

export default function App() {
  const dark = useDarkMode();
  const colors = dark ? CHART_COLORS.dark : CHART_COLORS.light;

  const [meta, setMeta] = useState(null);
  const [nameInput, setNameInput] = useState('');
  const [yearInput, setYearInput] = useState('');
  const [sex, setSex] = useState('both');
  const [result, setResult] = useState({ status: 'idle' });
  const requestSeq = useRef(0);

  useEffect(() => {
    loadMeta().then(setMeta).catch(() => setResult({ status: 'error' }));
  }, []);

  const debouncedName = useDebounced(nameInput, 250);

  useEffect(() => {
    const query = debouncedName.trim();
    if (!query) {
      setResult({ status: 'idle' });
      return;
    }
    const seq = ++requestSeq.current;
    setResult((r) => (r.status === 'found' ? r : { status: 'loading' }));
    lookupName(query)
      .then((res) => {
        if (requestSeq.current === seq) setResult(res);
      })
      .catch(() => {
        if (requestSeq.current === seq) setResult({ status: 'error' });
      });
  }, [debouncedName]);

  const year = Number(yearInput);
  const yearValid =
    meta && Number.isInteger(year) && year >= meta.minYear && year <= meta.maxYear;
  const yearOutOfRange = yearInput !== '' && meta && !yearValid;

  const found = result.status === 'found';
  const series = found ? result.series : null;

  // One row per year across the full range, with null for years the SSA has no
  // record of the name — so the chart shows honest gaps instead of interpolating.
  const chartData = useMemo(() => {
    if (!series || !meta) return [];
    const byYear = new Map(series.map((e) => [e[0], e]));
    const rows = [];
    for (let y = meta.minYear; y <= meta.maxYear; y++) {
      const entry = byYear.get(y);
      const count = entry ? countForSex(entry, sex) : null;
      rows.push({ year: y, count: count === 0 ? null : count });
    }
    return rows;
  }, [series, meta, sex]);

  // A year with data but gaps on both sides produces no line segment, so it
  // must be drawn as a dot or it would be invisible.
  const renderIsolatedDot = (props) => {
    const { key, cx, cy, index } = props;
    const prev = chartData[index - 1]?.count ?? null;
    const next = chartData[index + 1]?.count ?? null;
    if (chartData[index]?.count == null || prev != null || next != null) {
      return <g key={key} />;
    }
    return <circle key={key} cx={cx} cy={cy} r={2.5} fill={colors.series} />;
  };

  const peak = useMemo(() => {
    if (!series) return null;
    let best = null;
    for (const e of series) {
      const c = countForSex(e, sex);
      if (c > 0 && (!best || c > best.count)) best = { year: e[0], count: c };
    }
    return best;
  }, [series, sex]);

  const facts = useMemo(() => {
    if (!found || !meta || !yearValid) return [];
    return computeFacts(series, result.name, year, sex, meta);
  }, [found, series, result, meta, year, yearValid, sex]);

  const birthEntry = found && yearValid ? entryForYear(series, year) : null;
  const birthCount = birthEntry ? countForSex(birthEntry, sex) : null;

  return (
    <div className="app">
      <header>
        <h1>Name Time Machine</h1>
        <p className="tagline">
          How rare was your name the year you were born — and what happened to it since?
        </p>
      </header>

      <div className="controls">
        <label className="field">
          <span className="field-label">First name</span>
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Sofia"
            autoFocus
            autoComplete="off"
            spellCheck="false"
          />
        </label>
        <label className="field field-year">
          <span className="field-label">Birth year</span>
          <input
            type="number"
            value={yearInput}
            onChange={(e) => setYearInput(e.target.value)}
            placeholder="2000"
            min={meta?.minYear}
            max={meta?.maxYear}
          />
        </label>
        <div className="field">
          <span className="field-label">Show</span>
          <div className="toggle" role="group" aria-label="Sex">
            {SEX_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                className={sex === opt.value ? 'active' : ''}
                onClick={() => setSex(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {yearOutOfRange && meta && (
        <p className="notice">
          The SSA data covers {meta.minYear}–{meta.maxYear}. Pick a year in that range
          to see birth-year facts — the curve below still shows the full history.
        </p>
      )}

      {result.status === 'notfound' && (
        <div className="notice">
          <p>
            No record of “{debouncedName.trim()}” — it may have had fewer than 5 births
            in every year, which the SSA doesn’t publish.
          </p>
          {result.suggestions.length > 0 && (
            <p className="suggestions">
              Did you mean{' '}
              {result.suggestions.map((s, i) => (
                <span key={s}>
                  {i > 0 && ', '}
                  <button type="button" className="link" onClick={() => setNameInput(s)}>
                    {s}
                  </button>
                </span>
              ))}
              ?
            </p>
          )}
        </div>
      )}

      {result.status === 'error' && (
        <p className="notice">Something went wrong loading the data. Try reloading.</p>
      )}

      {found && meta && (
        <>
          <section className="chart-card">
            <h2>
              Babies named {result.name} per year
              {sex !== 'both' && ` (${sex === 'F' ? 'girls' : 'boys'})`}
            </h2>
            <ResponsiveContainer width="100%" height={320}>
              <AreaChart data={chartData} margin={{ top: 24, right: 16, bottom: 4, left: 8 }}>
                <defs>
                  <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={colors.series} stopOpacity={0.28} />
                    <stop offset="100%" stopColor={colors.series} stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={colors.grid} strokeWidth={1} vertical={false} />
                <XAxis
                  dataKey="year"
                  type="number"
                  domain={[meta.minYear, meta.maxYear]}
                  tickCount={8}
                  tick={{ fill: colors.muted, fontSize: 12 }}
                  stroke={colors.axis}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={fmt}
                  tick={{ fill: colors.muted, fontSize: 12 }}
                  stroke="none"
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  content={<ChartTooltip name={result.name} />}
                  cursor={{ stroke: colors.muted, strokeDasharray: '3 3' }}
                />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke={colors.series}
                  strokeWidth={2}
                  fill="url(#fill)"
                  connectNulls={false}
                  dot={renderIsolatedDot}
                  activeDot={{ r: 4, fill: colors.series, stroke: colors.surface, strokeWidth: 2 }}
                  isAnimationActive={false}
                />
                {peak && (
                  <ReferenceDot
                    x={peak.year}
                    y={peak.count}
                    r={4}
                    fill={colors.series}
                    stroke={colors.surface}
                    strokeWidth={2}
                    label={{
                      value: `peak ${peak.year}`,
                      position: 'top',
                      fill: colors.muted,
                      fontSize: 12,
                    }}
                  />
                )}
                {yearValid && (
                  <ReferenceLine
                    x={year}
                    stroke={colors.marker}
                    strokeDasharray="4 3"
                    label={{
                      value: 'you',
                      position: 'insideTopLeft',
                      fill: colors.marker,
                      fontSize: 12,
                    }}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
            {yearValid && birthCount === null && (
              <p className="gap-note">
                The gap at {year} is real: fewer than 5 recorded {result.name}s that year.
              </p>
            )}
          </section>

          {facts.length > 0 && (
            <section className="facts">
              {facts.map((fact) => (
                <div className="fact-card" key={fact.id}>
                  <div className="fact-headline">{fact.headline}</div>
                  <div className="fact-detail">{fact.detail}</div>
                </div>
              ))}
            </section>
          )}

          {!yearValid && (
            <p className="hint">Enter a birth year to see your facts.</p>
          )}
        </>
      )}

      <footer>
        <p>
          Source: U.S. Social Security Administration national baby-name data
          {meta && ` (${meta.minYear}–${meta.maxYear})`}. Names with fewer than 5
          births of a sex in a year are excluded from the public dataset, so gaps
          mean “under 5,” not necessarily zero. Data lags about a year behind the
          present and covers Social Security card applications only.
        </p>
      </footer>
    </div>
  );
}
