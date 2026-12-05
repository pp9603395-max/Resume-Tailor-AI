import { useMemo, useState } from 'react';
import {
  ArrowSquareOut,
  ArrowsLeftRight,
  CalendarBlank,
  Check,
  ClockCounterClockwise,
  Copy,
  FolderOpen,
  GoogleLogo,
  Link as LinkIcon,
  NotePencil,
  Trash,
  X,
} from '@phosphor-icons/react';
import type {
  ApplicationStatus,
  ApplicationTrackerFields,
  SavedResumeRecord,
} from '../../types/resume.ts';
import { isSafeHttpUrl } from '../../lib/resumeHelpers.ts';

interface HistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  records: SavedResumeRecord[];
  activeRecordId: string | null;
  isAuthenticated: boolean;
  storageMode: 'cloud' | 'local' | 'local-fallback';
  onSignIn: () => void;
  onLoadRecord: (record: SavedResumeRecord) => void;
  onDuplicateRecord: (record: SavedResumeRecord) => void;
  onDeleteRecord: (recordId: string) => void;
  onUpdateTracker: (recordId: string, tracker: ApplicationTrackerFields) => Promise<void> | void;
}

const APPLICATION_STATUS_OPTIONS: Array<{
  value: ApplicationStatus;
  label: string;
  accentClass: string;
}> = [
  {
    value: 'saved',
    label: 'Saved',
    accentClass: 'text-slate-600 dark:text-slate-400',
  },
  {
    value: 'applied',
    label: 'Applied',
    accentClass: 'text-indigo-700 dark:text-indigo-400',
  },
  {
    value: 'interviewing',
    label: 'Interviewing',
    accentClass: 'text-amber-700 dark:text-amber-400',
  },
  {
    value: 'offer',
    label: 'Offer',
    accentClass: 'text-emerald-700 dark:text-emerald-400',
  },
  {
    value: 'rejected',
    label: 'Rejected',
    accentClass: 'text-rose-700 dark:text-rose-400',
  },
];

function getStatusMeta(status?: ApplicationStatus) {
  return (
    APPLICATION_STATUS_OPTIONS.find((opt) => opt.value === status) ??
    APPLICATION_STATUS_OPTIONS[0]
  );
}

function formatRecordDate(record: SavedResumeRecord): string {
  const raw = record.updatedAt as { seconds?: number } | string | number | undefined;
  if (raw && typeof raw === 'object' && typeof raw.seconds === 'number') {
    return new Date(raw.seconds * 1000).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  if (typeof raw === 'number' || typeof raw === 'string') {
    return new Date(raw).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return 'Just saved';
}

function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function HistoryDrawer({
  open,
  onClose,
  records,
  activeRecordId,
  isAuthenticated,
  storageMode,
  onSignIn,
  onLoadRecord,
  onDuplicateRecord,
  onDeleteRecord,
  onUpdateTracker,
}: HistoryDrawerProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<[string | null, string | null]>([null, null]);
  const [statusFilter, setStatusFilter] = useState<'all' | ApplicationStatus>('all');
  const [editingTrackerId, setEditingTrackerId] = useState<string | null>(null);
  const [trackerDraft, setTrackerDraft] = useState<ApplicationTrackerFields>({
    applicationStatus: 'saved',
    jobUrl: '',
    appliedDate: '',
    notes: '',
  });
  const [trackerUrlError, setTrackerUrlError] = useState<string | null>(null);
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);

  const statusCounts = useMemo(() => {
    const counts: Record<ApplicationStatus, number> = {
      saved: 0,
      applied: 0,
      interviewing: 0,
      offer: 0,
      rejected: 0,
    };
    for (const rec of records) {
      const st = rec.applicationStatus ?? 'saved';
      if (st in counts) counts[st] += 1;
    }
    return counts;
  }, [records]);

  const filteredRecords = useMemo(() => {
    if (statusFilter === 'all') return records;
    return records.filter((rec) => (rec.applicationStatus ?? 'saved') === statusFilter);
  }, [records, statusFilter]);

  if (!open) return null;

  const toggleCompare = (id: string) => {
    setCompareIds(([first, second]) => {
      if (first === id) return [second, null];
      if (second === id) return [first, null];
      if (!first) return [id, null];
      return [first, id];
    });
  };

  const handleQuickStatusChange = async (
    rec: SavedResumeRecord,
    nextStatus: ApplicationStatus
  ) => {
    const nextAppliedDate =
      nextStatus === 'applied' && !rec.appliedDate ? todayIsoDate() : rec.appliedDate || '';

    const updated: ApplicationTrackerFields = {
      applicationStatus: nextStatus,
      jobUrl: rec.jobUrl || '',
      appliedDate: nextAppliedDate,
      notes: rec.notes || '',
    };

    if (editingTrackerId === rec.id) {
      setTrackerDraft(updated);
    }

    await onUpdateTracker(rec.id, updated);
    setSavedNoticeId(rec.id);
    window.setTimeout(() => {
      setSavedNoticeId((prev) => (prev === rec.id ? null : prev));
    }, 1600);
  };

  const openTrackerEditor = (rec: SavedResumeRecord) => {
    if (editingTrackerId === rec.id) {
      setEditingTrackerId(null);
      setTrackerUrlError(null);
      return;
    }
    setEditingTrackerId(rec.id);
    setTrackerUrlError(null);
    setTrackerDraft({
      applicationStatus: rec.applicationStatus ?? 'saved',
      jobUrl: rec.jobUrl || '',
      appliedDate: rec.appliedDate || '',
      notes: rec.notes || '',
    });
  };

  const handleSaveTrackerDetails = async (recId: string) => {
    const trimmedUrl = trackerDraft.jobUrl.trim();
    if (trimmedUrl && !isSafeHttpUrl(trimmedUrl)) {
      setTrackerUrlError('Job URL must start with http:// or https://');
      return;
    }
    setTrackerUrlError(null);
    await onUpdateTracker(recId, {
      applicationStatus: trackerDraft.applicationStatus,
      jobUrl: trimmedUrl,
      appliedDate: trackerDraft.appliedDate.trim(),
      notes: trackerDraft.notes.trim(),
    });
    setEditingTrackerId(null);
    setSavedNoticeId(recId);
    window.setTimeout(() => {
      setSavedNoticeId((prev) => (prev === recId ? null : prev));
    }, 1600);
  };

  const compareA = records.find((r) => r.id === compareIds[0]);
  const compareB = records.find((r) => r.id === compareIds[1]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ClockCounterClockwise
              size={20}
              weight="duotone"
              aria-hidden="true"
              className="text-indigo-700 dark:text-indigo-400"
            />
            <div>
              <h2
                id="history-drawer-title"
                className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Resume History & Job Tracker
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {storageMode === 'cloud'
                  ? 'Synced to your private cloud account'
                  : storageMode === 'local-fallback'
                    ? 'Saved locally in browser (cloud fallback active)'
                    : 'Local browser session history'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close history drawer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* Optional Sign-In Banner */}
        {!isAuthenticated && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 bg-indigo-50/70 dark:bg-indigo-950/30 px-6 py-3.5">
            <p className="text-xs text-slate-700 dark:text-slate-300">
              Sign in with Google to sync saved versions, application statuses, and notes permanently in the cloud.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-white px-3.5 py-1.5 text-xs font-medium text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <GoogleLogo size={14} weight="bold" aria-hidden="true" />
              Sign In with Google
            </button>
          </div>
        )}

        {/* Application Pipeline Summary & Status Filter Bar */}
        {records.length > 0 && (
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-6 py-3.5 space-y-3">
            {/* Quick Summary Count Line (tabular-nums) */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Pipeline ({records.length})
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">|</span>
              <span>
                Applied: <strong className="text-indigo-700 dark:text-indigo-400">{statusCounts.applied}</strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">|</span>
              <span>
                Interviewing: <strong className="text-amber-700 dark:text-amber-400">{statusCounts.interviewing}</strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">|</span>
              <span>
                Offer: <strong className="text-emerald-700 dark:text-emerald-400">{statusCounts.offer}</strong>
              </span>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">|</span>
              <span>
                Saved: <strong className="text-slate-800 dark:text-slate-200">{statusCounts.saved}</strong>
              </span>
              {statusCounts.rejected > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">|</span>
                  <span>
                    Rejected: <strong className="text-rose-700 dark:text-rose-400">{statusCounts.rejected}</strong>
                  </span>
                </>
              )}
            </div>

            {/* Status Filter Controls */}
            <div
              role="tablist"
              aria-label="Filter applications by status"
              className="flex flex-wrap gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === 'all'}
                onClick={() => setStatusFilter('all')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors tabular-nums ${
                  statusFilter === 'all'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                All ({records.length})
              </button>
              {APPLICATION_STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === opt.value}
                  onClick={() => setStatusFilter(opt.value)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors tabular-nums ${
                    statusFilter === opt.value
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {opt.label} ({statusCounts[opt.value]})
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Version comparison panel when 2 versions selected */}
        {compareA && compareB && (
          <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/80 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                <ArrowsLeftRight size={15} aria-hidden="true" />
                Version Comparison
              </div>
              <button
                type="button"
                onClick={() => setCompareIds([null, null])}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
              >
                Clear comparison
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              {[compareA, compareB].map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-1.5"
                >
                  <p className="truncate font-semibold text-slate-900 dark:text-slate-100">
                    {rec.title}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 capitalize">
                    v{rec.versionNumber} · {rec.careerLevel} · {getStatusMeta(rec.applicationStatus).label}
                  </p>
                  <p className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
                    ATS: {rec.originalAtsScore} →{' '}
                    <strong className="text-emerald-700 dark:text-emerald-400">
                      {rec.tailoredAtsScore}
                    </strong>
                  </p>
                  <p className="text-slate-500 dark:text-slate-400 tabular-nums">
                    Matched: {rec.tailoredAts.matchedKeywords.length} · Missing:{' '}
                    {rec.tailoredAts.missingKeywords.length}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* History List */}
        <div className="flex-1 overflow-y-auto p-6">
          {records.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <FolderOpen
                size={36}
                weight="duotone"
                aria-hidden="true"
                className="text-slate-400 dark:text-slate-600"
              />
              <h3 className="mt-3 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                No saved resume versions yet
              </h3>
              <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                Run an AI tailoring analysis and click Save Version to track job applications, ATS scores, and approved edits anytime.
              </p>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No saved applications in &ldquo;{getStatusMeta(statusFilter === 'all' ? 'saved' : statusFilter).label}&rdquo; status.
              </p>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="mt-2 text-xs font-medium text-indigo-700 dark:text-indigo-400 hover:underline"
              >
                Show all saved versions
              </button>
            </div>
          ) : (
            <div className="space-y-3.5">
              {filteredRecords.map((rec) => {
                const isActive = rec.id === activeRecordId;
                const isComparing = compareIds.includes(rec.id);
                const confirmingDelete = confirmDeleteId === rec.id;
                const isEditingTracker = editingTrackerId === rec.id;
                const currentStatus = rec.applicationStatus ?? 'saved';
                const statusMeta = getStatusMeta(currentStatus);
                const safeJobUrl = rec.jobUrl && isSafeHttpUrl(rec.jobUrl) ? rec.jobUrl.trim() : null;

                return (
                  <div
                    key={rec.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      onLoadRecord(rec);
                      onClose();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onLoadRecord(rec);
                        onClose();
                      }
                    }}
                    className={`cursor-pointer rounded-xl border p-4 transition-colors space-y-3 ${
                      isActive
                        ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/25'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-300 dark:hover:border-indigo-700'
                    }`}
                  >
                    {/* Top Row: Title + ATS Score */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {rec.title}
                          </h3>
                          <span className={`text-xs font-semibold ${statusMeta.accentClass}`}>
                            · {statusMeta.label}
                          </span>
                          {savedNoticeId === rec.id && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              <Check size={12} weight="bold" aria-hidden="true" />
                              Saved
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          v{rec.versionNumber} · {rec.careerLevel}
                          {rec.companyName ? ` · ${rec.companyName}` : ''}
                          {rec.isSample ? ' · Synthetic Sample' : ''} · {formatRecordDate(rec)}
                        </p>
                      </div>
                      <div className="text-right font-mono text-xs tabular-nums shrink-0">
                        <span className="text-slate-500">{rec.originalAtsScore}</span>
                        <span className="mx-1 text-slate-400">→</span>
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {rec.tailoredAtsScore}
                        </span>
                      </div>
                    </div>

                    {/* Job Application Tracker Summary Strip */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800 px-3 py-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                          <span className="sr-only">Application status for {rec.title}</span>
                          <span>Status:</span>
                          <select
                            value={currentStatus}
                            onChange={(e) =>
                              handleQuickStatusChange(rec, e.target.value as ApplicationStatus)
                            }
                            className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-0.5 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                          >
                            {APPLICATION_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </label>

                        {rec.appliedDate && (
                          <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 tabular-nums">
                            <CalendarBlank size={13} aria-hidden="true" />
                            Applied {rec.appliedDate}
                          </span>
                        )}

                        {safeJobUrl && (
                          <a
                            href={safeJobUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-indigo-700 dark:text-indigo-400 hover:underline"
                          >
                            <LinkIcon size={13} aria-hidden="true" />
                            Job Posting
                            <ArrowSquareOut size={12} aria-hidden="true" />
                          </a>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => openTrackerEditor(rec)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-indigo-400 transition-colors"
                      >
                        <NotePencil size={13} aria-hidden="true" />
                        {isEditingTracker ? 'Close Details' : rec.notes || rec.jobUrl ? 'Edit Tracker' : 'Add URL & Notes'}
                      </button>
                    </div>

                    {/* Preview of Saved Personal Notes when collapsed */}
                    {!isEditingTracker && rec.notes && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed bg-slate-50/50 dark:bg-slate-950/40 rounded-lg px-3 py-2 border border-slate-100 dark:border-slate-800/70">
                        <strong className="font-medium text-slate-800 dark:text-slate-200">
                          Notes:
                        </strong>{' '}
                        {rec.notes}
                      </p>
                    )}

                    {/* Expandable Application Tracker Form */}
                    {isEditingTracker && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="rounded-lg border border-indigo-200/80 dark:border-indigo-900/70 bg-indigo-50/30 dark:bg-indigo-950/20 p-3.5 space-y-3 text-xs"
                      >
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <label className="block space-y-1">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              Job Posting URL
                            </span>
                            <input
                              type="url"
                              placeholder="https://company.com/careers/role"
                              value={trackerDraft.jobUrl}
                              onChange={(e) => {
                                setTrackerDraft((prev) => ({ ...prev, jobUrl: e.target.value }));
                                setTrackerUrlError(null);
                              }}
                              className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                            />
                          </label>

                          <label className="block space-y-1">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              Applied Date
                            </span>
                            <input
                              type="date"
                              value={trackerDraft.appliedDate}
                              onChange={(e) =>
                                setTrackerDraft((prev) => ({
                                  ...prev,
                                  appliedDate: e.target.value,
                                }))
                              }
                              className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                            />
                          </label>
                        </div>

                        {trackerUrlError && (
                          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                            {trackerUrlError}
                          </p>
                        )}

                        <label className="block space-y-1">
                          <span className="font-medium text-slate-700 dark:text-slate-300">
                            Personal Notes (recruiter contact, referral name, interview date)
                          </span>
                          <textarea
                            rows={2}
                            maxLength={1000}
                            placeholder="e.g., Referred by Priya on LinkedIn; recruiter screen scheduled for Thursday."
                            value={trackerDraft.notes}
                            onChange={(e) =>
                              setTrackerDraft((prev) => ({ ...prev, notes: e.target.value }))
                            }
                            className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                          />
                        </label>

                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTrackerId(null);
                              setTrackerUrlError(null);
                            }}
                            className="rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSaveTrackerDetails(rec.id)}
                            className="rounded-md bg-indigo-700 dark:bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-800 dark:hover:bg-indigo-500"
                          >
                            Save Tracker Details
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Action Row */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="flex flex-wrap items-center justify-between gap-2 pt-1"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onLoadRecord(rec);
                            onClose();
                          }}
                          className="rounded-md bg-indigo-700 dark:bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-800 dark:hover:bg-indigo-500 transition-colors"
                        >
                          Open Version
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateRecord(rec)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Copy size={13} aria-hidden="true" />
                          Duplicate
                        </button>
                        {records.length >= 2 && (
                          <button
                            type="button"
                            onClick={() => toggleCompare(rec.id)}
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                              isComparing
                                ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                                : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <ArrowsLeftRight size={13} aria-hidden="true" />
                            {isComparing ? 'Selected' : 'Compare'}
                          </button>
                        )}
                      </div>

                      {confirmingDelete ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteRecord(rec.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded-md bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-700 transition-colors"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-md border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-xs text-slate-600 dark:text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rec.id)}
                          aria-label={`Delete ${rec.title}`}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-xs text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                        >
                          <Trash size={14} aria-hidden="true" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
