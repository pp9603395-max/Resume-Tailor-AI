import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  CheckCircle,
  Info,
  MagnifyingGlass,
  TrendUp,
  Warning,
} from '@phosphor-icons/react';
import type { AtsScoreResult } from '../../types/resume.ts';
import { TiltCard } from '../ui/TiltCard.tsx';
import { SquircleShift } from '../ui/SquircleShift.tsx';

interface TabAtsBreakdownProps {
  originalAts: AtsScoreResult;
  tailoredAts: AtsScoreResult;
  isRecalculating?: boolean;
  onNavigateTab: (tab: 'diff' | 'roadmap') => void;
}

function ScoreGauge({
  score,
  label,
  accent,
}: {
  score: number;
  label: string;
  accent: 'slate' | 'indigo';
}) {
  const prefersReduced = useReducedMotion();
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  const strokeClass =
    accent === 'indigo'
      ? clamped >= 75
        ? 'stroke-emerald-600 dark:stroke-emerald-400'
        : 'stroke-indigo-700 dark:stroke-indigo-400'
      : 'stroke-slate-500 dark:stroke-slate-400';

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex h-32 w-32 items-center justify-center">
        <svg className="h-32 w-32 -rotate-90" viewBox="0 0 128 128" aria-hidden="true">
          <circle
            cx="64"
            cy="64"
            r={radius}
            fill="none"
            strokeWidth="10"
            className="stroke-slate-200 dark:stroke-slate-800"
          />
          <motion.circle
            cx="64"
            cy="64"
            r={radius}
            fill="none"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={prefersReduced ? { strokeDashoffset } : { strokeDashoffset: circumference }}
            animate={{ strokeDashoffset }}
            transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
            className={strokeClass}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100 tabular-nums">
            {clamped}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">of 100</span>
        </div>
      </div>
      <span className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-300">{label}</span>
    </div>
  );
}

export function TabAtsBreakdown({
  originalAts,
  tailoredAts,
  isRecalculating = false,
  onNavigateTab,
}: TabAtsBreakdownProps) {
  const [keywordFilter, setKeywordFilter] = useState<'all' | 'matched' | 'missing'>('all');
  const [keywordQuery, setKeywordQuery] = useState('');

  const delta = tailoredAts.totalScore - originalAts.totalScore;

  const filteredMatched = useMemo(() => {
    const q = keywordQuery.trim().toLowerCase();
    return tailoredAts.matchedKeywords.filter((k) => !q || k.toLowerCase().includes(q));
  }, [tailoredAts.matchedKeywords, keywordQuery]);

  const filteredMissing = useMemo(() => {
    const q = keywordQuery.trim().toLowerCase();
    return tailoredAts.missingKeywords.filter((k) => !q || k.toLowerCase().includes(q));
  }, [tailoredAts.missingKeywords, keywordQuery]);

  return (
    <div className="space-y-8">
      {/* Top Comparison Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7">
          <TiltCard maxTilt={3}>
            <SquircleShift active className="h-full p-6 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-indigo-700 dark:text-indigo-400">
                    Estimated ATS Compatibility Score
                  </p>
                  <h2 className="mt-1 font-display text-xl font-semibold text-slate-900 dark:text-slate-100">
                    Before vs. After Tailoring
                  </h2>
                </div>
                <div className="text-right tabular-nums">
                  <div className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                    <TrendUp size={16} weight="bold" aria-hidden="true" />
                    {delta >= 0 ? `+${delta} pts` : `${delta} pts`}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isRecalculating ? 'Updating with your edits...' : 'Deterministic re-score'}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-around gap-6 py-2">
                <ScoreGauge score={originalAts.totalScore} label="Original Resume" accent="slate" />
                <div className="flex flex-col items-center text-slate-400 dark:text-slate-600">
                  <ArrowRight size={24} weight="bold" aria-hidden="true" />
                  <span className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    Same engine
                  </span>
                </div>
                <ScoreGauge
                  score={tailoredAts.totalScore}
                  label="Current Tailored Resume"
                  accent="indigo"
                />
              </div>

              <div className="mt-5 flex items-start gap-2.5 border-t border-slate-200/80 dark:border-slate-800 pt-4 text-xs text-slate-600 dark:text-slate-400">
                <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-slate-500" />
                <p>{tailoredAts.disclaimer}</p>
              </div>
            </SquircleShift>
          </TiltCard>
        </div>

        {/* Summary KPIs & Quick Next Steps */}
        <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="space-y-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Keyword & Evidence Summary
            </h3>
            <div className="grid grid-cols-2 gap-4 border-y border-slate-200 dark:border-slate-800 py-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Matched JD Keywords</p>
                <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {tailoredAts.matchedKeywords.length}
                  <span className="text-sm font-normal text-slate-500">
                    /{tailoredAts.totalJdKeywords}
                  </span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Unverified / Missing</p>
                <p className="mt-1 font-mono text-2xl font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                  {tailoredAts.missingKeywords.length}
                </p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Unverified job description skills are intentionally kept out of your resume so every bullet remains truthful in technical interviews.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigateTab('diff')}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-700 dark:bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-800 dark:hover:bg-indigo-500 transition-colors whitespace-nowrap"
            >
              Review Diff & Edits
              <ArrowRight size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('roadmap')}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Close Skill Gaps
            </button>
          </div>
        </div>
      </div>

      {/* Five-Component Deterministic Breakdown */}
      <section aria-labelledby="five-component-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3
            id="five-component-heading"
            className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
          >
            Five-Component ATS Scoring Breakdown
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Total weighted scale: 100 points
          </span>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          {tailoredAts.components.map((comp) => {
            const origComp = originalAts.components.find((c) => c.key === comp.key);
            const origVal = origComp?.score ?? 0;
            const compDelta = comp.score - origVal;
            const pct = Math.round((comp.score / comp.maxScore) * 100);

            return (
              <div key={comp.key} className="p-5 sm:p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {comp.label}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{comp.explanation}</p>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-sm tabular-nums shrink-0">
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Before: {origVal}/{comp.maxScore}
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      After: {comp.score}/{comp.maxScore}
                    </span>
                    {compDelta !== 0 && (
                      <span
                        className={
                          compDelta > 0
                            ? 'text-xs font-semibold text-emerald-700 dark:text-emerald-400'
                            : 'text-xs font-semibold text-amber-700 dark:text-amber-400'
                        }
                      >
                        {compDelta > 0 ? `+${compDelta}` : compDelta}
                      </span>
                    )}
                  </div>
                </div>

                <div
                  className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
                  role="progressbar"
                  aria-valuenow={comp.score}
                  aria-valuemin={0}
                  aria-valuemax={comp.maxScore}
                  aria-label={`${comp.label} score`}
                >
                  <div
                    className="h-full rounded-full bg-indigo-700 dark:bg-indigo-500 transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {comp.details.length > 0 && (
                  <ul className="space-y-1 pt-1 text-xs text-slate-600 dark:text-slate-400">
                    {comp.details.map((detail, i) => (
                      <li key={i}>• {detail}</li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Matched & Missing Keyword Audit */}
      <section
        aria-labelledby="keyword-audit-heading"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3
              id="keyword-audit-heading"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Job Description Keyword Audit
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Verified deterministic matches vs. skills not evidenced in your resume
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <MagnifyingGlass
                size={15}
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={keywordQuery}
                onChange={(e) => setKeywordQuery(e.target.value)}
                placeholder="Filter keywords..."
                aria-label="Filter keywords"
                className="w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
              {(['all', 'matched', 'missing'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setKeywordFilter(mode)}
                  className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                    keywordFilter === mode
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {(keywordFilter === 'all' || keywordFilter === 'matched') && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                <CheckCircle size={18} weight="fill" aria-hidden="true" />
                <span>Matched Keywords ({filteredMatched.length})</span>
              </div>
              {filteredMatched.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {filteredMatched.map((kw) => (
                    <span
                      key={kw}
                      className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 text-xs font-medium text-emerald-900 dark:text-emerald-200"
                    >
                      <CheckCircle size={13} weight="bold" aria-hidden="true" className="text-emerald-600 dark:text-emerald-400" />
                      {kw}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">No matched keywords match your filter.</p>
              )}
            </div>
          )}

          {(keywordFilter === 'all' || keywordFilter === 'missing') && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-800 dark:text-amber-300">
                <Warning size={18} weight="fill" aria-hidden="true" />
                <span>Missing / Unverified Keywords ({filteredMissing.length})</span>
              </div>
              {filteredMissing.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {filteredMissing.map((kw) => (
                    <span
                      key={kw}
                      className="inline-flex items-center gap-1.5 rounded-md border border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1 text-xs font-medium text-amber-900 dark:text-amber-200"
                    >
                      <Warning size={13} weight="bold" aria-hidden="true" className="text-amber-600 dark:text-amber-400" />
                      {kw}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No missing keywords match your filter.
                </p>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
