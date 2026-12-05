import {
  ArrowRight,
  Briefcase,
  ChartBar,
  FilePdf,
  GitDiff,
  GraduationCap,
  Path,
  ShieldCheck,
  UserCircle,
} from '@phosphor-icons/react';
import type { CareerLevel } from '../../types/resume.ts';
import { SAMPLE_WORKFLOWS } from '../../lib/sampleData.ts';
import { HeroVisualWrapper } from '../three/HeroVisualWrapper.tsx';
import { SquircleShift } from '../ui/SquircleShift.tsx';
import { TiltCard } from '../ui/TiltCard.tsx';

interface LandingViewProps {
  theme: 'light' | 'dark';
  onStartWorkspace: () => void;
  onStartWithSample: (level: CareerLevel) => void;
}

export function LandingView({
  theme,
  onStartWorkspace,
  onStartWithSample,
}: LandingViewProps) {
  return (
    <div className="space-y-24 pb-20">
      {/* Hero Split */}
      <section className="pt-10 md:pt-16">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
            <p className="text-sm font-medium text-indigo-700 dark:text-indigo-400">
              Transparent ATS Scoring · Truthful X-Y-Z Editing · Zero Skill Fabrication
            </p>
            <h1 className="font-display text-4xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08] text-balance">
              Tailor your resume to every role without inventing a single fact.
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
              Upload a text-based PDF or DOCX resume, inspect what an Applicant Tracking System actually parses, compare deterministic five-component ATS scores before and after optimization, approve edits line by line, and export clean text-selectable PDF or DOCX documents.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onStartWorkspace}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 dark:bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-800 dark:hover:bg-indigo-500 transition-colors whitespace-nowrap"
              >
                Open Resume Workspace
                <ArrowRight size={16} weight="bold" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onStartWithSample('fresher')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-3 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                Try Synthetic Demo Workflow
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={15} weight="duotone" aria-hidden="true" className="text-emerald-700 dark:text-emerald-400" />
                Unverified JD skills go to your Learning Roadmap, never your resume
              </span>
              <span aria-hidden="true">·</span>
              <span>Real PDF &amp; DOCX exports</span>
            </div>
          </div>

          <div className="lg:col-span-5 min-h-[340px] lg:min-h-[430px]">
            <HeroVisualWrapper theme={theme} />
          </div>
        </div>
      </section>

      {/* Full-Width 3-Column Career-Level Strip */}
      <section aria-labelledby="career-tracks-heading" className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="career-tracks-heading"
              className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white"
            >
              Adaptive workflows for three career stages
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Launch directly with one-click synthetic sample resumes and job descriptions to test the full pipeline end-to-end.
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Demonstration samples clearly labeled
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {(
            [
              { level: 'student' as const, icon: GraduationCap },
              { level: 'fresher' as const, icon: UserCircle },
              { level: 'experienced' as const, icon: Briefcase },
            ] as const
          ).map(({ level, icon: Icon }) => {
            const sample = SAMPLE_WORKFLOWS[level];
            return (
              <TiltCard key={level} maxTilt={3.5}>
                <SquircleShift className="flex h-full flex-col justify-between p-6">
                  <div className="space-y-3">
                    <Icon
                      size={24}
                      weight="duotone"
                      aria-hidden="true"
                      className="text-indigo-700 dark:text-indigo-400"
                    />
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                      {sample.label}
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {sample.summaryLine}
                    </p>
                    <p className="pt-1 font-mono text-xs text-slate-500 dark:text-slate-400">
                      {sample.sectionOrderLabel}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-slate-200/80 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => onStartWithSample(level)}
                      className="inline-flex w-full items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3.5 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
                    >
                      <span className="truncate">{sample.buttonLabel}</span>
                      <ArrowRight size={14} aria-hidden="true" className="shrink-0 ml-2" />
                    </button>
                  </div>
                </SquircleShift>
              </TiltCard>
            );
          })}
        </div>
      </section>

      {/* Asymmetric Bento Grid — Core Engineering Pillars */}
      <section id="methodology" aria-labelledby="methodology-heading" className="space-y-6">
        <div className="max-w-2xl space-y-2">
          <h2
            id="methodology-heading"
            className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white"
          >
            Built for recruiter legibility and honest technical interviews
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Every score is computed deterministically outside the language model, and every exported document reflects only the edits you approve.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <SquircleShift className="lg:col-span-7 p-7 space-y-4">
            <ChartBar
              size={24}
              weight="duotone"
              aria-hidden="true"
              className="text-indigo-700 dark:text-indigo-400"
            />
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              01. Independent Five-Component ATS Scoring Engine
            </h3>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Original and tailored resumes are evaluated by the exact same deterministic 100-point rubric: Keyword Match (40 pts), Skills Alignment across sections (20 pts), Career-Level Experience &amp; Project Relevance (20 pts), Presentation &amp; Formatting (10 pts), and Qualifications Match (10 pts).
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 font-mono text-xs tabular-nums">
              {[
                ['Keywords', '40 pts'],
                ['Skills', '20 pts'],
                ['Relevance', '20 pts'],
                ['Format', '10 pts'],
                ['Quals', '10 pts'],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2"
                >
                  <div className="text-slate-500 dark:text-slate-400">{k}</div>
                  <div className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100">{v}</div>
                </div>
              ))}
            </div>
          </SquircleShift>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-4">
            <GitDiff
              size={24}
              weight="duotone"
              aria-hidden="true"
              className="text-emerald-700 dark:text-emerald-400"
            />
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              02. Side-by-Side Diff with X-Y-Z Approval
            </h3>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Inspect word-level changes for your summary, work bullets, and projects. Accept, keep original, or inline-edit every single line while reviewing actionable X-Y-Z impact coaching.
            </p>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 space-y-4">
            <FilePdf
              size={24}
              weight="duotone"
              aria-hidden="true"
              className="text-indigo-700 dark:text-indigo-400"
            />
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              03. 6-Second Recruiter Scan &amp; Text-Selectable Exports
            </h3>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Preview your approved resume in a strictly 2D single-column ATS sheet with a top-third recruiter scan overlay, then download real text-selectable PDFs or editable DOCX files.
            </p>
          </div>

          <SquircleShift className="lg:col-span-7 p-7 space-y-4">
            <Path
              size={24}
              weight="duotone"
              aria-hidden="true"
              className="text-amber-700 dark:text-amber-400"
            />
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              04. Missing-Skill Learning Roadmap, Cover Letter &amp; Interview Prep
            </h3>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Turn missing job requirements into Must-Have and Nice-to-Have learning plans with career-level mini-project ideas and persistent progress tracking—plus grounded cover letters, LinkedIn copy, and 5–7 tailored interview questions.
            </p>
          </SquircleShift>
        </div>
      </section>
    </div>
  );
}
