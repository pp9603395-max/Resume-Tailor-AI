import { useEffect, useMemo, useState } from 'react';
import {
  ArrowsClockwise,
  Briefcase,
  CaretDown,
  CaretUp,
  ChatsCircle,
  Check,
  CheckCircle,
  CircleNotch,
  Copy,
  EnvelopeSimple,
  Lightbulb,
  LinkedinLogo,
  PaperPlaneTilt,
  Sparkle,
  WarningCircle,
  XCircle,
} from '@phosphor-icons/react';
import type {
  CareerLevel,
  InterviewQuestion,
  StarEvaluationResult,
  TailorAiOutput,
} from '../../types/resume.ts';
import { safeFetchJson } from '../../lib/http.ts';

interface TabCareerPrepProps {
  tailored: TailorAiOutput;
  companyName: string;
  roleTitle: string;
  resumeText: string;
  jobDescription: string;
  careerLevel: CareerLevel;
  isLoading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
}

type CanonicalInterviewCategory =
  | 'resume-deep-dive'
  | 'technical-core'
  | 'behavioral-star'
  | 'hr-career-stage';

const CANONICAL_CATEGORIES: Array<{ id: CanonicalInterviewCategory; label: string }> = [
  { id: 'resume-deep-dive', label: 'Resume & Project Deep-Dive' },
  { id: 'technical-core', label: 'Technical / Role Core' },
  { id: 'behavioral-star', label: 'Behavioral (STAR)' },
  { id: 'hr-career-stage', label: 'HR & Career-Stage' },
];

const CATEGORY_LABEL_MAP: Record<CanonicalInterviewCategory, string> = {
  'resume-deep-dive': 'Resume & Project Deep-Dive',
  'technical-core': 'Technical / Role Core',
  'behavioral-star': 'Behavioral (STAR)',
  'hr-career-stage': 'HR & Career-Stage',
};

function normalizeQuestionCategory(cat: InterviewQuestion['category']): CanonicalInterviewCategory {
  if (cat === 'resume-deep-dive' || cat === 'project' || cat === 'experience') {
    return 'resume-deep-dive';
  }
  if (cat === 'technical-core' || cat === 'technical' || cat === 'skill-gap') {
    return 'technical-core';
  }
  if (cat === 'behavioral-star' || cat === 'behavioral') {
    return 'behavioral-star';
  }
  return 'hr-career-stage';
}

const STAR_KEYS: Array<{ key: keyof StarEvaluationResult['starCheck']; label: string }> = [
  { key: 'situation', label: 'Situation' },
  { key: 'task', label: 'Task' },
  { key: 'action', label: 'Action' },
  { key: 'result', label: 'Result' },
];

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
    >
      {copied ? (
        <>
          <Check size={14} weight="bold" aria-hidden="true" className="text-emerald-600 dark:text-emerald-400" />
          Copied
        </>
      ) : (
        <>
          <Copy size={14} aria-hidden="true" />
          {label}
        </>
      )}
    </button>
  );
}

/**
 * Fallback direct-tone condenser only used for older saved records that predate outreachDirect.
 */
function buildDirectFallback(formalBody: string, formalDm: string) {
  const sentences = formalBody
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const directBody = sentences.slice(0, 4).join(' ');
  const directDm = formalDm.length > 360 ? `${formalDm.slice(0, 357).trim()}...` : formalDm;
  return { directBody: directBody || formalBody, directDm };
}

export function TabCareerPrep({
  tailored,
  companyName,
  roleTitle,
  resumeText,
  jobDescription,
  careerLevel,
  isLoading = false,
  errorMessage = null,
  onRetry,
}: TabCareerPrepProps) {
  const [coverLetterDraft, setCoverLetterDraft] = useState(tailored.coverLetter);
  const [outreachTone, setOutreachTone] = useState<'formal' | 'direct'>('formal');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CanonicalInterviewCategory>('all');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (tailored.interviewQuestions[0]) {
      initial[tailored.interviewQuestions[0].id] = true;
    }
    return initial;
  });
  const [hintsOpenIds, setHintsOpenIds] = useState<Record<string, boolean>>({});

  // Interactive STAR Interview Practice state per question ID
  const [practiceOpenIds, setPracticeOpenIds] = useState<Record<string, boolean>>({});
  const [practiceDrafts, setPracticeDrafts] = useState<Record<string, string>>({});
  const [evaluatingId, setEvaluatingId] = useState<string | null>(null);
  const [evalErrors, setEvalErrors] = useState<Record<string, string>>({});
  const [evalResults, setEvalResults] = useState<Record<string, StarEvaluationResult>>({});

  useEffect(() => {
    setCoverLetterDraft(tailored.coverLetter);
  }, [tailored.coverLetter]);

  useEffect(() => {
    if (tailored.interviewQuestions.length > 0 && Object.keys(expandedIds).length === 0) {
      setExpandedIds({ [tailored.interviewQuestions[0].id]: true });
    }
  }, [tailored.interviewQuestions, expandedIds]);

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

  const categoryCounts = useMemo(() => {
    const counts: Record<CanonicalInterviewCategory, number> = {
      'resume-deep-dive': 0,
      'technical-core': 0,
      'behavioral-star': 0,
      'hr-career-stage': 0,
    };
    for (const q of tailored.interviewQuestions) {
      counts[normalizeQuestionCategory(q.category)] += 1;
    }
    return counts;
  }, [tailored.interviewQuestions]);

  const filteredQuestions = useMemo(() => {
    if (categoryFilter === 'all') return tailored.interviewQuestions;
    return tailored.interviewQuestions.filter(
      (q) => normalizeQuestionCategory(q.category) === categoryFilter
    );
  }, [tailored.interviewQuestions, categoryFilter]);

  const activeOutreach = useMemo(() => {
    if (!tailored.coldEmail && !tailored.referralDm) return null;
    const formalEmail = tailored.coldEmail ?? {
      subject: `${roleTitle || 'Role'} Application`,
      body: '',
    };
    const formalDm = tailored.referralDm ?? '';

    if (outreachTone === 'formal') {
      return {
        emailSubject: formalEmail.subject,
        emailBody: formalEmail.body,
        referralDm: formalDm,
      };
    }

    if (tailored.outreachDirect) {
      return {
        emailSubject: tailored.outreachDirect.coldEmail.subject,
        emailBody: tailored.outreachDirect.coldEmail.body,
        referralDm: tailored.outreachDirect.referralDm,
      };
    }

    const fallback = buildDirectFallback(formalEmail.body, formalDm);
    return {
      emailSubject: formalEmail.subject,
      emailBody: fallback.directBody,
      referralDm: fallback.directDm,
    };
  }, [tailored.coldEmail, tailored.referralDm, tailored.outreachDirect, outreachTone, roleTitle]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleHints = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: true }));
    setHintsOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const togglePractice = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: true }));
    setPracticeOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleEvaluateAnswer = async (item: InterviewQuestion) => {
    if (evaluatingId !== null) return;
    const draft = (practiceDrafts[item.id] || '').trim();
    if (draft.length < 20) {
      setEvalErrors((prev) => ({
        ...prev,
        [item.id]: 'Write at least 20 characters so the evaluator can review your STAR structure.',
      }));
      return;
    }

    setEvaluatingId(item.id);
    setEvalErrors((prev) => ({ ...prev, [item.id]: '' }));

    try {
      const data = await safeFetchJson<StarEvaluationResult>('/api/evaluate-answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: item.question,
          category: item.category,
          userAnswer: draft,
          resumeText,
          jobDescription,
          careerLevel,
          roleTitle,
          companyName,
        }),
      });

      if (typeof data.score !== 'number' || !data.starCheck) {
        throw new Error('Could not evaluate answer right now.');
      }

      setEvalResults((prev) => ({
        ...prev,
        [item.id]: data,
      }));
    } catch (err) {
      setEvalErrors((prev) => ({
        ...prev,
        [item.id]: err instanceof Error ? err.message : 'Evaluation request failed.',
      }));
    } finally {
      setEvaluatingId(null);
    }
  };

  const hasCareerPrepData = Boolean(
    tailored.coverLetter || tailored.interviewQuestions.length > 0
  );

  if (isLoading && !hasCareerPrepData) {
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
            Generating cover letter, outreach &amp; 16–20 interview questions... {elapsedSeconds}s
          </h2>
          <p className="mx-auto max-w-lg text-sm text-slate-600 dark:text-slate-400">
            Drafting tailored outreach messages and role-specific interview prompts grounded strictly in your resume.
          </p>
        </div>
      </div>
    );
  }

  if (errorMessage && !hasCareerPrepData) {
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
              Could not generate Cover Letter &amp; Interview Prep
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
            Retry Career Prep
          </button>
        )}
      </div>
    );
  }

  if (!hasCareerPrepData && onRetry) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Cover letter, outreach scripts, and the 16–20 question interview bank have not been generated for this session yet.
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 dark:bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 dark:hover:bg-indigo-500 transition-colors"
        >
          <ArrowsClockwise size={14} aria-hidden="true" />
          Generate Career Prep &amp; Interview Bank
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* A. Tailored Cover Letter */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <EnvelopeSimple
              size={20}
              weight="duotone"
              aria-hidden="true"
              className="text-indigo-700 dark:text-indigo-400"
            />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Tailored Cover Letter
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Grounded strictly in your verified background
                {roleTitle ? ` · ${roleTitle}` : ''}
                {companyName ? ` at ${companyName}` : ''}
              </p>
            </div>
          </div>
          <CopyButton text={coverLetterDraft} label="Copy Cover Letter" />
        </div>

        <textarea
          rows={11}
          value={coverLetterDraft}
          onChange={(e) => setCoverLetterDraft(e.target.value)}
          aria-label="Tailored Cover Letter"
          className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed text-slate-800 dark:text-slate-200 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
      </section>

      {/* B. Recruiter Cold Email & LinkedIn Referral DM */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <PaperPlaneTilt
              size={20}
              weight="duotone"
              aria-hidden="true"
              className="text-indigo-700 dark:text-indigo-400"
            />
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Recruiter Cold Email &amp; LinkedIn Referral DM
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                References your top 2 verified achievements matched to the role
              </p>
            </div>
          </div>

          <div
            role="radiogroup"
            aria-label="Outreach tone"
            className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1 self-start sm:self-auto"
          >
            {(['formal', 'direct'] as const).map((tone) => (
              <button
                key={tone}
                type="button"
                role="radio"
                aria-checked={outreachTone === tone}
                onClick={() => setOutreachTone(tone)}
                className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors ${
                  outreachTone === tone
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {tone}
              </button>
            ))}
          </div>
        </div>

        {activeOutreach ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Recruiter Cold Email */}
            <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Recruiter / Hiring Manager Cold Email
                </h4>
                <div className="flex items-center gap-2">
                  <CopyButton text={activeOutreach.emailSubject} label="Copy Subject" />
                  <CopyButton
                    text={`Subject: ${activeOutreach.emailSubject}\n\n${activeOutreach.emailBody}`}
                    label="Copy Email"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs">
                <span className="font-semibold text-slate-500 dark:text-slate-400">Subject: </span>
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {activeOutreach.emailSubject}
                </span>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-sm leading-relaxed whitespace-pre-line text-slate-800 dark:text-slate-200">
                {activeOutreach.emailBody}
              </div>
            </div>

            {/* LinkedIn Referral DM */}
            <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 flex flex-col justify-between space-y-3">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    LinkedIn Referral DM
                  </h4>
                  <CopyButton text={activeOutreach.referralDm} label="Copy DM" />
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-sm leading-relaxed whitespace-pre-line text-slate-800 dark:text-slate-200">
                  {activeOutreach.referralDm}
                </div>
              </div>

              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {activeOutreach.referralDm.length} / 400 characters · {outreachTone === 'formal' ? 'Formal' : 'Direct'} tone
              </p>
            </div>
          </div>
        ) : (
          <p className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-xs text-slate-500 dark:text-slate-400">
            This saved version was created before Cold Email &amp; Referral DM generation was added. Re-run Tailoring in the intake studio to generate tailored outreach messages.
          </p>
        )}
      </section>

      {/* C. LinkedIn Headline & LinkedIn About */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <LinkedinLogo
                size={20}
                weight="duotone"
                aria-hidden="true"
                className="text-indigo-700 dark:text-indigo-400"
              />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                LinkedIn Headline
              </h3>
            </div>
            <CopyButton text={tailored.linkedinHeadline} label="Copy Headline" />
          </div>

          <p className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-sm font-medium leading-relaxed text-slate-900 dark:text-slate-100">
            {tailored.linkedinHeadline}
          </p>

          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {tailored.linkedinHeadline.length} / 220 LinkedIn headline characters
          </p>
        </section>

        <section className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Briefcase
                size={20}
                weight="duotone"
                aria-hidden="true"
                className="text-indigo-700 dark:text-indigo-400"
              />
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                LinkedIn About Summary
              </h3>
            </div>
            <CopyButton text={tailored.linkedinAbout} label="Copy About" />
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed whitespace-pre-line text-slate-800 dark:text-slate-200">
            {tailored.linkedinAbout}
          </div>
        </section>
      </div>

      {/* D. Interactive STAR Interview Preparation */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <ChatsCircle
              size={20}
              weight="duotone"
              aria-hidden="true"
              className="text-indigo-700 dark:text-indigo-400"
            />
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Role-Specific Interview Preparation ({tailored.interviewQuestions.length} Questions)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click Practice Answer on any question for AI-powered STAR evaluation grounded strictly in your real resume
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                categoryFilter === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              All ({tailored.interviewQuestions.length})
            </button>
            {CANONICAL_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                  categoryFilter === cat.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {cat.label} ({categoryCounts[cat.id]})
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800">
          {filteredQuestions.map((item, idx) => {
            const open = Boolean(expandedIds[item.id]);
            const hintsOpen = Boolean(hintsOpenIds[item.id]);
            const practiceOpen = Boolean(practiceOpenIds[item.id]);
            const draft = practiceDrafts[item.id] ?? '';
            const draftWords = draft.trim() ? draft.trim().split(/\s+/).length : 0;
            const evalResult = evalResults[item.id];
            const evalError = evalErrors[item.id];
            const isEvaluating = evaluatingId === item.id;
            const canonicalCat = normalizeQuestionCategory(item.category);
            const qNumber = String(idx + 1).padStart(2, '0');

            return (
              <div key={item.id} className="py-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <button
                    type="button"
                    onClick={() => toggleExpand(item.id)}
                    aria-expanded={open}
                    className="flex flex-1 items-start justify-between gap-4 text-left"
                  >
                    <div className="space-y-1">
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>Question {qNumber}</span>
                        <span aria-hidden="true"> · </span>
                        <span className="font-medium text-indigo-700 dark:text-indigo-400">
                          {CATEGORY_LABEL_MAP[canonicalCat]}
                        </span>
                        {evalResult && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                              STAR Score: {evalResult.score}/10
                            </span>
                          </>
                        )}
                      </div>
                      <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.question}
                      </p>
                    </div>
                    <span className="mt-1 shrink-0 text-slate-400">
                      {open ? (
                        <CaretUp size={16} aria-hidden="true" />
                      ) : (
                        <CaretDown size={16} aria-hidden="true" />
                      )}
                    </span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
                    <button
                      type="button"
                      onClick={() => toggleHints(item.id)}
                      aria-expanded={hintsOpen}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        hintsOpen
                          ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Lightbulb size={14} weight={hintsOpen ? 'fill' : 'regular'} aria-hidden="true" />
                      {hintsOpen ? 'Hide Talking Points' : 'Key Talking Points'}
                    </button>

                    <button
                      type="button"
                      onClick={() => togglePractice(item.id)}
                      aria-expanded={practiceOpen}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        practiceOpen
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Sparkle size={14} aria-hidden="true" />
                      {practiceOpen ? 'Hide Practice' : 'Practice Answer'}
                    </button>
                  </div>
                </div>

                {open && (
                  <div className="mt-3 space-y-3 pl-0 sm:pl-2 text-xs">
                    <p className="text-slate-600 dark:text-slate-300">
                      <strong className="font-semibold text-slate-900 dark:text-slate-100">
                        Why this will be asked:
                      </strong>{' '}
                      {item.relevance}
                    </p>

                    {hintsOpen && (
                      <div className="rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 p-3.5">
                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                          Key Talking Points (Grounded in Your Background)
                        </p>
                        <ul className="mt-1.5 space-y-1 text-slate-600 dark:text-slate-400">
                          {item.talkingPoints.map((pt, i) => (
                            <li key={i}>• {pt}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Interactive STAR Practice Answer Box */}
                    {practiceOpen && (
                      <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/80 bg-indigo-50/30 dark:bg-indigo-950/20 p-4 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label
                            htmlFor={`practice-${item.id}`}
                            className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100"
                          >
                            Your Practice Response (STAR Format)
                          </label>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            {draftWords} words
                          </span>
                        </div>

                        <textarea
                          id={`practice-${item.id}`}
                          rows={5}
                          placeholder="Outline the Situation, your specific Task, the Actions you personally took, and the concrete Result..."
                          value={draft}
                          onChange={(e) =>
                            setPracticeDrafts((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                        />

                        {evalError && (
                          <div
                            role="alert"
                            className="flex items-center gap-2 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-800 dark:text-red-200"
                          >
                            <WarningCircle size={15} aria-hidden="true" className="shrink-0" />
                            <span>{evalError}</span>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Feedback &amp; improved sample answer stay grounded strictly in your uploaded resume.
                          </p>
                          <button
                            type="button"
                            onClick={() => handleEvaluateAnswer(item)}
                            disabled={isEvaluating || evaluatingId !== null}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 dark:bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 dark:hover:bg-indigo-500 disabled:opacity-60 transition-colors whitespace-nowrap"
                          >
                            {isEvaluating ? (
                              <>
                                <CircleNotch size={14} aria-hidden="true" className="animate-spin" />
                                Evaluating Answer...
                              </>
                            ) : (
                              <>
                                <Sparkle size={14} aria-hidden="true" />
                                Evaluate with AI
                              </>
                            )}
                          </button>
                        </div>

                        {/* Structured AI STAR Feedback */}
                        {evalResult && (
                          <div className="border-t border-indigo-200/80 dark:border-indigo-900/70 pt-4 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                  STAR Evaluation Score
                                </p>
                                <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
                                  <span
                                    className={
                                      evalResult.score >= 8
                                        ? 'text-emerald-700 dark:text-emerald-400'
                                        : evalResult.score >= 5
                                          ? 'text-indigo-700 dark:text-indigo-400'
                                          : 'text-amber-700 dark:text-amber-400'
                                    }
                                  >
                                    {evalResult.score}
                                  </span>
                                  <span className="text-sm font-normal text-slate-500"> / 10</span>
                                </p>
                              </div>

                              {/* 4-part STAR Checklist */}
                              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                {STAR_KEYS.map(({ key, label }) => {
                                  const present = evalResult.starCheck[key];
                                  return (
                                    <div
                                      key={key}
                                      className="flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                                    >
                                      {present ? (
                                        <CheckCircle
                                          size={15}
                                          weight="fill"
                                          aria-hidden="true"
                                          className="text-emerald-600 dark:text-emerald-400 shrink-0"
                                        />
                                      ) : (
                                        <XCircle
                                          size={15}
                                          weight="fill"
                                          aria-hidden="true"
                                          className="text-amber-600 dark:text-amber-400 shrink-0"
                                        />
                                      )}
                                      <div className="leading-tight">
                                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                                          {label}
                                        </p>
                                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                                          {present ? 'Covered' : 'Missing'}
                                        </p>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Strengths & Improvements */}
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <div className="rounded-lg border border-emerald-200/80 dark:border-emerald-900/60 bg-white dark:bg-slate-900 p-3 space-y-1.5">
                                <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                                  Strengths
                                </p>
                                <ul className="space-y-1 text-slate-700 dark:text-slate-300">
                                  {evalResult.strengths.map((s, i) => (
                                    <li key={i}>• {s}</li>
                                  ))}
                                </ul>
                              </div>

                              <div className="rounded-lg border border-amber-200/80 dark:border-amber-900/60 bg-white dark:bg-slate-900 p-3 space-y-1.5">
                                <p className="font-semibold text-amber-800 dark:text-amber-300">
                                  Targeted Improvements
                                </p>
                                <ul className="space-y-1 text-slate-700 dark:text-slate-300">
                                  {evalResult.improvements.map((imp, i) => (
                                    <li key={i}>• {imp}</li>
                                  ))}
                                </ul>
                              </div>
                            </div>

                            {/* Grounded Improved Sample Answer */}
                            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-semibold text-slate-900 dark:text-slate-100">
                                  Improved Grounded STAR Sample Answer
                                </p>
                                <CopyButton
                                  text={evalResult.improvedSampleAnswer}
                                  label="Copy Sample"
                                />
                              </div>
                              <p className="text-sm leading-relaxed whitespace-pre-line text-slate-700 dark:text-slate-300">
                                {evalResult.improvedSampleAnswer}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
