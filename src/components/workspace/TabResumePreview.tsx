import { useState } from 'react';
import {
  CheckCircle,
  CircleNotch,
  Eye,
  FileDoc,
  FilePdf,
  TextAa,
  WarningCircle,
} from '@phosphor-icons/react';
import type {
  ApprovedResumePayload,
  ResumeFontSize,
  ResumeFormatOptions,
  ResumeSpacing,
  ResumeTemplateId,
} from '../../types/resume.ts';
import {
  CAREER_STAGE_BLUEPRINTS,
  getCareerOrderDisplay,
  normalizeAtsDate,
} from '../../lib/resumeHelpers.ts';
import { safeFetchBlob } from '../../lib/http.ts';

interface TabResumePreviewProps {
  approvedResume: ApprovedResumePayload;
}

type StandardSectionKey =
  | 'summary'
  | 'skills'
  | 'experience'
  | 'projects'
  | 'education'
  | 'certifications';

const TEMPLATES: Array<{
  id: ResumeTemplateId;
  label: string;
  subtitle: string;
  fontLabel: string;
}> = [
  {
    id: 'harvard',
    label: 'Harvard Classic',
    subtitle: 'Traditional serif academic & corporate',
    fontLabel: 'Georgia / Times New Roman',
  },
  {
    id: 'modern',
    label: 'Modern Tech',
    subtitle: 'Clean sans-serif with subtle dividers',
    fontLabel: 'Calibri / Arial',
  },
  {
    id: 'compact',
    label: 'Compact 1-Page',
    subtitle: 'Tighter margins for dense experience',
    fontLabel: 'Arial',
  },
];

const FONT_SIZE_OPTIONS: Array<{ id: ResumeFontSize; label: string }> = [
  { id: 'small', label: 'Small' },
  { id: 'medium', label: 'Medium' },
  { id: 'large', label: 'Large' },
];

const SPACING_OPTIONS: Array<{ id: ResumeSpacing; label: string }> = [
  { id: 'compact', label: 'Compact' },
  { id: 'normal', label: 'Normal' },
  { id: 'relaxed', label: 'Relaxed' },
];

function getStandardOrder(
  careerLevel: ApprovedResumePayload['careerLevel']
): StandardSectionKey[] {
  if (careerLevel === 'student') {
    return ['education', 'skills', 'projects', 'experience', 'summary', 'certifications'];
  }
  if (careerLevel === 'fresher') {
    return ['summary', 'skills', 'projects', 'experience', 'education', 'certifications'];
  }
  return ['summary', 'skills', 'experience', 'projects', 'education', 'certifications'];
}

function resolvePreviewStyles(options: ResumeFormatOptions) {
  const fontFamily =
    options.template === 'harvard'
      ? 'Georgia, "Times New Roman", Times, serif'
      : options.template === 'compact'
        ? 'Arial, Helvetica, sans-serif'
        : 'Calibri, Arial, Helvetica, sans-serif';

  const sheetPadding =
    options.template === 'compact'
      ? 'px-6 py-7 sm:px-9 sm:py-8'
      : options.template === 'harvard'
        ? 'px-8 py-10 sm:px-14 sm:py-12'
        : 'px-8 py-9 sm:px-12 sm:py-11';

  const bodyTextClass =
    options.fontSize === 'small'
      ? 'text-[11.5px]'
      : options.fontSize === 'large'
        ? 'text-[14px]'
        : options.template === 'compact'
          ? 'text-[12px]'
          : 'text-[13px]';

  const roleHeadingClass =
    options.fontSize === 'small'
      ? 'text-[12px]'
      : options.fontSize === 'large'
        ? 'text-[14.5px]'
        : options.template === 'compact'
          ? 'text-[12.5px]'
          : 'text-[13.5px]';

  const nameClass =
    options.fontSize === 'small'
      ? 'text-[20px]'
      : options.fontSize === 'large'
        ? 'text-[26px]'
        : options.template === 'compact'
          ? 'text-[20px]'
          : 'text-[23px]';

  const sectionHeadingClass =
    options.fontSize === 'small'
      ? 'text-[10.5px]'
      : options.fontSize === 'large'
        ? 'text-[12.5px]'
        : 'text-[11.5px]';

  const metaClass =
    options.fontSize === 'small'
      ? 'text-[11px]'
      : options.fontSize === 'large'
        ? 'text-[13px]'
        : 'text-[12px]';

  const sectionGap =
    options.spacing === 'compact'
      ? 'space-y-3'
      : options.spacing === 'relaxed'
        ? 'space-y-6'
        : options.template === 'compact'
          ? 'space-y-3.5'
          : 'space-y-4.5';

  const itemGap =
    options.spacing === 'compact'
      ? 'space-y-2'
      : options.spacing === 'relaxed'
        ? 'space-y-4.5'
        : options.template === 'compact'
          ? 'space-y-2.5'
          : 'space-y-3.5';

  const bulletGap =
    options.spacing === 'compact'
      ? 'space-y-0.5 leading-snug'
      : options.spacing === 'relaxed'
        ? 'space-y-1.5 leading-relaxed'
        : options.template === 'compact'
          ? 'space-y-0.5 leading-snug'
          : 'space-y-1 leading-normal';

  const dividerClass =
    options.template === 'harvard'
      ? 'border-b border-slate-900'
      : options.template === 'compact'
        ? 'border-b border-slate-400'
        : 'border-b border-slate-300';

  const centeredHeader = options.template === 'harvard';

  return {
    fontFamily,
    sheetPadding,
    bodyTextClass,
    roleHeadingClass,
    nameClass,
    sectionHeadingClass,
    metaClass,
    sectionGap,
    itemGap,
    bulletGap,
    dividerClass,
    centeredHeader,
  };
}

export function TabResumePreview({ approvedResume }: TabResumePreviewProps) {
  const [formatOptions, setFormatOptions] = useState<ResumeFormatOptions>({
    template: 'modern',
    fontSize: 'medium',
    spacing: 'normal',
  });
  const [recruiterScan, setRecruiterScan] = useState(false);
  const [exporting, setExporting] = useState<'pdf' | 'docx' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExport = async (format: 'pdf' | 'docx') => {
    if (exporting !== null) return;
    setExporting(format);
    setExportError(null);
    try {
      const blob = await safeFetchBlob(`/api/export/${format}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resume: approvedResume,
          formatOptions,
        }),
      });

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      const safeName = (approvedResume.contact.name || 'Resume')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .slice(0, 60);
      a.href = url;
      a.download = `${safeName}_${formatOptions.template}_ATS_Resume.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(null);
    }
  };

  const sectionOrder = getStandardOrder(approvedResume.careerLevel);
  const styles = resolvePreviewStyles(formatOptions);

  const contactItems = [
    approvedResume.contact.email,
    approvedResume.contact.phone,
    approvedResume.contact.location,
    ...approvedResume.contact.links,
  ].filter(Boolean);

  // Merge campus/leadership activities under the standard "Work Experience" heading to keep strictly standard ATS headings
  const effectiveExperience = [
    ...approvedResume.experience,
    ...(approvedResume.activities.length > 0
      ? [
          {
            role: 'Leadership & Campus Activities',
            company: '',
            dates: '',
            bullets: approvedResume.activities,
          },
        ]
      : []),
  ];

  const activeTemplateMeta = TEMPLATES.find((t) => t.id === formatOptions.template) ?? TEMPLATES[1];
  const stageBlueprint = CAREER_STAGE_BLUEPRINTS[approvedResume.careerLevel];

  return (
    <div className="space-y-6">
      {/* Primary Export & Template Control Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5 no-print">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Live ATS-Safe Resume Preview & Export
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {stageBlueprint.title} · Recommended {stageBlueprint.pageLength} · Order:{' '}
              {getCareerOrderDisplay(approvedResume.careerLevel).join(' → ')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              role="switch"
              aria-checked={recruiterScan}
              onClick={() => setRecruiterScan((prev) => !prev)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                recruiterScan
                  ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Eye size={15} weight={recruiterScan ? 'fill' : 'regular'} aria-hidden="true" />
              6-Second Scan: {recruiterScan ? 'On' : 'Off'}
            </button>

            <button
              type="button"
              onClick={() => handleExport('pdf')}
              disabled={exporting !== null}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 dark:bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-800 dark:hover:bg-indigo-500 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {exporting === 'pdf' ? (
                <CircleNotch size={15} aria-hidden="true" className="animate-spin" />
              ) : (
                <FilePdf size={15} aria-hidden="true" />
              )}
              Download ATS PDF
            </button>

            <button
              type="button"
              onClick={() => handleExport('docx')}
              disabled={exporting !== null}
              className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 px-4 py-2 text-xs font-medium text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100/80 dark:hover:bg-indigo-950/70 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {exporting === 'docx' ? (
                <CircleNotch size={15} aria-hidden="true" className="animate-spin" />
              ) : (
                <FileDoc size={15} aria-hidden="true" />
              )}
              Download ATS DOCX
            </button>
          </div>
        </div>

        {/* Template Switcher + Font Size + Spacing Toolbar */}
        <div className="grid grid-cols-1 gap-4 border-t border-slate-200 dark:border-slate-800 pt-4 xl:grid-cols-12 xl:items-center">
          {/* 3 ATS-Safe Single-Column Templates */}
          <div className="xl:col-span-7">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              ATS-Safe Single-Column Template
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="ATS Resume Template">
              {TEMPLATES.map((tpl) => {
                const selected = formatOptions.template === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() =>
                      setFormatOptions((prev) => ({ ...prev, template: tpl.id }))
                    }
                    className={`rounded-xl border px-3 py-2.5 text-left transition-colors ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {tpl.label}
                      </span>
                      {selected && (
                        <CheckCircle
                          size={14}
                          weight="fill"
                          aria-hidden="true"
                          className="text-indigo-600 dark:text-indigo-400 shrink-0"
                        />
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      {tpl.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font Size & Spacing Quick Toggles */}
          <div className="xl:col-span-5 flex flex-wrap items-end gap-4 xl:justify-end">
            <div>
              <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                <TextAa size={13} aria-hidden="true" />
                Font Size
              </p>
              <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {FONT_SIZE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setFormatOptions((prev) => ({ ...prev, fontSize: opt.id }))
                    }
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      formatOptions.fontSize === opt.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                Spacing
              </p>
              <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {SPACING_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setFormatOptions((prev) => ({ ...prev, spacing: opt.id }))
                    }
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      formatOptions.spacing === opt.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Strict ATS Compliance & Career-Stage Summary Line */}
        <div className="border-t border-slate-100 dark:border-slate-800/80 pt-3 space-y-1">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Strict ATS Compliance Active: Single-column layout · Main-body contact block (no PDF/Word headers) · Standard headings only · Plain • bullets · Selectable {activeTemplateMeta.fontLabel} text
          </p>
          <p className="text-[11px] text-slate-600 dark:text-slate-300">
            <strong className="font-medium text-slate-900 dark:text-slate-100">
              Recruiter Focus ({approvedResume.careerLevel}):
            </strong>{' '}
            {stageBlueprint.recruiterLookFor}
          </p>
        </div>
      </div>

      {exportError && (
        <div
          role="alert"
          className="no-print flex items-center gap-2.5 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm text-red-800 dark:text-red-200"
        >
          <WarningCircle size={18} aria-hidden="true" className="shrink-0" />
          <span>{exportError}</span>
        </div>
      )}

      {recruiterScan && (
        <div className="no-print rounded-xl border border-indigo-200 dark:border-indigo-800/70 bg-indigo-50/70 dark:bg-indigo-950/35 px-5 py-3.5 text-xs text-indigo-950 dark:text-indigo-100">
          <strong className="font-semibold">6-Second Recruiter Scan Zone Active:</strong> Recruiters typically spend their first six seconds scanning the highlighted top third of Page 1 — checking your name, contact links, headline summary, and core verified skills before deciding to read deeper.
        </div>
      )}

      {/* Strictly Flat 2D Single-Column ATS Document Sheet (zero icons, zero progress bars, selectable text) */}
      <div className="flex justify-center overflow-x-auto pb-4">
        <article
          aria-label="ATS-Safe Resume Preview"
          className={`ats-resume-sheet relative w-full max-w-[816px] min-h-[1056px] bg-white text-slate-900 border border-slate-200 dark:border-slate-700 shadow-sm select-text ${styles.sheetPadding}`}
          style={{ fontFamily: styles.fontFamily }}
        >
          {/* 6-Second Recruiter Scan Top-Third Overlay */}
          {recruiterScan && (
            <div
              aria-hidden="true"
              className="no-print pointer-events-none absolute left-0 right-0 top-0 h-[352px] bg-indigo-500/[0.08] border-b-2 border-dashed border-indigo-600/80"
            >
              <span className="absolute right-4 bottom-2 bg-indigo-700 px-2.5 py-0.5 text-[11px] font-medium text-white">
                Top-Third 6-Second Scan Cutoff
              </span>
            </div>
          )}

          {/* Main-Body Contact Block (never inside PDF/Word header or footer) */}
          <div
            className={`relative z-10 pb-3 ${styles.dividerClass} ${
              styles.centeredHeader ? 'text-center' : 'text-left'
            }`}
          >
            <h1 className={`font-bold tracking-tight text-slate-950 ${styles.nameClass}`}>
              {approvedResume.contact.name || 'Candidate Name'}
            </h1>
            {contactItems.length > 0 && (
              <p className={`mt-1 leading-relaxed text-slate-700 ${styles.metaClass}`}>
                {contactItems.join('  |  ')}
              </p>
            )}
          </div>

          {/* Strictly Standard ATS Headings in Career-Level Order */}
          <div className={`relative z-10 mt-4 ${styles.sectionGap}`}>
            {sectionOrder.map((key) => {
              if (key === 'summary' && approvedResume.summary.trim()) {
                return (
                  <section key="summary">
                    <h2
                      className={`pb-0.5 font-bold tracking-wider uppercase text-slate-950 ${styles.dividerClass} ${styles.sectionHeadingClass}`}
                    >
                      Summary
                    </h2>
                    <p className={`mt-1.5 leading-relaxed text-slate-800 ${styles.bodyTextClass}`}>
                      {approvedResume.summary}
                    </p>
                  </section>
                );
              }

              if (key === 'skills' && approvedResume.skills.length > 0) {
                return (
                  <section key="skills">
                    <h2
                      className={`pb-0.5 font-bold tracking-wider uppercase text-slate-950 ${styles.dividerClass} ${styles.sectionHeadingClass}`}
                    >
                      Skills
                    </h2>
                    <p className={`mt-1.5 leading-relaxed text-slate-800 ${styles.bodyTextClass}`}>
                      {approvedResume.skills.join(', ')}
                    </p>
                  </section>
                );
              }

              if (key === 'experience' && effectiveExperience.length > 0) {
                return (
                  <section key="experience">
                    <h2
                      className={`pb-0.5 font-bold tracking-wider uppercase text-slate-950 ${styles.dividerClass} ${styles.sectionHeadingClass}`}
                    >
                      Work Experience
                    </h2>
                    <div className={`mt-2 ${styles.itemGap}`}>
                      {effectiveExperience.map((exp, idx) => {
                        const formattedDates = normalizeAtsDate(exp.dates);
                        return (
                          <div key={idx}>
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <h3 className={`font-bold text-slate-950 ${styles.roleHeadingClass}`}>
                                {exp.role}
                                {exp.company ? ` \u2013 ${exp.company}` : ''}
                              </h3>
                              {formattedDates && (
                                <span className={`text-slate-600 ${styles.metaClass}`}>
                                  {formattedDates}
                                </span>
                              )}
                            </div>
                            <ul className={`mt-1 list-none pl-0 text-slate-800 ${styles.bodyTextClass} ${styles.bulletGap}`}>
                              {exp.bullets.filter(Boolean).map((b, bIdx) => (
                                <li key={bIdx} className="pl-3.5 -indent-3.5">
                                  {'\u2022'} {b}
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              }

              if (key === 'projects' && approvedResume.projects.length > 0) {
                return (
                  <section key="projects">
                    <h2
                      className={`pb-0.5 font-bold tracking-wider uppercase text-slate-950 ${styles.dividerClass} ${styles.sectionHeadingClass}`}
                    >
                      Projects
                    </h2>
                    <div className={`mt-2 ${styles.itemGap}`}>
                      {approvedResume.projects.map((proj, idx) => {
                        const formattedDates = normalizeAtsDate(proj.dates);
                        return (
                          <div key={idx}>
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <h3 className={`font-bold text-slate-950 ${styles.roleHeadingClass}`}>
                                {proj.name}
                                {proj.technologies ? (
                                  <span className="font-normal text-slate-600">
                                    {' '}
                                    | {proj.technologies}
                                  </span>
                                ) : null}
                              </h3>
                              {formattedDates && (
                                <span className={`text-slate-600 ${styles.metaClass}`}>
                                  {formattedDates}
                                </span>
                              )}
                            </div>
                            <ul className={`mt-1 list-none pl-0 text-slate-800 ${styles.bodyTextClass} ${styles.bulletGap}`}>
                              {proj.bullets.filter(Boolean).map((b, bIdx) => (
                                <li key={bIdx} className="pl-3.5 -indent-3.5">
                                  {'\u2022'} {b}
                                </li>
                              ))}
                            </ul>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              }

              if (key === 'education' && approvedResume.education.length > 0) {
                return (
                  <section key="education">
                    <h2
                      className={`pb-0.5 font-bold tracking-wider uppercase text-slate-950 ${styles.dividerClass} ${styles.sectionHeadingClass}`}
                    >
                      Education
                    </h2>
                    <div className={`mt-2 ${styles.itemGap}`}>
                      {approvedResume.education.map((edu, idx) => {
                        const formattedDates = normalizeAtsDate(edu.dates);
                        return (
                          <div key={idx}>
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <h3 className={`font-bold text-slate-950 ${styles.roleHeadingClass}`}>
                                {edu.degree}
                                {edu.institution ? ` \u2013 ${edu.institution}` : ''}
                              </h3>
                              {formattedDates && (
                                <span className={`text-slate-600 ${styles.metaClass}`}>
                                  {formattedDates}
                                </span>
                              )}
                            </div>
                            {edu.details.length > 0 && (
                              <ul className={`mt-1 list-none pl-0 text-slate-700 ${styles.bodyTextClass} ${styles.bulletGap}`}>
                                {edu.details.filter(Boolean).map((d, dIdx) => (
                                  <li key={dIdx} className="pl-3.5 -indent-3.5">
                                    {'\u2022'} {d}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              }

              if (key === 'certifications' && approvedResume.certifications.length > 0) {
                return (
                  <section key="certifications">
                    <h2
                      className={`pb-0.5 font-bold tracking-wider uppercase text-slate-950 ${styles.dividerClass} ${styles.sectionHeadingClass}`}
                    >
                      Certifications
                    </h2>
                    <ul className={`mt-1.5 list-none pl-0 text-slate-800 ${styles.bodyTextClass} ${styles.bulletGap}`}>
                      {approvedResume.certifications.filter(Boolean).map((cert, idx) => (
                        <li key={idx} className="pl-3.5 -indent-3.5">
                          {'\u2022'} {cert}
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              }

              return null;
            })}
          </div>
        </article>
      </div>
    </div>
  );
}
