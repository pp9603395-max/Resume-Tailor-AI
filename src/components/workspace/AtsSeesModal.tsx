import { useState } from 'react';
import { Check, Copy, Eye, FileText, X } from '@phosphor-icons/react';

interface AtsSeesModalProps {
  open: boolean;
  onClose: () => void;
  rawText: string;
  fileName: string;
  wordCount: number;
  charCount: number;
}

export function AtsSeesModal({
  open,
  onClose,
  rawText,
  fileName,
  wordCount,
  charCount,
}: AtsSeesModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ats-sees-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <Eye
              size={22}
              weight="duotone"
              aria-hidden="true"
              className="shrink-0 text-indigo-700 dark:text-indigo-400"
            />
            <div className="min-w-0">
              <h2
                id="ats-sees-title"
                className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
              >
                What the ATS Sees
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {fileName || 'Resume text'} · {wordCount} words · {charCount} characters
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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
                  Copy Raw Text
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-6 py-3">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            This is the exact plain text extracted from your resume before any AI tailoring runs. If headings, dates, or columns appear jumbled here, an Applicant Tracking System will read them the same way.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {rawText.trim() ? (
            <pre className="whitespace-pre-wrap break-words rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200">
              {rawText}
            </pre>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-center text-slate-500">
              <FileText size={32} aria-hidden="true" className="mb-2 opacity-50" />
              <p className="text-sm">No extracted resume text yet. Upload a file or paste your resume first.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
