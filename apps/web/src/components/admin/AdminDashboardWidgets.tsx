'use client';

import { useMemo, useState } from 'react';
import type { LessonSummaryDto } from '@codetoscale/contracts';

interface CurriculumSplineChartProps {
  lessons: LessonSummaryDto[];
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  const first = points[0];
  if (!first) return '';
  if (points.length === 1) return `M ${first.x} ${first.y}`;
  let d = `M ${first.x} ${first.y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i];
    const p1 = points[i + 1];
    if (!p0 || !p1) continue;
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

function buildAreaPath(
  linePath: string,
  points: Array<{ x: number; y: number }>,
  baselineY: number
): string {
  const first = points[0];
  const last = points[points.length - 1];
  if (!linePath || !first || !last) return '';
  return `${linePath} L ${last.x} ${baselineY} L ${first.x} ${baselineY} Z`;
}

export function CurriculumSplineChart({ lessons }: CurriculumSplineChartProps) {
  const buckets = useMemo(() => {
    const defs: Array<{ label: string; lo: number; hi: number; target: number }> = [
      { label: 'M0–M3', lo: 0, hi: 3, target: 20 },
      { label: 'M4–M6', lo: 4, hi: 6, target: 26 },
      { label: 'M7–M9', lo: 7, hi: 9, target: 28 },
      { label: 'M10–M12', lo: 10, hi: 12, target: 30 },
      { label: 'M13–M15', lo: 13, hi: 15, target: 27 },
      { label: 'M16–M19', lo: 16, hi: 19, target: 28 },
    ];
    return defs.map((d) => ({
      label: d.label,
      actual: lessons.filter((l) => l.moduleIndex >= d.lo && l.moduleIndex <= d.hi).length,
      target: d.target,
    }));
  }, [lessons]);

  const maxVal = Math.max(40, ...buckets.map((b) => Math.max(b.actual, b.target)));
  const W = 400;
  const H = 205;
  const padL = 36;
  const padR = 26;
  const padT = 16;
  const padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const toPoint = (idx: number, val: number) => ({
    x: padL + (idx / Math.max(1, buckets.length - 1)) * innerW,
    y: padT + innerH - (val / maxVal) * innerH,
  });

  const actualPts = buckets.map((b, i) => toPoint(i, b.actual));
  const targetPts = buckets.map((b, i) => toPoint(i, b.target));

  const actualPath = buildSmoothPath(actualPts);
  const targetPath = buildSmoothPath(targetPts);
  const actualArea = buildAreaPath(actualPath, actualPts, padT + innerH);
  const targetArea = buildAreaPath(targetPath, targetPts, padT + innerH);

  const totalActual = lessons.length;
  const totalTarget = buckets.reduce((acc, b) => acc + b.target, 0);

  return (
    <section className="ak-card">
      <div className="ak-card__header" style={{ marginBottom: 10 }}>
        <h2 className="ak-card__title">Curriculum Depth</h2>
      </div>
      <div className="ak-chart-legend">
        <div className="ak-legend-stat">
          <span className="ak-legend-stat__label">
            <span className="ak-legend-dot" style={{ background: '#4d44b5' }} />
            PostgreSQL Lessons
          </span>
          <strong>{totalActual}</strong>
        </div>
        <div className="ak-legend-stat">
          <span className="ak-legend-stat__label">
            <span className="ak-legend-dot" style={{ background: '#fb7d5b' }} />
            Target Blueprint
          </span>
          <strong>{totalTarget}</strong>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="ak-chart-svg" role="img" aria-label="Curriculum lessons distribution chart">
        <defs>
          <linearGradient id="akIndigoGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4d44b5" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#4d44b5" stopOpacity="0.01" />
          </linearGradient>
          <linearGradient id="akCoralGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fb7d5b" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#fb7d5b" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + innerH * (1 - t);
          const v = Math.round(maxVal * t);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--ak-border)" strokeDasharray="3 3" />
              <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="var(--ak-muted)">
                {v}
              </text>
            </g>
          );
        })}

        <path d={targetArea} fill="url(#akCoralGrad)" />
        <path d={actualArea} fill="url(#akIndigoGrad)" />
        <path d={targetPath} fill="none" stroke="#fb7d5b" strokeWidth="2.5" strokeLinecap="round" />
        <path d={actualPath} fill="none" stroke="#4d44b5" strokeWidth="2.5" strokeLinecap="round" />

        {buckets.map((b, i) => {
          const pt = actualPts[i];
          if (!pt) return null;
          return (
            <text key={b.label} x={pt.x} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--ak-muted)">
              {b.label}
            </text>
          );
        })}
      </svg>
    </section>
  );
}

interface PlatformOverviewChartProps {
  counts: Record<string, number>;
}

export function PlatformOverviewChart({ counts }: PlatformOverviewChartProps) {
  const [scope, setScope] = useState<'all' | 'content' | 'practice'>('all');

  const bars = useMemo(() => {
    const allItems = [
      { label: 'Courses', value: (counts.courses ?? 0) * 12, raw: counts.courses ?? 0, group: 'content' },
      { label: 'Modules', value: (counts.modules ?? 0) * 4, raw: counts.modules ?? 0, group: 'content' },
      { label: 'Lessons', value: Math.min(100, Math.round((counts.lessons ?? 0) * 0.62)), raw: counts.lessons ?? 0, group: 'content' },
      { label: 'Cases', value: (counts.caseStudies ?? 0) * 11, raw: counts.caseStudies ?? 0, group: 'practice' },
      { label: 'Labs', value: (counts.labChallenges ?? 0) * 4.2, raw: counts.labChallenges ?? 0, group: 'practice' },
      { label: 'Jobs', value: (counts.interviewJobs ?? 0) * 12, raw: counts.interviewJobs ?? 0, group: 'practice' },
      { label: 'Users', value: Math.max(18, (counts.users ?? 0) * 20), raw: counts.users ?? 0, group: 'all' },
    ];
    if (scope === 'content') return allItems.filter((i) => i.group === 'content' || i.label === 'Users');
    if (scope === 'practice') return allItems.filter((i) => i.group === 'practice' || i.label === 'Users');
    return allItems;
  }, [counts, scope]);

  const W = 400;
  const H = 205;
  const padL = 32;
  const padR = 14;
  const padT = 14;
  const padB = 34;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const maxVal = 100;

  const step = innerW / Math.max(1, bars.length);
  const points = bars.map((b, i) => ({
    x: padL + step * i + step / 2,
    y: padT + innerH - (Math.min(maxVal, b.value) / maxVal) * innerH,
    greenY: padT + innerH - (Math.min(maxVal, b.value * 0.72 + 12) / maxVal) * innerH,
    redY: padT + innerH - (Math.min(maxVal, b.value * 0.45 + 14) / maxVal) * innerH,
  }));

  const firstPt = points[0];
  const lastPt = points[points.length - 1];
  const greenLine = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.greenY}`).join(' ');
  const greenArea =
    firstPt && lastPt ? `${greenLine} L ${lastPt.x} ${padT + innerH} L ${firstPt.x} ${padT + innerH} Z` : '';
  const redLine = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.redY}`).join(' ');

  return (
    <section className="ak-card">
      <div className="ak-card__header" style={{ marginBottom: 12 }}>
        <h2 className="ak-card__title">Platform Overview</h2>
        <div className="ak-pill-tabs" role="tablist" aria-label="Overview scope">
          {(['all', 'content', 'practice'] as const).map((tabKey) => (
            <button
              key={tabKey}
              type="button"
              role="tab"
              aria-selected={scope === tabKey}
              className={`ak-pill-tab ${scope === tabKey ? 'is-active' : ''}`}
              onClick={() => setScope(tabKey)}
            >
              {tabKey === 'all' ? 'All' : tabKey === 'content' ? 'Curriculum' : 'Practice'}
            </button>
          ))}
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="ak-chart-svg" role="img" aria-label="Platform PostgreSQL metrics chart">
        <defs>
          <linearGradient id="akGreenGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3ac977" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#3ac977" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {[0, 25, 50, 75, 100].map((v) => {
          const y = padT + innerH * (1 - v / maxVal);
          return (
            <g key={v}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="var(--ak-border)" />
              <text x={padL - 7} y={y + 3} textAnchor="end" fontSize="10" fill="var(--ak-muted)">
                {v}
              </text>
            </g>
          );
        })}

        {greenArea && <path d={greenArea} fill="url(#akGreenGrad)" />}
        {greenLine && <path d={greenLine} fill="none" stroke="#3ac977" strokeWidth="1.8" />}
        {redLine && <path d={redLine} fill="none" stroke="#ff5e5e" strokeWidth="1.8" strokeDasharray="4 4" />}

        {bars.map((b, i) => {
          const p = points[i];
          if (!p) return null;
          const barH = Math.max(4, padT + innerH - p.y);
          return (
            <g key={b.label}>
              <rect x={p.x - 4} y={p.y} width={8} height={barH} rx={4} fill="#4d44b5" />
              <text x={p.x} y={H - 12} textAnchor="middle" fontSize="10" fill="var(--ak-muted)">
                {b.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 16, fontSize: 11, color: 'var(--ak-muted)', marginTop: 4 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span className="ak-legend-dot" style={{ background: '#4d44b5' }} /> DB Records
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span className="ak-legend-dot" style={{ background: '#3ac977' }} /> Active Index
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <span className="ak-legend-dot" style={{ background: '#ff5e5e' }} /> SLA Baseline
        </span>
      </div>
    </section>
  );
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function ReleaseCalendarCard() {
  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const cells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevDays = new Date(viewYear, viewMonth, 0).getDate();
    const list: Array<{ day: number; muted: boolean; isToday: boolean; key: string }> = [];

    for (let i = firstDay - 1; i >= 0; i -= 1) {
      const d = prevDays - i;
      list.push({ day: d, muted: true, isToday: false, key: `p-${d}` });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const isToday =
        d === today.getDate() && viewMonth === today.getMonth() && viewYear === today.getFullYear();
      list.push({ day: d, muted: false, isToday, key: `c-${d}` });
    }
    while (list.length < 35) {
      const d = list.length - (firstDay + daysInMonth) + 1;
      list.push({ day: d, muted: true, isToday: false, key: `n-${d}` });
    }
    return list;
  }, [viewYear, viewMonth, today]);

  function stepMonth(delta: number) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  }

  return (
    <section className="ak-card">
      <div className="ak-card__header" style={{ marginBottom: 12 }}>
        <h2 className="ak-card__title">Release Calendar</h2>
      </div>
      <div className="ak-cal-header">
        <button type="button" className="ak-cal-nav" aria-label="Previous month" onClick={() => stepMonth(-1)}>
          ‹
        </button>
        <strong style={{ fontSize: 13.5 }}>
          {MONTH_NAMES[viewMonth]} {viewYear}
        </strong>
        <button type="button" className="ak-cal-nav" aria-label="Next month" onClick={() => stepMonth(1)}>
          ›
        </button>
      </div>
      <div className="ak-cal-grid">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((dow) => (
          <div key={dow} className="ak-cal-dow">
            {dow}
          </div>
        ))}
        {cells.map((c) => (
          <div
            key={c.key}
            className={`ak-cal-day ${c.muted ? 'is-muted' : ''} ${c.isToday ? 'is-today' : ''}`}
          >
            {c.day}
          </div>
        ))}
      </div>
    </section>
  );
}
