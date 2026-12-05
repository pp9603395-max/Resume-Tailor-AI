import { useEffect, useMemo, useState } from 'react';
import {
  ArrowsClockwise,
  BookOpen,
  Check,
  CheckCircle,
  CircleNotch,
  Clock,
  Code,
  Info,
  Path,
  Warning,
  WarningCircle,
} from '@phosphor-icons/react';
import type {
  CareerLevel,
  LearningProgressEntry,
  LearningStatus,
  RoleRoadmap,
  SkillGapRecommendation,
} from '../../types/resume.ts';
import { slugifySkillKey } from '../../lib/firestoreStore.ts';
import { TiltCard } from '../ui/TiltCard.tsx';

interface TabSkillRoadmapProps {
  skillGaps: SkillGapRecommendation[];
  roleRoadmap?: RoleRoadmap;
  roleTitle?: string;
  careerLevel: CareerLevel;
  progressMap: Record<string, LearningProgressEntry>;
  onUpdateStatus: (skill: SkillGapRecommendation, status: LearningStatus) => void;
  roadmapChecklist: Record<string, boolean>;
  onToggleRoadmapItem: (itemKey: string) => void;
  isAuthenticated: boolean;
  isLoading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
}

const STATUS_OPTIONS: Array<{ value: LearningStatus; label: string }> = [
  { value: 'not_started', label: 'Not Started' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'completed', label: 'Completed' },
];

const PHASE_BADGE_LABEL: Record<string, string> = {
  foundations: 'Phase 01 · Foundations',
  'tech-stack': 'Phase 02 · Tech Stack',
  'projects-impact': 'Phase 03 · Portfolio & Impact',
  readiness: 'Phase 04 · Readiness',
};

export function makeRoadmapItemKey(
  careerLevel: CareerLevel,
  targetRole: string,
  phaseKey: string,
  itemId: string
): string {
  const roleSlug = slugifySkillKey(targetRole || 'target-role');
  const itemSlug = slugifySkillKey(itemId);
  return `${careerLevel}::${roleSlug}::${phaseKey}::${itemSlug}`;
}

export function TabSkillRoadmap({
  skillGaps,
  roleRoadmap,
  roleTitle,
  careerLevel,
  progressMap,
  onUpdateStatus,
  roadmapChecklist,
  onToggleRoadmapItem,
  isAuthenticated,
  isLoading = false,
  errorMessage = null,
  onRetry,
}: TabSkillRoadmapProps) {
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'must-have' | 'nice-to-have'>('all');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!isLoading) {
      setElapsedSeconds(0);
      return;
    }
    const startMs = Date.now();
    const timer = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startMs) / 1000));
    }, 500);
    return () => window.clearInterval(timer);
  }, [isLoading]);

  const getStatus = (skillName: string): LearningStatus => {
    const key = slugifySkillKey(skillName);
    return progressMap[key]?.status ?? 'not_started';
  };

  const stats = useMemo(() => {
    const total = skillGaps.length;
    const completed = skillGaps.filter((s) => getStatus(s.skillName) === 'completed').length;
    const inProgress = skillGaps.filter((s) => getStatus(s.skillName) === 'in_progress').length;
    return {
      total,
      completed,
      inProgress,
      pct: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  }, [skillGaps, progressMap]);

  const roadmapStats = useMemo(() => {
    if (!roleRoadmap) return { total: 0, checked: 0, pct: 0 };
    const effectiveRole = roleRoadmap.targetRole || roleTitle || 'target-role';
    let total = 0;
    let checked = 0;
    for (const phase of roleRoadmap.phases) {
      for (const item of phase.items) {
        total += 1;
        const key = makeRoadmapItemKey(careerLevel, effectiveRole, phase.phaseKey, item.id);
        if (roadmapChecklist[key]) {
          checked += 1;
        }
      }
    }
    return {
      total,
      checked,
      pct: total > 0 ? Math.round((checked / total) * 100) : 0,
    };
  }, [roleRoadmap, roleTitle, careerLevel, roadmapChecklist]);

  const mustHaves = useMemo(
    () =>
      skillGaps.filter(
        (g) => g.priority === 'must-have' && (priorityFilter === 'all' || priorityFilter === 'must-have')
      ),
    [skillGaps, priorityFilter]
  );

  const niceToHaves = useMemo(
    () =>
      skillGaps.filter(
        (g) => g.priority === 'nice-to-have' && (priorityFilter === 'all' || priorityFilter === 'nice-to-have')
      ),
    [skillGaps, priorityFilter]
  );

  const renderCard = (gap: SkillGapRecommendation) => {
    const status = getStatus(gap.skillName);

    return (
      <TiltCard key={gap.skillName} maxTilt={3}>
        <div className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h4 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  {gap.skillName}
                </h4>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span
                    className={
                      gap.priority === 'must-have'
                        ? 'font-semibold text-amber-700 dark:text-amber-400'
                        : 'font-medium text-indigo-700 dark:text-indigo-400'
                    }
                  >
                    {gap.priority === 'must-have' ? 'Must-Have Priority' : 'Nice-to-Have Priority'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock size={13} aria-hidden="true" />
                    Est. {gap.estimatedLearningTime}
                  </span>
                </div>
              </div>

              {/* Three-state progress control */}
              <div
                role="group"
                aria-label={`Progress for ${gap.skillName}`}
                className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5"
              >
                {STATUS_OPTIONS.map((opt) => {
                  const active = status === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onUpdateStatus(gap, opt.value)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        active
                          ? opt.value === 'completed'
                            ? 'bg-emerald-700 text-white'
                            : opt.value === 'in_progress'
                              ? 'bg-indigo-700 text-white'
                              : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Why it matters for this role
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {gap.whyItMatters}
                </p>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Current evidence in your resume
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {gap.currentEvidence}
                </p>
              </div>
            </div>

            {/* Suggested learning sequence */}
            <div className="border-t border-slate-100 dark:border-slate-800 pt-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                <BookOpen size={14} aria-hidden="true" className="text-indigo-700 dark:text-indigo-400" />
                Suggested Learning Sequence
              </div>
              <ol className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                {gap.learningSequence.map((step, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="font-mono text-[11px] font-semibold text-slate-400 tabular-nums">
                      {i + 1}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Resume-worthy mini-project idea */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 p-4">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
              <Code size={15} aria-hidden="true" className="text-emerald-700 dark:text-emerald-400" />
              Resume-Worthy Mini-Project ({careerLevel})
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {gap.miniProjectIdea}
            </p>
          </div>
        </div>
      </TiltCard>
    );
  };

  if (isLoading && !roleRoadmap && skillGaps.length === 0) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-10 text-center space-y-4"
      >
        <CircleNotch
          size={30}
          aria-hidden="true"
          className="mx-auto animate-spin text-indigo-700 dark:text-indigo-400"
        />
        <div className="space-y-1.5">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            Building your 4-phase role roadmap &amp; skill-gap plan... {elapsedSeconds}s
          </h2>
          <p className="mx-auto max-w-lg text-sm text-slate-600 dark:text-slate-400">
            Mapping core prerequisites, JD tech stack, portfolio milestones, and interview readiness for{' '}
            <span className="capitalize font-medium text-slate-800 dark:text-slate-200">
              {careerLevel}
            </span>{' '}
            candidates.
          </p>
        </div>
      </div>
    );
  }

  if (errorMessage && !roleRoadmap && skillGaps.length === 0) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 p-6 sm:p-8 space-y-4"
      >
        <div className="flex items-start gap-3">
          <WarningCircle
            size={22}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-400"
          />
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Could not load your 4-Phase Role Roadmap
            </h2>
            <p className="text-sm text-slate-700 dark:text-slate-300">{errorMessage}</p>
          </div>
        </div>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 dark:bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 dark:hover:bg-indigo-500 transition-colors"
          >
            <ArrowsClockwise size={14} aria-hidden="true" />
            Retry Roadmap Generation
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Section 1: 4-Phase Role-Specific Learning & Execution Roadmap */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Path size={20} weight="duotone" aria-hidden="true" className="text-indigo-700 dark:text-indigo-400" />
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                4-Phase Role Roadmap · {roleRoadmap?.targetRole || roleTitle || 'Target Role'}
              </h2>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Structured for <span className="capitalize font-medium text-slate-700 dark:text-slate-300">{careerLevel}</span> candidates
              {roleRoadmap?.totalEstimatedTimeline ? ` · Est. Total Timeline: ${roleRoadmap.totalEstimatedTimeline}` : ''}
            </p>
            {roleRoadmap?.careerStageFocus && (
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 pt-0.5">
                {roleRoadmap.careerStageFocus}
              </p>
            )}
          </div>

          {roleRoadmap && (
            <div className="shrink-0 text-left sm:text-right tabular-nums">
              <p className="font-mono text-xl font-bold text-indigo-700 dark:text-indigo-400">
                {roadmapStats.pct}%
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {roadmapStats.checked} of {roadmapStats.total} milestones checked
              </p>
            </div>
          )}
        </div>

        {roleRoadmap ? (
          <>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-indigo-700 dark:bg-indigo-500 transition-all duration-300"
                style={{ width: `${roadmapStats.pct}%` }}
              />
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {roleRoadmap.phases.map((phase) => {
                const effectiveRole = roleRoadmap.targetRole || roleTitle || 'target-role';
                const phaseCheckedCount = phase.items.filter((item) => {
                  const key = makeRoadmapItemKey(careerLevel, effectiveRole, phase.phaseKey, item.id);
                  return Boolean(roadmapChecklist[key]);
                }).length;

                return (
                  <div
                    key={phase.phaseKey}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 p-5 space-y-4"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-400">
                          {PHASE_BADGE_LABEL[phase.phaseKey] || `Phase 0${phase.phaseNumber}`}
                        </span>
                        <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Clock size={12} aria-hidden="true" />
                            {phase.estimatedTimeline}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            {phaseCheckedCount}/{phase.items.length} done
                          </span>
                        </div>
                      </div>

                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                        {phase.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {phase.goal}
                      </p>
                    </div>

                    <ul className="space-y-2.5 border-t border-slate-200/80 dark:border-slate-800 pt-3.5">
                      {phase.items.map((item) => {
                        const itemKey = makeRoadmapItemKey(
                          careerLevel,
                          effectiveRole,
                          phase.phaseKey,
                          item.id
                        );
                        const checked = Boolean(roadmapChecklist[itemKey]);

                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={checked}
                              onClick={() => onToggleRoadmapItem(itemKey)}
                              className={`w-full flex items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                                checked
                                  ? 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/50 dark:bg-emerald-950/25'
                                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-300 dark:hover:border-indigo-700'
                              }`}
                            >
                              <span
                                aria-hidden="true"
                                className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                                  checked
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-950'
                                }`}
                              >
                                {checked && <Check size={11} weight="bold" />}
                              </span>

                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-baseline justify-between gap-2">
                                  <span
                                    className={`text-xs font-semibold ${
                                      checked
                                        ? 'text-emerald-900 dark:text-emerald-200 line-through'
                                        : 'text-slate-900 dark:text-slate-100'
                                    }`}
                                  >
                                    {item.title}
                                  </span>
                                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                                    {item.estimatedTime}
                                  </span>
                                </div>
                                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                                  {item.description}
                                </p>
                                {item.deliverable && (
                                  <p className="text-[11px] text-indigo-700 dark:text-indigo-400">
                                    Deliverable: {item.deliverable}
                                  </p>
                                )}
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 text-xs text-slate-600 dark:text-slate-400">
            <p>
              No 4-Phase Role Roadmap has been generated for this session yet. Generate a tailored 4-phase learning plan for {roleTitle || 'this role'} now.
            </p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-700 dark:bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-800 dark:hover:bg-indigo-500 transition-colors whitespace-nowrap"
              >
                <ArrowsClockwise size={14} aria-hidden="true" />
                Generate 4-Phase Roadmap
              </button>
            )}
          </div>
        )}
      </section>

      {/* Section 2: Missing JD Skill Gaps & Study Tracker */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Missing JD Skill Gaps &amp; Mini-Projects
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Tailored for {careerLevel} career goals ·{' '}
              {isAuthenticated
                ? 'Synced to cloud & local storage'
                : 'Saved locally (sign in to sync across devices)'}
            </p>
          </div>

          <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1 self-start">
            {(['all', 'must-have', 'nice-to-have'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setPriorityFilter(f)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  priorityFilter === f
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {f === 'all' ? 'All Gaps' : f === 'must-have' ? 'Must-Have' : 'Nice-to-Have'}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Skill-Gap Study Progress: {stats.completed} completed · {stats.inProgress} in progress · {stats.total} total gaps
            </span>
            <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-400">
              {stats.pct}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-300"
              style={{ width: `${stats.pct}%` }}
            />
          </div>
        </div>

        <div className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Info size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
          <p>
            Marking a skill or roadmap milestone as Completed tracks your personal study checklist only — it does not automatically add unverified skills to your resume until you build real project evidence.
          </p>
        </div>
      </div>

      {skillGaps.length === 0 ? (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-8 text-center">
          <CheckCircle
            size={32}
            weight="duotone"
            aria-hidden="true"
            className="mx-auto text-emerald-600 dark:text-emerald-400"
          />
          <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Strong skill alignment detected
          </h3>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            No major missing technical requirements were flagged for this target job description.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {mustHaves.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <Warning size={18} weight="fill" aria-hidden="true" className="text-amber-600 dark:text-amber-400" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  A. Must-Have Skills ({mustHaves.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {mustHaves.map(renderCard)}
              </div>
            </section>
          )}

          {niceToHaves.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <BookOpen size={18} weight="duotone" aria-hidden="true" className="text-indigo-700 dark:text-indigo-400" />
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  B. Nice-to-Have Skills ({niceToHaves.length})
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {niceToHaves.map(renderCard)}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
