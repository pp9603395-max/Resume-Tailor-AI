import { useMemo, useState } from 'react';
import {
  ArrowCounterClockwise,
  Check,
  FloppyDisk,
  Lightbulb,
  PencilSimple,
  Plus,
  X,
} from '@phosphor-icons/react';
import type { EditDecision, TailorAiOutput, UserEditsState } from '../../types/resume.ts';
import { computeWordDiff, resolveDecisionText } from '../../lib/resumeHelpers.ts';

interface TabDiffEditorProps {
  tailored: TailorAiOutput;
  edits: UserEditsState;
  onChangeEdits: (next: UserEditsState) => void;
  onSaveVersion: () => void;
  isSaving: boolean;
  isAuthenticated: boolean;
}

function DiffLineBlock({
  title,
  subtitle,
  original,
  suggested,
  reason,
  xyzTip,
  decision,
  onUpdate,
}: {
  title: string;
  subtitle?: string;
  original: string;
  suggested: string;
  reason?: string;
  xyzTip?: string;
  decision: EditDecision;
  onUpdate: (next: EditDecision) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftText, setDraftText] = useState(
    resolveDecisionText(decision, original, suggested)
  );

  const activeText = resolveDecisionText(decision, original, suggested);
  const { originalTokens, revisedTokens } = useMemo(
    () => computeWordDiff(original, activeText),
    [original, activeText]
  );

  const handleOpenEdit = () => {
    setDraftText(activeText);
    setEditing(true);
  };

  const handleSaveCustom = () => {
    const cleaned = draftText.trim();
    if (cleaned) {
      onUpdate({ choice: 'custom', customText: cleaned });
    }
    setEditing(false);
  };

  const stateLabel =
    decision.choice === 'suggested'
      ? 'AI Suggestion Accepted'
      : decision.choice === 'original'
        ? 'Keeping Original'
        : 'Custom Edited';

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            {title}
          </span>
          {subtitle && (
            <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">· {subtitle}</span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`text-xs font-medium ${
              decision.choice === 'suggested'
                ? 'text-emerald-700 dark:text-emerald-400'
                : decision.choice === 'custom'
                  ? 'text-indigo-700 dark:text-indigo-400'
                  : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {stateLabel}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">|</span>
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              onUpdate({ choice: 'suggested' });
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              decision.choice === 'suggested'
                ? 'bg-emerald-700 text-white'
                : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Check size={13} weight="bold" aria-hidden="true" />
            Accept
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              onUpdate({ choice: 'original' });
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              decision.choice === 'original'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <ArrowCounterClockwise size={13} aria-hidden="true" />
            Keep Original
          </button>
          <button
            type="button"
            onClick={handleOpenEdit}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              editing || decision.choice === 'custom'
                ? 'bg-indigo-700 text-white'
                : 'border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <PencilSimple size={13} aria-hidden="true" />
            Inline Edit
          </button>
        </div>
      </div>

      {/* Side-by-side comparison */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-lg bg-slate-50 dark:bg-slate-950/70 p-4 border border-slate-200/80 dark:border-slate-800">
          <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            Original Resume Content
          </p>
          <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {originalTokens.length > 0 ? (
              originalTokens.map((tok, i) => (
                <span
                  key={i}
                  className={
                    tok.type === 'removed'
                      ? 'rounded bg-red-100/90 dark:bg-red-950/60 px-0.5 text-red-900 dark:text-red-300 line-through decoration-red-400'
                      : ''
                  }
                >
                  {tok.text}{' '}
                </span>
              ))
            ) : (
              <span className="italic text-slate-400">No summary in original resume</span>
            )}
          </p>
        </div>

        <div className="rounded-lg bg-indigo-50/40 dark:bg-indigo-950/20 p-4 border border-indigo-200/70 dark:border-indigo-900/50">
          <p className="mb-2 text-xs font-medium text-indigo-800 dark:text-indigo-300">
            {decision.choice === 'custom'
              ? 'Your Custom Approved Content'
              : decision.choice === 'original'
                ? 'Approved Output (Using Original)'
                : 'AI-Suggested Content (Highlighted Changes)'}
          </p>
          {editing ? (
            <div className="space-y-3">
              <textarea
                rows={3}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                className="w-full rounded-lg border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-950 p-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveCustom}
                  className="inline-flex items-center gap-1.5 rounded-md bg-indigo-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-800 transition-colors"
                >
                  <Check size={13} weight="bold" aria-hidden="true" />
                  Apply Edit
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm leading-relaxed text-slate-900 dark:text-slate-100">
              {revisedTokens.map((tok, i) => (
                <span
                  key={i}
                  className={
                    tok.type === 'added'
                      ? 'rounded bg-emerald-100/90 dark:bg-emerald-950/60 px-0.5 font-medium text-emerald-900 dark:text-emerald-200'
                      : ''
                  }
                >
                  {tok.text}{' '}
                </span>
              ))}
            </p>
          )}
        </div>
      </div>

      {/* X-Y-Z Impact Coaching & Change Reason */}
      {(xyzTip || reason) && (
        <div className="flex flex-col gap-2 border-t border-slate-100 dark:border-slate-800/80 pt-3 text-xs text-slate-600 dark:text-slate-400 sm:flex-row sm:items-start sm:justify-between">
          {xyzTip && (
            <div className="flex items-start gap-2">
              <Lightbulb
                size={15}
                weight="duotone"
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400"
              />
              <span>
                <strong className="font-semibold text-slate-800 dark:text-slate-200">X-Y-Z Tip:</strong>{' '}
                {xyzTip}
              </span>
            </div>
          )}
          {reason && (
            <span className="text-slate-500 dark:text-slate-400 sm:max-w-md sm:text-right">
              {reason}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function TabDiffEditor({
  tailored,
  edits,
  onChangeEdits,
  onSaveVersion,
  isSaving,
  isAuthenticated,
}: TabDiffEditorProps) {
  const [newSkill, setNewSkill] = useState('');

  const counts = useMemo(() => {
    const allDecisions = [edits.summary, ...Object.values(edits.bullets)];
    return {
      accepted: allDecisions.filter((d) => d.choice === 'suggested').length,
      original: allDecisions.filter((d) => d.choice === 'original').length,
      custom: allDecisions.filter((d) => d.choice === 'custom').length,
      total: allDecisions.length,
    };
  }, [edits]);

  const setAll = (choice: 'suggested' | 'original') => {
    const nextBullets: Record<string, EditDecision> = {};
    for (const id of Object.keys(edits.bullets)) {
      nextBullets[id] = { choice };
    }
    onChangeEdits({
      ...edits,
      summary: { choice },
      bullets: nextBullets,
    });
  };

  const handleAddSkill = () => {
    const cleaned = newSkill.trim();
    if (!cleaned) return;
    if (!edits.skills.some((s) => s.toLowerCase() === cleaned.toLowerCase())) {
      onChangeEdits({ ...edits, skills: [...edits.skills, cleaned] });
    }
    setNewSkill('');
  };

  const handleRemoveSkill = (skill: string) => {
    onChangeEdits({
      ...edits,
      skills: edits.skills.filter((s) => s !== skill),
    });
  };

  return (
    <div className="space-y-8">
      {/* Control Header */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Side-by-Side Diff & Factual Approval
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {counts.accepted} accepted · {counts.custom} custom edited · {counts.original} original · Changes sync immediately to ATS Preview & Exports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setAll('suggested')}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Accept All Suggestions
          </button>
          <button
            type="button"
            onClick={() => setAll('original')}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            Revert All to Original
          </button>
          <button
            type="button"
            onClick={onSaveVersion}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 dark:bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 dark:hover:bg-indigo-500 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <FloppyDisk size={15} aria-hidden="true" />
            {isSaving
              ? 'Saving...'
              : isAuthenticated
                ? 'Save Approved Version'
                : 'Save Locally'}
          </button>
        </div>
      </div>

      {/* Change Explanations Summary */}
      {tailored.changeExplanations.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Key Tailoring Rationale
          </h3>
          <ul className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs text-slate-600 dark:text-slate-300">
            {tailored.changeExplanations.map((item, idx) => (
              <li key={idx}>
                <strong className="font-semibold text-slate-900 dark:text-slate-100">
                  {item.section}:
                </strong>{' '}
                {item.summary}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Professional Summary Diff */}
      <section className="space-y-3">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Professional Summary
        </h3>
        <DiffLineBlock
          title="Summary Statement"
          original={tailored.professionalSummary.original}
          suggested={tailored.professionalSummary.suggested}
          reason={tailored.professionalSummary.reason}
          decision={edits.summary}
          onUpdate={(next) => onChangeEdits({ ...edits, summary: next })}
        />
      </section>

      {/* Verified Skills Editor */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Verified Skills Inventory
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Only include skills you can authentically demonstrate in interviews.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newSkill}
              onChange={(e) => setNewSkill(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSkill();
                }
              }}
              placeholder="Add verified skill..."
              className="w-44 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleAddSkill}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Plus size={13} aria-hidden="true" />
              Add
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {edits.skills.map((skill) => (
            <span
              key={skill}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2.5 py-1 text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              {skill}
              <button
                type="button"
                onClick={() => handleRemoveSkill(skill)}
                aria-label={`Remove ${skill}`}
                className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
              >
                <X size={12} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      </section>

      {/* Experience Diff */}
      {tailored.experience.length > 0 && (
        <section className="space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Work Experience & Internships
          </h3>
          {tailored.experience.map((exp) => (
            <div key={exp.id} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
                <h4 className="font-display text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {exp.role} {exp.company ? `— ${exp.company}` : ''}
                </h4>
                <span className="text-xs text-slate-500 dark:text-slate-400">{exp.dates}</span>
              </div>
              {exp.bullets.map((bullet, idx) => (
                <DiffLineBlock
                  key={bullet.id}
                  title={`Bullet ${idx + 1}`}
                  subtitle={exp.company || exp.role}
                  original={bullet.original}
                  suggested={bullet.suggested}
                  xyzTip={bullet.xyzTip}
                  reason={bullet.reason}
                  decision={edits.bullets[bullet.id] ?? { choice: 'suggested' }}
                  onUpdate={(next) =>
                    onChangeEdits({
                      ...edits,
                      bullets: { ...edits.bullets, [bullet.id]: next },
                    })
                  }
                />
              ))}
            </div>
          ))}
        </section>
      )}

      {/* Projects Diff */}
      {tailored.projects.length > 0 && (
        <section className="space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Projects
          </h3>
          {tailored.projects.map((proj) => (
            <div key={proj.id} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
                <h4 className="font-display text-sm font-semibold text-slate-800 dark:text-slate-200">
                  {proj.name}
                  {proj.technologies ? ` · ${proj.technologies}` : ''}
                </h4>
                <span className="text-xs text-slate-500 dark:text-slate-400">{proj.dates}</span>
              </div>
              {proj.bullets.map((bullet, idx) => (
                <DiffLineBlock
                  key={bullet.id}
                  title={`Project Bullet ${idx + 1}`}
                  subtitle={proj.name}
                  original={bullet.original}
                  suggested={bullet.suggested}
                  xyzTip={bullet.xyzTip}
                  reason={bullet.reason}
                  decision={edits.bullets[bullet.id] ?? { choice: 'suggested' }}
                  onUpdate={(next) =>
                    onChangeEdits({
                      ...edits,
                      bullets: { ...edits.bullets, [bullet.id]: next },
                    })
                  }
                />
              ))}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
