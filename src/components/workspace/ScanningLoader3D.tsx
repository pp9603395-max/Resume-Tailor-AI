import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CheckCircle, CircleNotch, X } from '@phosphor-icons/react';
import { ErrorBoundary } from '../ui/ErrorBoundary.tsx';

interface ScanningLoader3DProps {
  roleTitle?: string;
  companyName?: string;
  onCancel: () => void;
}

const PROCESSING_STAGES = [
  'Parsing resume',
  'Matching JD keywords',
  'Optimizing bullets',
];

/**
 * 3D perspective animated document card with a live elapsed timer and stage progress
 * displayed while POST /api/tailor runs.
 */
export function ScanningLoader3D({ roleTitle, companyName, onCancel }: ScanningLoader3DProps) {
  const prefersReduced = useReducedMotion();
  const [stageIndex, setStageIndex] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    const startMs = Date.now();
    const timer = window.setInterval(() => {
      const secs = Math.floor((Date.now() - startMs) / 1000);
      setElapsedSeconds(secs);
      if (secs >= 4) {
        setStageIndex(2);
      } else if (secs >= 2) {
        setStageIndex(1);
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 md:p-10"
    >
      <div className="grid grid-cols-1 gap-8 lg:gap-10 lg:grid-cols-12 items-center">
        {/* 3D Animated Document Card wrapped in ErrorBoundary with CSS gradient fallback */}
        <div className="lg:col-span-5 flex justify-center" style={{ perspective: 1000 }}>
          <ErrorBoundary
            fallback={
              <div className="flex h-64 w-64 sm:w-72 flex-col justify-center rounded-xl border border-indigo-200 dark:border-indigo-900 bg-gradient-to-br from-indigo-50 via-white to-emerald-50 dark:from-slate-900 dark:via-slate-950 dark:to-indigo-950/60 p-6 text-center shadow-sm">
                <CircleNotch
                  size={28}
                  aria-hidden="true"
                  className="mx-auto animate-spin text-indigo-700 dark:text-indigo-400"
                />
                <p className="mt-3 text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                  Analyzing &amp; tailoring... {elapsedSeconds}s
                </p>
              </div>
            }
          >
            <motion.div
              animate={
                prefersReduced
                  ? undefined
                  : {
                      rotateY: [-9, 9, -9],
                      rotateX: [4, -3, 4],
                    }
              }
              transition={{
                duration: 5.5,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className="relative w-64 sm:w-72 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-5 shadow-lg"
              style={{ transformStyle: 'preserve-3d' }}
            >
              {/* Simulated document structure lines */}
              <div className="space-y-3">
                <div className="h-3.5 w-32 rounded bg-slate-300 dark:bg-slate-700" />
                <div className="h-2 w-48 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="my-3 h-px w-full bg-slate-200 dark:bg-slate-800" />
                <div className="h-2.5 w-24 rounded bg-indigo-500/40" />
                <div className="space-y-1.5">
                  <div className="h-2 w-full rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-2 w-11/12 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-2 w-4/5 rounded bg-slate-200 dark:bg-slate-800" />
                </div>
                <div className="pt-2 h-2.5 w-28 rounded bg-emerald-500/40" />
                <div className="space-y-1.5">
                  <div className="h-2 w-full rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-2 w-10/12 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-2 w-9/12 rounded bg-slate-200 dark:bg-slate-800" />
                </div>
                <div className="pt-2 h-2.5 w-20 rounded bg-slate-300 dark:bg-slate-700" />
                <div className="space-y-1.5">
                  <div className="h-2 w-11/12 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-2 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                </div>
              </div>

              {/* Glowing scanning beam */}
              {!prefersReduced && (
                <motion.div
                  aria-hidden="true"
                  initial={{ top: '6%' }}
                  animate={{ top: ['6%', '88%', '6%'] }}
                  transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                  className="pointer-events-none absolute left-0 right-0 h-12"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(79,70,229,0) 0%, rgba(79,70,229,0.22) 50%, rgba(79,70,229,0) 100%)',
                  }}
                >
                  <div className="mt-6 h-0.5 w-full bg-indigo-600 dark:bg-indigo-400 shadow-[0_0_12px_rgba(79,70,229,0.75)]" />
                </motion.div>
              )}
            </motion.div>
          </ErrorBoundary>
        </div>

        {/* Live elapsed timer, stage progress & cancel action */}
        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                Analyzing &amp; tailoring... {elapsedSeconds}s
              </h3>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {roleTitle || companyName
                ? `Optimizing for ${roleTitle || 'target role'}${companyName ? ` at ${companyName}` : ''} with deterministic ATS verification.`
                : 'Comparing your source resume against the target job description without fabricating skills or metrics.'}
            </p>
          </div>

          <ol className="space-y-3">
            {PROCESSING_STAGES.map((label, idx) => {
              const done = idx < stageIndex;
              const active = idx === stageIndex;
              return (
                <li key={label} className="flex items-center gap-3 text-sm">
                  {done ? (
                    <CheckCircle
                      size={18}
                      weight="fill"
                      aria-hidden="true"
                      className="shrink-0 text-emerald-600 dark:text-emerald-400"
                    />
                  ) : active ? (
                    <CircleNotch
                      size={18}
                      aria-hidden="true"
                      className="shrink-0 animate-spin text-indigo-600 dark:text-indigo-400"
                    />
                  ) : (
                    <span
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 rounded-full border border-slate-300 dark:border-slate-700"
                    />
                  )}
                  <span
                    className={
                      done || active
                        ? 'font-medium text-slate-900 dark:text-slate-100'
                        : 'text-slate-500 dark:text-slate-500'
                    }
                  >
                    {label}
                  </span>
                </li>
              );
            })}
          </ol>

          <div className="pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <X size={16} aria-hidden="true" />
              Cancel Tailoring
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
