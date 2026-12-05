import React, { useRef, useState } from 'react';
import {
  Briefcase,
  CircleNotch,
  Eraser,
  Eye,
  FileText,
  GraduationCap,
  Sparkle,
  UploadSimple,
  UserCircle,
  WarningCircle,
} from '@phosphor-icons/react';
import type { CareerLevel, ParseResumeResponse, SourceType } from '../../types/resume.ts';
import { CAREER_STAGE_BLUEPRINTS } from '../../lib/resumeHelpers.ts';
import { SAMPLE_WORKFLOWS } from '../../lib/sampleData.ts';
import { safeFetchJson } from '../../lib/http.ts';
import { SquircleShift } from '../ui/SquircleShift.tsx';
import { TiltCard } from '../ui/TiltCard.tsx';

interface IntakeSectionProps {
  careerLevel: CareerLevel;
  onSelectCareerLevel: (level: CareerLevel) => void;
  onLoadSample: (level: CareerLevel) => void;
  resumeText: string;
  onChangeResumeText: (text: string, meta?: { fileName?: string; sourceType?: SourceType; isSample?: boolean }) => void;
  fileName: string;
  sourceType: SourceType;
  isSample: boolean;
  jobDescription: string;
  onChangeJobDescription: (jd: string) => void;
  companyName: string;
  onChangeCompanyName: (val: string) => void;
  roleTitle: string;
  onChangeRoleTitle: (val: string) => void;
  onOpenAtsSees: () => void;
  onRunTailor: () => void;
  isTailoring: boolean;
  errorMessage: string | null;
}

const CAREER_CARDS: Array<{
  level: CareerLevel;
  title: string;
  subtitle: string;
  icon: typeof GraduationCap;
}> = [
  {
    level: 'student',
    title: 'Student / Intern',
    subtitle: 'Education → Skills → Projects → Internships & Activities',
    icon: GraduationCap,
  },
  {
    level: 'fresher',
    title: 'Fresher (0–2 years)',
    subtitle: 'Summary → Skills → Projects & Internships → Education',
    icon: UserCircle,
  },
  {
    level: 'experienced',
    title: 'Experienced (3+ years)',
    subtitle: 'Summary → Skills → Work Experience → Education',
    icon: Briefcase,
  },
];

export function IntakeSection({
  careerLevel,
  onSelectCareerLevel,
  onLoadSample,
  resumeText,
  onChangeResumeText,
  fileName,
  sourceType,
  isSample,
  jobDescription,
  onChangeJobDescription,
  companyName,
  onChangeCompanyName,
  roleTitle,
  onChangeRoleTitle,
  onOpenAtsSees,
  onRunTailor,
  isTailoring,
  errorMessage,
}: IntakeSectionProps) {
  const [inputMode, setInputMode] = useState<'upload' | 'paste'>('upload');
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const wordCount = resumeText.trim() ? resumeText.trim().split(/\s+/).length : 0;

  const processFile = async (file: File) => {
    setUploadError(null);
    setUploadNotice(null);

    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.pdf') && !lower.endsWith('.docx')) {
      setUploadError('Unsupported file format. Please upload a text-based PDF (.pdf) or Word (.docx) document.');
      return;
    }
    if (file.size === 0) {
      setUploadError('This file is empty (0 bytes). Please upload a valid PDF or DOCX resume.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File exceeds the 5 MB size limit. Please compress or paste your resume text.');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const data = await safeFetchJson<ParseResumeResponse>('/api/parse', {
        method: 'POST',
        body: formData,
      });

      onChangeResumeText(data.rawText, {
        fileName: data.fileName,
        sourceType: data.sourceType,
        isSample: false,
      });
      setUploadNotice(
        `Extracted ${data.wordCount} words from ${data.fileName}. Click "What the ATS Sees" to inspect raw text.`
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'File extraction failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const canRun =
    resumeText.trim().length >= 60 &&
    jobDescription.trim().length >= 40 &&
    !isTailoring &&
    !uploading;

  return (
    <div className="space-y-8">
      {/* Step 1: Career Level Selector + One-Click Synthetic Sample Loaders */}
      <section aria-labelledby="career-mode-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2
              id="career-mode-heading"
              className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              01. Select Career Level & Section Strategy
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Controls AI instructions, ATS relevance weighting, automatic section ordering, and learning roadmap depth.
            </p>
          </div>
          {isSample && (
            <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
              Synthetic demonstration data active
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {CAREER_CARDS.map((card) => {
            const active = careerLevel === card.level;
            const sample = SAMPLE_WORKFLOWS[card.level];
            const Icon = card.icon;

            return (
              <TiltCard key={card.level} maxTilt={3.5}>
                <SquircleShift
                  active={active}
                  onClick={() => onSelectCareerLevel(card.level)}
                  className="flex h-full cursor-pointer flex-col justify-between p-5"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <Icon
                        size={22}
                        weight={active ? 'fill' : 'duotone'}
                        aria-hidden="true"
                        className={
                          active
                            ? 'text-indigo-700 dark:text-indigo-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      />
                      <span
                        className={`text-xs font-medium ${
                          active
                            ? 'text-indigo-700 dark:text-indigo-300'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {active ? 'Selected Mode' : 'Click to select'}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                      {card.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {card.subtitle}
                    </p>
                  </div>

                  <div className="mt-4 border-t border-slate-200/80 dark:border-slate-800 pt-3.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onLoadSample(card.level);
                        setInputMode('paste');
                        setUploadError(null);
                        setUploadNotice(
                          `Loaded synthetic demonstration data for ${card.title} (${sample.roleTitle} at ${sample.companyName}).`
                        );
                      }}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors whitespace-nowrap truncate"
                    >
                      {sample.buttonLabel}
                    </button>
                  </div>
                </SquircleShift>
              </TiltCard>
            );
          })}
        </div>

        {/* Career-Stage Resume Blueprint Card */}
        {(() => {
          const blueprint = CAREER_STAGE_BLUEPRINTS[careerLevel];
          const targetRoleLabel = roleTitle.trim() || 'your target role';
          return (
            <div
              aria-label="Career-Stage Resume Blueprint"
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Career-Stage Resume Blueprint · {blueprint.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    What recruiters look for in {targetRoleLabel}: {blueprint.recruiterLookFor}
                  </p>
                </div>
                <span className="font-mono text-xs font-medium text-indigo-700 dark:text-indigo-400 tabular-nums shrink-0">
                  Target Length: {blueprint.pageLength}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
                <div className="space-y-1.5">
                  <p className="font-semibold text-slate-800 dark:text-slate-200">
                    Ideal Section Order
                  </p>
                  <ol className="space-y-1 text-slate-600 dark:text-slate-400 tabular-nums">
                    {blueprint.sectionOrder.map((sec, idx) => (
                      <li key={sec}>
                        <span className="font-mono text-slate-400 dark:text-slate-500">
                          {idx + 1}.
                        </span>{' '}
                        {sec}
                      </li>
                    ))}
                  </ol>
                </div>

                <div className="space-y-1.5">
                  <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                    What to Highlight
                  </p>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-400">
                    {blueprint.whatToHighlight.map((item, idx) => (
                      <li key={idx}>• {item}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1.5">
                  <p className="font-semibold text-amber-800 dark:text-amber-300">
                    What to Avoid
                  </p>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-400">
                    {blueprint.whatToAvoid.map((item, idx) => (
                      <li key={idx}>• {item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          );
        })()}
      </section>

      {/* Step 2: Two-Column Resume Input & Job Description */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Resume Upload / Paste Column */}
        <section className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  02. Source Resume
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {wordCount > 0
                    ? `${fileName || 'Resume'} · ${wordCount} words · ${sourceType.toUpperCase()}`
                    : 'Upload PDF / DOCX (max 5 MB) or paste plain text'}
                </p>
              </div>

              <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                <button
                  type="button"
                  onClick={() => setInputMode('upload')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    inputMode === 'upload'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('paste')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    inputMode === 'paste'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  Paste Text
                </button>
              </div>
            </div>

            {inputMode === 'upload' ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
                  dragOver
                    ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/30'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={handleFileChange}
                  className="hidden"
                />
                {uploading ? (
                  <CircleNotch
                    size={28}
                    aria-hidden="true"
                    className="animate-spin text-indigo-700 dark:text-indigo-400"
                  />
                ) : (
                  <UploadSimple
                    size={28}
                    weight="duotone"
                    aria-hidden="true"
                    className="text-indigo-700 dark:text-indigo-400"
                  />
                )}
                <p className="mt-3 text-sm font-medium text-slate-900 dark:text-slate-100">
                  {uploading
                    ? 'Extracting resume text...'
                    : 'Drop your PDF or DOCX resume here'}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Text-based PDF or DOCX up to 5 MB · No OCR for image-only scans
                </p>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Browse Files
                </button>

                {resumeText.trim() && (
                  <div className="mt-5 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 text-left">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200 truncate">
                        <FileText size={14} aria-hidden="true" className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                        {fileName}
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums shrink-0">
                        {wordCount} words
                      </span>
                    </div>
                    <p className="mt-1.5 line-clamp-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {resumeText}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <textarea
                rows={12}
                value={resumeText}
                onChange={(e) =>
                  onChangeResumeText(e.target.value, {
                    fileName: 'Pasted Resume.txt',
                    sourceType: 'paste',
                    isSample: false,
                  })
                }
                placeholder="Paste your full resume text here (contact details, education, skills, work experience, projects)..."
                aria-label="Resume text"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            )}

            {uploadNotice && (
              <p className="text-xs text-emerald-700 dark:text-emerald-400">{uploadNotice}</p>
            )}

            {uploadError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 p-3.5 text-xs text-red-800 dark:text-red-200"
              >
                <WarningCircle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
            <button
              type="button"
              onClick={onOpenAtsSees}
              disabled={!resumeText.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <Eye size={14} aria-hidden="true" />
              What the ATS Sees
            </button>

            {resumeText.trim() && (
              <button
                type="button"
                onClick={() => {
                  onChangeResumeText('', { fileName: '', sourceType: 'paste', isSample: false });
                  setUploadNotice(null);
                  setUploadError(null);
                }}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
              >
                <Eraser size={14} aria-hidden="true" />
                Clear Resume
              </button>
            )}
          </div>
        </section>

        {/* Job Description Column */}
        <section className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  03. Target Job Description
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Paste the full posting to calculate deterministic keyword alignment
                </p>
              </div>
              {jobDescription.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeJobDescription('');
                    onChangeCompanyName('');
                    onChangeRoleTitle('');
                  }}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <Eraser size={14} aria-hidden="true" />
                  Clear JD
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="role-title-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Target Role Title (optional)
                </label>
                <input
                  id="role-title-input"
                  type="text"
                  value={roleTitle}
                  onChange={(e) => onChangeRoleTitle(e.target.value)}
                  placeholder="e.g., Full-Stack Software Engineer"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              <div>
                <label
                  htmlFor="company-name-input"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Target Company (optional)
                </label>
                <input
                  id="company-name-input"
                  type="text"
                  value={companyName}
                  onChange={(e) => onChangeCompanyName(e.target.value)}
                  placeholder="e.g., CloudScale Labs"
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="jd-textarea"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Job Description Requirements
              </label>
              <textarea
                id="jd-textarea"
                rows={9}
                value={jobDescription}
                onChange={(e) => onChangeJobDescription(e.target.value)}
                placeholder="Paste the job responsibilities, required skills, and preferred qualifications..."
                className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-3">
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-800 dark:text-red-200"
              >
                <WarningCircle size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {jobDescription.trim().length} characters · Strict zero-fabrication policy
              </span>
              <button
                type="button"
                disabled={!canRun}
                onClick={onRunTailor}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-700 dark:bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-800 dark:hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                {isTailoring ? (
                  <>
                    <CircleNotch size={16} aria-hidden="true" className="animate-spin" />
                    Tailoring Resume...
                  </>
                ) : (
                  <>
                    <Sparkle size={16} weight="fill" aria-hidden="true" />
                    Analyze &amp; Tailor Resume
                  </>
                )}
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
