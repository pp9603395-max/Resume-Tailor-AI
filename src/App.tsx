import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowCounterClockwise,
  ChartBar,
  ChatsCircle,
  CheckCircle,
  ClockCounterClockwise,
  Compass,
  FileText,
  FloppyDisk,
  GitDiff,
  GoogleLogo,
  Path,
  SignOut,
  WarningCircle,
} from '@phosphor-icons/react';
import { Moon, Sun } from 'lucide-react';
import { auth, googleAuthProvider } from './lib/firebase.ts';
import { safeFetchJson } from './lib/http.ts';
import {
  deleteLocalResumeRecord,
  deleteResumeFromCloud,
  fetchLearningProgressFromCloud,
  loadLocalResumeHistory,
  patchLocalResumeTailoredData,
  saveLearningProgressToCloud,
  saveLocalResumeHistory,
  saveResumeVersion,
  slugifySkillKey,
  subscribeUserResumes,
  updateLocalResumeTracker,
  updateResumeEditsInCloud,
  updateResumeTailoredDataInCloud,
  updateResumeTrackerInCloud,
  upsertLocalResumeRecord,
  upsertUserProfile,
} from './lib/firestoreStore.ts';
import { SAMPLE_WORKFLOWS } from './lib/sampleData.ts';
import {
  buildApprovedResume,
  createInitialUserEdits,
  loadLocalLearningProgress,
  loadLocalRoadmapChecklist,
  LOCAL_STORAGE_KEYS,
  saveLocalLearningProgress,
  saveLocalRoadmapChecklist,
} from './lib/resumeHelpers.ts';
import type {
  ApplicationTrackerFields,
  AtsScoreResult,
  CareerLevel,
  CareerPrepApiResponse,
  LearningProgressEntry,
  LearningStatus,
  RoadmapApiResponse,
  SavedResumeRecord,
  SkillGapRecommendation,
  SourceType,
  TailorAiOutput,
  TailorApiResponse,
  UserEditsState,
  WorkspaceTab,
} from './types/resume.ts';
import { ErrorBoundary } from './components/ui/ErrorBoundary.tsx';
import { LandingView } from './components/landing/LandingView.tsx';
import { IntakeSection } from './components/workspace/IntakeSection.tsx';
import { ScanningLoader3D } from './components/workspace/ScanningLoader3D.tsx';
import { AtsSeesModal } from './components/workspace/AtsSeesModal.tsx';
import { TabAtsBreakdown } from './components/workspace/TabAtsBreakdown.tsx';
import { TabDiffEditor } from './components/workspace/TabDiffEditor.tsx';
import { TabResumePreview } from './components/workspace/TabResumePreview.tsx';
import { TabSkillRoadmap } from './components/workspace/TabSkillRoadmap.tsx';
import { TabCareerPrep } from './components/workspace/TabCareerPrep.tsx';
import { HistoryDrawer } from './components/workspace/HistoryDrawer.tsx';

const WORKSPACE_TABS: Array<{ id: WorkspaceTab; label: string; icon: typeof ChartBar }> = [
  { id: 'ats', label: 'ATS Score Breakdown', icon: ChartBar },
  { id: 'diff', label: 'Diff & Editor', icon: GitDiff },
  { id: 'preview', label: 'ATS Preview & Export', icon: FileText },
  { id: 'roadmap', label: 'Skill Roadmap', icon: Path },
  { id: 'career', label: 'Cover Letter & Interview', icon: ChatsCircle },
];

type AppView = 'landing' | 'workspace' | 'not-found';

interface AiHealthResponse {
  status: 'ok' | 'error';
  provider: string;
  geminiConnected: boolean;
  message: string;
}

interface WorkspaceDraftSnapshot {
  careerLevel: CareerLevel;
  resumeText: string;
  fileName: string;
  sourceType: SourceType;
  isSample: boolean;
  jobDescription: string;
  companyName: string;
  roleTitle: string;
  activeTab: WorkspaceTab;
  originalAts: AtsScoreResult | null;
  tailoredAts: AtsScoreResult | null;
  tailoredData: TailorAiOutput | null;
  userEdits: UserEditsState | null;
  activeRecordId: string | null;
  activeVersionNumber: number;
}

const VALID_CAREER_LEVELS: CareerLevel[] = ['student', 'fresher', 'experienced'];
const VALID_TABS: WorkspaceTab[] = ['ats', 'diff', 'preview', 'roadmap', 'career'];
const VALID_SOURCES: SourceType[] = ['pdf', 'docx', 'paste', 'sample'];

function resolveViewFromPath(pathname: string): AppView {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/' || clean === '/index.html') return 'landing';
  if (clean === '/workspace' || clean === '/studio') return 'workspace';
  return 'not-found';
}

function loadDraftWorkspace(): Partial<WorkspaceDraftSnapshot> | null {
  try {
    let raw = window.localStorage.getItem(LOCAL_STORAGE_KEYS.ACTIVE_WORKSPACE);
    if (!raw) {
      const legacy = window.localStorage.getItem(LOCAL_STORAGE_KEYS.LEGACY_DRAFT_WORKSPACE);
      if (legacy) {
        window.localStorage.setItem(LOCAL_STORAGE_KEYS.ACTIVE_WORKSPACE, legacy);
        window.localStorage.removeItem(LOCAL_STORAGE_KEYS.LEGACY_DRAFT_WORKSPACE);
        raw = legacy;
      }
    }
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WorkspaceDraftSnapshot>;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export default function App() {
  const prefersReduced = useReducedMotion();
  const initialDraft = useMemo(() => loadDraftWorkspace(), []);

  // Navigation & Theme (Light mode first with full dark parity)
  const [view, setView] = useState<AppView>(() => resolveViewFromPath(window.location.pathname));
  const [confirmReset, setConfirmReset] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = window.localStorage.getItem(LOCAL_STORAGE_KEYS.THEME);
      if (saved === 'light' || saved === 'dark') return saved;
      if (typeof window.matchMedia === 'function') {
        return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
      }
      return 'dark';
    } catch {
      return 'dark';
    }
  });

  // Auth & Cloud Persistence
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudHistory, setCloudHistory] = useState<SavedResumeRecord[]>([]);
  const [cloudFallbackActive, setCloudFallbackActive] = useState(false);
  const [localHistory, setLocalHistory] = useState<SavedResumeRecord[]>(() =>
    loadLocalResumeHistory()
  );
  const [historyOpen, setHistoryOpen] = useState(false);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(
    typeof initialDraft?.activeRecordId === 'string' ? initialDraft.activeRecordId : null
  );
  const [activeVersionNumber, setActiveVersionNumber] = useState(
    typeof initialDraft?.activeVersionNumber === 'number' && initialDraft.activeVersionNumber >= 1
      ? initialDraft.activeVersionNumber
      : 1
  );

  // Intake State (auto-restored from localStorage draft across page refreshes)
  const [careerLevel, setCareerLevel] = useState<CareerLevel>(() =>
    initialDraft?.careerLevel && VALID_CAREER_LEVELS.includes(initialDraft.careerLevel)
      ? initialDraft.careerLevel
      : 'fresher'
  );
  const [resumeText, setResumeText] = useState(
    typeof initialDraft?.resumeText === 'string' ? initialDraft.resumeText : ''
  );
  const [fileName, setFileName] = useState(
    typeof initialDraft?.fileName === 'string' ? initialDraft.fileName : ''
  );
  const [sourceType, setSourceType] = useState<SourceType>(() =>
    initialDraft?.sourceType && VALID_SOURCES.includes(initialDraft.sourceType)
      ? initialDraft.sourceType
      : 'paste'
  );
  const [isSample, setIsSample] = useState(Boolean(initialDraft?.isSample));
  const [jobDescription, setJobDescription] = useState(
    typeof initialDraft?.jobDescription === 'string' ? initialDraft.jobDescription : ''
  );
  const [companyName, setCompanyName] = useState(
    typeof initialDraft?.companyName === 'string' ? initialDraft.companyName : ''
  );
  const [roleTitle, setRoleTitle] = useState(
    typeof initialDraft?.roleTitle === 'string' ? initialDraft.roleTitle : ''
  );
  const [atsSeesOpen, setAtsSeesOpen] = useState(false);

  // Tailoring & Five-Tab Workspace State (auto-restored from localStorage draft)
  const [isTailoring, setIsTailoring] = useState(false);
  const [tailorError, setTailorError] = useState<string | null>(null);
  const [originalAts, setOriginalAts] = useState<AtsScoreResult | null>(
    initialDraft?.originalAts ?? null
  );
  const [tailoredAts, setTailoredAts] = useState<AtsScoreResult | null>(
    initialDraft?.tailoredAts ?? null
  );
  const [tailoredData, setTailoredData] = useState<TailorAiOutput | null>(
    initialDraft?.tailoredData ?? null
  );
  const [userEdits, setUserEdits] = useState<UserEditsState | null>(
    initialDraft?.userEdits ?? null
  );
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() =>
    initialDraft?.activeTab && VALID_TABS.includes(initialDraft.activeTab)
      ? initialDraft.activeTab
      : 'ats'
  );
  const [isRecalculatingAts, setIsRecalculatingAts] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Secondary Staggered Tab State (/api/roadmap & /api/career-prep)
  const [roadmapStatus, setRoadmapStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>(() =>
    initialDraft?.tailoredData?.roleRoadmap ? 'loaded' : 'idle'
  );
  const [roadmapError, setRoadmapError] = useState<string | null>(null);
  const [careerPrepStatus, setCareerPrepStatus] = useState<'idle' | 'loading' | 'loaded' | 'error'>(
    () =>
      initialDraft?.tailoredData?.coverLetter ||
      (initialDraft?.tailoredData?.interviewQuestions?.length ?? 0) > 0
        ? 'loaded'
        : 'idle'
  );
  const [careerPrepError, setCareerPrepError] = useState<string | null>(null);

  // Skill Roadmap Learning Progress & Phased Checklist
  const [learningProgress, setLearningProgress] = useState<Record<string, LearningProgressEntry>>(
    () => loadLocalLearningProgress()
  );
  const [roadmapChecklist, setRoadmapChecklist] = useState<Record<string, boolean>>(() =>
    loadLocalRoadmapChecklist()
  );

  // Live AI Health Status (read-only indicator)
  const [aiHealth, setAiHealth] = useState<AiHealthResponse | null>(null);
  const [aiHealthLoading, setAiHealthLoading] = useState(true);

  const abortRef = useRef<AbortController | null>(null);
  const roadmapAbortRef = useRef<AbortController | null>(null);
  const careerPrepAbortRef = useRef<AbortController | null>(null);
  const staggerTimerRef = useRef<number | null>(null);
  const sessionTokenRef = useRef(0);
  const roadmapInFlightRef = useRef(false);
  const careerPrepInFlightRef = useRef(false);
  const tailoredDataRef = useRef<TailorAiOutput | null>(tailoredData);
  const rescoreTimerRef = useRef<number | null>(null);
  const resultsAnchorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    tailoredDataRef.current = tailoredData;
  }, [tailoredData]);

  const cancelSecondaryFetches = useCallback(() => {
    if (staggerTimerRef.current !== null) {
      window.clearTimeout(staggerTimerRef.current);
      staggerTimerRef.current = null;
    }
    roadmapAbortRef.current?.abort();
    roadmapAbortRef.current = null;
    careerPrepAbortRef.current?.abort();
    careerPrepAbortRef.current = null;
    roadmapInFlightRef.current = false;
    careerPrepInFlightRef.current = false;
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      cancelSecondaryFetches();
    };
  }, [cancelSecondaryFetches]);

  const fetchAiHealth = useCallback(async () => {
    setAiHealthLoading(true);
    try {
      const data = await safeFetchJson<AiHealthResponse>('/api/health');
      setAiHealth(data);
    } catch (err) {
      setAiHealth({
        status: 'error',
        provider: 'gemini',
        geminiConnected: false,
        message:
          err instanceof Error
            ? err.message
            : 'Unable to verify AI connectivity with the server.',
      });
    } finally {
      setAiHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAiHealth();
  }, [fetchAiHealth]);

  const navigateTo = useCallback((nextView: 'landing' | 'workspace') => {
    setView(nextView);
    const targetPath = nextView === 'workspace' ? '/workspace' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({ view: nextView }, '', targetPath);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setView(resolveViewFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Auto-save current workspace state across page refreshes
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const snapshot: WorkspaceDraftSnapshot = {
          careerLevel,
          resumeText,
          fileName,
          sourceType,
          isSample,
          jobDescription,
          companyName,
          roleTitle,
          activeTab,
          originalAts,
          tailoredAts,
          tailoredData,
          userEdits,
          activeRecordId,
          activeVersionNumber,
        };
        window.localStorage.setItem(
          LOCAL_STORAGE_KEYS.ACTIVE_WORKSPACE,
          JSON.stringify(snapshot)
        );
      } catch {
        // Ignore storage quota errors gracefully
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    careerLevel,
    resumeText,
    fileName,
    sourceType,
    isSample,
    jobDescription,
    companyName,
    roleTitle,
    activeTab,
    originalAts,
    tailoredAts,
    tailoredData,
    userEdits,
    activeRecordId,
    activeVersionNumber,
  ]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Sync Tailwind .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEYS.THEME, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        try {
          await upsertUserProfile({
            uid: nextUser.uid,
            email: nextUser.email || '',
            displayName: nextUser.displayName || 'ResumeTailor Member',
            defaultCareerLevel: careerLevel,
            theme,
          });
          const cloudProg = await fetchLearningProgressFromCloud(nextUser.uid);
          setLearningProgress((localPrev) => {
            const merged = { ...localPrev, ...cloudProg };
            saveLocalLearningProgress(merged);
            return merged;
          });
        } catch (err) {
          console.error('Profile / progress sync notice:', err);
        }
      }
    });
    return () => unsub();
  }, []);

  // Subscribe to user's saved resumes in Firestore when signed in (graceful localStorage fallback on permission-denied)
  useEffect(() => {
    if (!authReady || !user) {
      setCloudHistory([]);
      setCloudFallbackActive(false);
      return;
    }
    setCloudFallbackActive(false);
    const unsub = subscribeUserResumes(
      user.uid,
      (records) => {
        setCloudHistory(records);
      },
      (err, isPermissionFallback) => {
        console.error('Resume history sync error:', err.message);
        if (isPermissionFallback) {
          setCloudFallbackActive(true);
          setLocalHistory(loadLocalResumeHistory());
        }
      }
    );
    return () => unsub();
  }, [authReady, user]);

  const approvedResume = useMemo(() => {
    if (!tailoredData || !userEdits) return null;
    return buildApprovedResume(tailoredData, userEdits, careerLevel);
  }, [tailoredData, userEdits, careerLevel]);

  // Debounced deterministic ATS re-score whenever user accepts/rejects/edits bullets in Tab 2
  const handleUserEditsChange = useCallback(
    (nextEdits: UserEditsState) => {
      setUserEdits(nextEdits);
      if (!tailoredData || !jobDescription.trim()) return;

      if (rescoreTimerRef.current) {
        window.clearTimeout(rescoreTimerRef.current);
      }

      const approved = buildApprovedResume(tailoredData, nextEdits, careerLevel);
      setIsRecalculatingAts(true);

      rescoreTimerRef.current = window.setTimeout(async () => {
        try {
          const updatedScore = await safeFetchJson<AtsScoreResult>('/api/ats-score', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              careerLevel,
              jobDescription,
              approvedResume: approved,
            }),
          });
          setTailoredAts(updatedScore);
        } catch {
          // Keep last valid score if offline
        } finally {
          setIsRecalculatingAts(false);
        }
      }, 380);
    },
    [tailoredData, jobDescription, careerLevel]
  );

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleAuthProvider);
      showToast('Signed in with Google. Cloud history & progress sync enabled.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in could not be completed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setActiveRecordId(null);
      showToast('Signed out cleanly.');
    } catch {
      // ignore
    }
  };

  const handleResetWorkspace = useCallback(() => {
    sessionTokenRef.current += 1;
    abortRef.current?.abort();
    cancelSecondaryFetches();
    setIsTailoring(false);
    setTailorError(null);
    setRoadmapStatus('idle');
    setRoadmapError(null);
    setCareerPrepStatus('idle');
    setCareerPrepError(null);
    setResumeText('');
    setFileName('');
    setSourceType('paste');
    setIsSample(false);
    setJobDescription('');
    setCompanyName('');
    setRoleTitle('');
    setOriginalAts(null);
    setTailoredAts(null);
    setTailoredData(null);
    setUserEdits(null);
    setActiveRecordId(null);
    setActiveVersionNumber(1);
    setActiveTab('ats');
    setConfirmReset(false);
    try {
      window.localStorage.removeItem(LOCAL_STORAGE_KEYS.ACTIVE_WORKSPACE);
      window.localStorage.removeItem(LOCAL_STORAGE_KEYS.LEGACY_DRAFT_WORKSPACE);
    } catch {
      // ignore
    }
    showToast('Workspace reset. Saved history remains intact.');
  }, [cancelSecondaryFetches, showToast]);

  const handleLoadSample = useCallback((level: CareerLevel) => {
    const sample = SAMPLE_WORKFLOWS[level];
    setCareerLevel(level);
    setResumeText(sample.resumeText);
    setFileName(sample.fileName);
    setSourceType('sample');
    setIsSample(true);
    setJobDescription(sample.jobDescription);
    setCompanyName(sample.companyName);
    setRoleTitle(sample.roleTitle);
    setTailorError(null);
    setActiveRecordId(null);
    setActiveVersionNumber(1);
    navigateTo('workspace');
    showToast(`Loaded synthetic ${sample.label} sample resume & JD.`);
  }, [navigateTo, showToast]);

  const persistSecondaryPatch = useCallback(
    async (recordId: string | null, patch: Partial<TailorAiOutput>) => {
      if (!recordId) return;
      const updatedLocal = patchLocalResumeTailoredData(recordId, patch);
      setLocalHistory(updatedLocal);

      if (user && !cloudFallbackActive && !recordId.startsWith('local_') && tailoredDataRef.current) {
        try {
          const mergedForCloud: TailorAiOutput = {
            ...tailoredDataRef.current,
            ...patch,
          };
          const cloudRes = await updateResumeTailoredDataInCloud({
            resumeId: recordId,
            tailoredData: mergedForCloud,
          });
          if (cloudRes.usedLocalFallback) {
            setCloudFallbackActive(true);
            if (cloudRes.localRecords) setLocalHistory(cloudRes.localRecords);
          }
        } catch (err) {
          console.error('Secondary cloud patch notice:', err);
        }
      }
    },
    [user, cloudFallbackActive]
  );

  const fetchRoadmapForSession = useCallback(
    async (params: {
      token: number;
      recordId: string | null;
      careerLevel: CareerLevel;
      resumeText: string;
      jobDescription: string;
      companyName: string;
      roleTitle: string;
      missingKeywords: string[];
      matchedKeywords: string[];
    }): Promise<boolean> => {
      if (roadmapInFlightRef.current) return false;
      roadmapInFlightRef.current = true;
      roadmapAbortRef.current?.abort();
      const controller = new AbortController();
      roadmapAbortRef.current = controller;

      setRoadmapStatus('loading');
      setRoadmapError(null);

      try {
        const res = await safeFetchJson<RoadmapApiResponse>('/api/roadmap', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            careerLevel: params.careerLevel,
            resumeText: params.resumeText,
            jobDescription: params.jobDescription,
            companyName: params.companyName,
            roleTitle: params.roleTitle,
            missingKeywords: params.missingKeywords,
            matchedKeywords: params.matchedKeywords,
          }),
        });

        if (sessionTokenRef.current !== params.token) return false;

        const patch: Partial<TailorAiOutput> = {
          skillGaps: res.skillGaps,
          roleRoadmap: res.roleRoadmap,
        };
        setTailoredData((prev) => {
          if (!prev) return prev;
          const next = { ...prev, ...patch };
          tailoredDataRef.current = next;
          return next;
        });
        setRoadmapStatus('loaded');
        void persistSecondaryPatch(params.recordId, patch);
        return true;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return false;
        if (sessionTokenRef.current !== params.token) return false;
        setRoadmapStatus('error');
        setRoadmapError(
          err instanceof Error ? err.message : 'Unable to generate 4-phase role roadmap right now.'
        );
        return false;
      } finally {
        roadmapInFlightRef.current = false;
      }
    },
    [persistSecondaryPatch]
  );

  const fetchCareerPrepForSession = useCallback(
    async (params: {
      token: number;
      recordId: string | null;
      careerLevel: CareerLevel;
      resumeText: string;
      jobDescription: string;
      companyName: string;
      roleTitle: string;
      missingKeywords: string[];
      matchedKeywords: string[];
    }): Promise<boolean> => {
      if (careerPrepInFlightRef.current) return false;
      careerPrepInFlightRef.current = true;
      careerPrepAbortRef.current?.abort();
      const controller = new AbortController();
      careerPrepAbortRef.current = controller;

      setCareerPrepStatus('loading');
      setCareerPrepError(null);

      try {
        const res = await safeFetchJson<CareerPrepApiResponse>('/api/career-prep', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            careerLevel: params.careerLevel,
            resumeText: params.resumeText,
            jobDescription: params.jobDescription,
            companyName: params.companyName,
            roleTitle: params.roleTitle,
            missingKeywords: params.missingKeywords,
            matchedKeywords: params.matchedKeywords,
          }),
        });

        if (sessionTokenRef.current !== params.token) return false;

        const patch: Partial<TailorAiOutput> = {
          coverLetter: res.coverLetter,
          linkedinHeadline: res.linkedinHeadline,
          linkedinAbout: res.linkedinAbout,
          coldEmail: res.coldEmail,
          referralDm: res.referralDm,
          outreachDirect: res.outreachDirect,
          interviewQuestions: res.interviewQuestions,
        };
        setTailoredData((prev) => {
          if (!prev) return prev;
          const next = { ...prev, ...patch };
          tailoredDataRef.current = next;
          return next;
        });
        setCareerPrepStatus('loaded');
        void persistSecondaryPatch(params.recordId, patch);
        return true;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return false;
        if (sessionTokenRef.current !== params.token) return false;
        setCareerPrepStatus('error');
        setCareerPrepError(
          err instanceof Error
            ? err.message
            : 'Unable to generate cover letter & interview prep right now.'
        );
        return false;
      } finally {
        careerPrepInFlightRef.current = false;
      }
    },
    [persistSecondaryPatch]
  );

  const triggerRoadmapNow = useCallback(() => {
    if (!tailoredData || !resumeText.trim() || !jobDescription.trim()) return;
    void fetchRoadmapForSession({
      token: sessionTokenRef.current,
      recordId: activeRecordId,
      careerLevel,
      resumeText,
      jobDescription,
      companyName,
      roleTitle,
      missingKeywords: tailoredAts?.missingKeywords ?? tailoredData.missingKeywords ?? [],
      matchedKeywords: tailoredAts?.matchedKeywords ?? tailoredData.matchedKeywords ?? [],
    });
  }, [
    tailoredData,
    resumeText,
    jobDescription,
    activeRecordId,
    careerLevel,
    companyName,
    roleTitle,
    tailoredAts,
    fetchRoadmapForSession,
  ]);

  const triggerCareerPrepNow = useCallback(() => {
    if (!tailoredData || !resumeText.trim() || !jobDescription.trim()) return;
    void fetchCareerPrepForSession({
      token: sessionTokenRef.current,
      recordId: activeRecordId,
      careerLevel,
      resumeText,
      jobDescription,
      companyName,
      roleTitle,
      missingKeywords: tailoredAts?.missingKeywords ?? tailoredData.missingKeywords ?? [],
      matchedKeywords: tailoredAts?.matchedKeywords ?? tailoredData.matchedKeywords ?? [],
    });
  }, [
    tailoredData,
    resumeText,
    jobDescription,
    activeRecordId,
    careerLevel,
    companyName,
    roleTitle,
    tailoredAts,
    fetchCareerPrepForSession,
  ]);

  const handleSelectTab = useCallback(
    (nextTab: WorkspaceTab) => {
      setActiveTab(nextTab);
      if (nextTab === 'roadmap' && roadmapStatus === 'idle' && !tailoredData?.roleRoadmap) {
        triggerRoadmapNow();
      } else if (
        nextTab === 'career' &&
        careerPrepStatus === 'idle' &&
        !tailoredData?.coverLetter &&
        (tailoredData?.interviewQuestions?.length ?? 0) === 0
      ) {
        triggerCareerPrepNow();
      }
    },
    [roadmapStatus, careerPrepStatus, tailoredData, triggerRoadmapNow, triggerCareerPrepNow]
  );

  const handleRunTailor = async () => {
    if (isTailoring) return;
    setTailorError(null);
    if (resumeText.trim().length < 60) {
      setTailorError('Please upload a resume or paste at least 60 characters of resume content.');
      return;
    }
    if (jobDescription.trim().length < 40) {
      setTailorError('Please paste a target job description (at least 40 characters).');
      return;
    }

    sessionTokenRef.current += 1;
    const currentToken = sessionTokenRef.current;

    abortRef.current?.abort();
    cancelSecondaryFetches();
    const controller = new AbortController();
    abortRef.current = controller;

    setRoadmapStatus('idle');
    setRoadmapError(null);
    setCareerPrepStatus('idle');
    setCareerPrepError(null);
    setIsTailoring(true);

    try {
      const data = await safeFetchJson<TailorApiResponse>('/api/tailor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          careerLevel,
          resumeText,
          jobDescription,
          companyName,
          roleTitle,
        }),
      });

      if (sessionTokenRef.current !== currentToken) return;

      const initialEdits = createInitialUserEdits(data.tailored);
      setOriginalAts(data.originalAts);
      setTailoredAts(data.tailoredAts);
      setTailoredData(data.tailored);
      tailoredDataRef.current = data.tailored;
      setUserEdits(initialEdits);
      setActiveTab('ats');
      setActiveVersionNumber(1);

      const autoTitle = [
        roleTitle.trim() || data.tailored.contact.name || 'Tailored Resume',
        companyName.trim() ? `@ ${companyName.trim()}` : '',
      ]
        .filter(Boolean)
        .join(' ');

      const nowMs = Date.now();
      let savedId = `local_${nowMs}`;

      if (user && !cloudFallbackActive) {
        try {
          const cloudRes = await saveResumeVersion({
            ownerId: user.uid,
            title: autoTitle,
            careerLevel,
            companyName,
            roleTitle,
            fileName: fileName || 'Resume.txt',
            sourceType,
            rawResumeText: resumeText,
            jobDescription,
            originalAts: data.originalAts,
            tailoredAts: data.tailoredAts,
            tailoredData: data.tailored,
            userEdits: initialEdits,
            versionNumber: 1,
            isSample,
            applicationStatus: 'saved',
          });
          savedId = cloudRes.id;
          if (cloudRes.usedLocalFallback) {
            setCloudFallbackActive(true);
            if (cloudRes.localRecords) {
              setLocalHistory(cloudRes.localRecords);
            }
          }
        } catch (saveErr) {
          console.error('Auto-save to cloud notice:', saveErr);
        }
      }

      // Always persist the completed session in resumetailor_saved_history
      const localSnapshot: SavedResumeRecord = {
        id: savedId,
        ownerId: user?.uid || 'local',
        title: autoTitle,
        careerLevel,
        companyName,
        roleTitle,
        fileName: fileName || 'Resume.txt',
        sourceType,
        rawResumeText: resumeText,
        jobDescription,
        originalAtsScore: data.originalAts.totalScore,
        tailoredAtsScore: data.tailoredAts.totalScore,
        originalAts: data.originalAts,
        tailoredAts: data.tailoredAts,
        tailoredData: data.tailored,
        userEdits: initialEdits,
        versionNumber: 1,
        parentResumeId: '',
        isSample,
        applicationStatus: 'saved',
        jobUrl: '',
        appliedDate: '',
        notes: '',
        createdAt: nowMs,
        updatedAt: nowMs,
      };
      setLocalHistory(upsertLocalResumeRecord(localSnapshot));
      setActiveRecordId(savedId);

      // Stagger secondary AI calls by 1.5s sequentially to avoid free-tier 429 bursts
      const secondaryPayload = {
        token: currentToken,
        recordId: savedId,
        careerLevel,
        resumeText,
        jobDescription,
        companyName,
        roleTitle,
        missingKeywords: data.tailoredAts.missingKeywords,
        matchedKeywords: data.tailoredAts.matchedKeywords,
      };

      staggerTimerRef.current = window.setTimeout(async () => {
        if (sessionTokenRef.current !== currentToken) return;
        if (!tailoredDataRef.current?.roleRoadmap && !roadmapInFlightRef.current) {
          await fetchRoadmapForSession(secondaryPayload);
        }
        if (sessionTokenRef.current !== currentToken) return;
        staggerTimerRef.current = window.setTimeout(() => {
          if (sessionTokenRef.current !== currentToken) return;
          const alreadyLoadedCareer = Boolean(
            tailoredDataRef.current?.coverLetter ||
              (tailoredDataRef.current?.interviewQuestions?.length ?? 0) > 0
          );
          if (!alreadyLoadedCareer && !careerPrepInFlightRef.current) {
            void fetchCareerPrepForSession(secondaryPayload);
          }
        }, 1500);
      }, 1500);

      window.setTimeout(() => {
        resultsAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setTailorError('Tailoring request was cancelled.');
      } else {
        setTailorError(
          err instanceof Error ? err.message : 'Unable to tailor resume right now. Please retry.'
        );
      }
    } finally {
      setIsTailoring(false);
    }
  };

  const handleCancelTailor = () => {
    abortRef.current?.abort();
    setIsTailoring(false);
  };

  const handleSaveVersion = async () => {
    if (!originalAts || !tailoredAts || !tailoredData || !userEdits) return;
    setIsSaving(true);
    const title = [
      roleTitle || tailoredData.contact.name || 'Tailored Resume',
      companyName ? `@ ${companyName}` : '',
    ]
      .filter(Boolean)
      .join(' ');

    const useCloud = Boolean(user && !cloudFallbackActive);

    try {
      if (useCloud && user) {
        if (activeRecordId && !activeRecordId.startsWith('local_')) {
          const res = await updateResumeEditsInCloud({
            resumeId: activeRecordId,
            title,
            userEdits,
            tailoredAts,
          });
          if (res.usedLocalFallback) {
            setCloudFallbackActive(true);
            if (res.localRecords) setLocalHistory(res.localRecords);
            showToast('Saved locally (cloud permission fallback active).');
          } else {
            showToast('Saved updated edits to your cloud history.');
          }
        } else {
          const res = await saveResumeVersion({
            ownerId: user.uid,
            title,
            careerLevel,
            companyName,
            roleTitle,
            fileName: fileName || 'Resume.txt',
            sourceType,
            rawResumeText: resumeText,
            jobDescription,
            originalAts,
            tailoredAts,
            tailoredData,
            userEdits,
            versionNumber: activeVersionNumber,
            isSample,
            applicationStatus: 'saved',
          });
          setActiveRecordId(res.id);
          if (res.usedLocalFallback) {
            setCloudFallbackActive(true);
            if (res.localRecords) setLocalHistory(res.localRecords);
            showToast('Saved locally (cloud permission fallback active).');
          } else {
            showToast('Saved resume version to cloud history.');
          }
        }
      } else {
        const existingLocal = localHistory.find((r) => r.id === activeRecordId);
        const localRecord: SavedResumeRecord = {
          id: activeRecordId || `local_${Date.now()}`,
          ownerId: user?.uid || 'local',
          title,
          careerLevel,
          companyName,
          roleTitle,
          fileName: fileName || 'Resume.txt',
          sourceType,
          rawResumeText: resumeText,
          jobDescription,
          originalAtsScore: originalAts.totalScore,
          tailoredAtsScore: tailoredAts.totalScore,
          originalAts,
          tailoredAts,
          tailoredData,
          userEdits,
          versionNumber: activeVersionNumber,
          parentResumeId: existingLocal?.parentResumeId || '',
          isSample,
          applicationStatus: existingLocal?.applicationStatus ?? 'saved',
          jobUrl: existingLocal?.jobUrl ?? '',
          appliedDate: existingLocal?.appliedDate ?? '',
          notes: existingLocal?.notes ?? '',
          updatedAt: Date.now(),
        };
        setLocalHistory((prev) => {
          const next = [localRecord, ...prev.filter((r) => r.id !== localRecord.id)];
          saveLocalResumeHistory(next);
          return next;
        });
        setActiveRecordId(localRecord.id);
        showToast(
          user
            ? 'Saved locally (cloud fallback active).'
            : 'Saved locally. Sign in with Google to sync to cloud.'
        );
      }
    } catch (err) {
      setTailorError(err instanceof Error ? err.message : 'Failed to save version.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadRecord = (record: SavedResumeRecord) => {
    sessionTokenRef.current += 1;
    cancelSecondaryFetches();
    setCareerLevel(record.careerLevel);
    setResumeText(record.rawResumeText);
    setFileName(record.fileName);
    setSourceType(record.sourceType);
    setIsSample(record.isSample);
    setJobDescription(record.jobDescription);
    setCompanyName(record.companyName);
    setRoleTitle(record.roleTitle);
    setOriginalAts(record.originalAts);
    setTailoredAts(record.tailoredAts);
    setTailoredData(record.tailoredData);
    tailoredDataRef.current = record.tailoredData;
    setUserEdits(record.userEdits || createInitialUserEdits(record.tailoredData));
    setActiveRecordId(record.id);
    setActiveVersionNumber(record.versionNumber || 1);
    setRoadmapStatus(record.tailoredData?.roleRoadmap ? 'loaded' : 'idle');
    setRoadmapError(null);
    setCareerPrepStatus(
      record.tailoredData?.coverLetter || (record.tailoredData?.interviewQuestions?.length ?? 0) > 0
        ? 'loaded'
        : 'idle'
    );
    setCareerPrepError(null);
    setActiveTab('ats');
    navigateTo('workspace');
    showToast(`Restored "${record.title}" (v${record.versionNumber || 1}).`);
  };

  const handleDuplicateRecord = async (record: SavedResumeRecord) => {
    const nextVersion = (record.versionNumber || 1) + 1;
    const dupTitle = `${record.title} (v${nextVersion})`;
    const useCloud = Boolean(user && !cloudFallbackActive);
    try {
      if (useCloud && user) {
        const res = await saveResumeVersion({
          ownerId: user.uid,
          title: dupTitle,
          careerLevel: record.careerLevel,
          companyName: record.companyName,
          roleTitle: record.roleTitle,
          fileName: record.fileName,
          sourceType: record.sourceType,
          rawResumeText: record.rawResumeText,
          jobDescription: record.jobDescription,
          originalAts: record.originalAts,
          tailoredAts: record.tailoredAts,
          tailoredData: record.tailoredData,
          userEdits: record.userEdits,
          versionNumber: nextVersion,
          parentResumeId: record.id,
          isSample: record.isSample,
          applicationStatus: record.applicationStatus ?? 'saved',
          jobUrl: record.jobUrl ?? '',
          appliedDate: record.appliedDate ?? '',
          notes: record.notes ?? '',
        });
        setActiveRecordId(res.id);
        if (res.usedLocalFallback) {
          setCloudFallbackActive(true);
          if (res.localRecords) setLocalHistory(res.localRecords);
        }
        showToast(`Duplicated as "${dupTitle}".`);
      } else {
        const dup: SavedResumeRecord = {
          ...record,
          id: `local_${Date.now()}`,
          title: dupTitle,
          versionNumber: nextVersion,
          parentResumeId: record.id,
          updatedAt: Date.now(),
        };
        setLocalHistory((prev) => {
          const next = [dup, ...prev];
          saveLocalResumeHistory(next);
          return next;
        });
        showToast(`Duplicated locally as "${dupTitle}".`);
      }
    } catch (err) {
      setTailorError(err instanceof Error ? err.message : 'Unable to duplicate version.');
    }
  };

  const handleUpdateTracker = async (
    recordId: string,
    tracker: ApplicationTrackerFields
  ) => {
    const useCloud = Boolean(user && !cloudFallbackActive && !recordId.startsWith('local_'));
    try {
      if (useCloud) {
        const res = await updateResumeTrackerInCloud({
          resumeId: recordId,
          ...tracker,
        });
        if (res.usedLocalFallback) {
          setCloudFallbackActive(true);
          if (res.localRecords) setLocalHistory(res.localRecords);
          showToast('Tracker updated locally (cloud fallback active).');
        } else {
          showToast('Application tracker updated.');
        }
      } else {
        const next = updateLocalResumeTracker(recordId, tracker);
        setLocalHistory(next);
        showToast('Application tracker updated locally.');
      }
    } catch (err) {
      setTailorError(err instanceof Error ? err.message : 'Unable to update application tracker.');
    }
  };

  const handleDeleteRecord = async (recordId: string) => {
    const useCloud = Boolean(user && !cloudFallbackActive && !recordId.startsWith('local_'));
    try {
      if (useCloud) {
        const res = await deleteResumeFromCloud(recordId);
        if (res.usedLocalFallback) {
          setCloudFallbackActive(true);
          if (res.localRecords) setLocalHistory(res.localRecords);
        } else {
          setLocalHistory(deleteLocalResumeRecord(recordId));
        }
      } else {
        const next = deleteLocalResumeRecord(recordId);
        setLocalHistory(next);
      }
      if (activeRecordId === recordId) {
        setActiveRecordId(null);
      }
      showToast('Deleted resume version.');
    } catch (err) {
      setTailorError(err instanceof Error ? err.message : 'Unable to delete version.');
    }
  };

  const handleToggleRoadmapItem = useCallback((itemKey: string) => {
    setRoadmapChecklist((prev) => {
      const next = { ...prev, [itemKey]: !prev[itemKey] };
      saveLocalRoadmapChecklist(next);
      return next;
    });
  }, []);

  const handleUpdateLearningStatus = async (
    skill: SkillGapRecommendation,
    status: LearningStatus
  ) => {
    const skillKey = slugifySkillKey(skill.skillName);
    const entry: LearningProgressEntry = {
      skillKey,
      skillName: skill.skillName,
      careerLevel,
      priority: skill.priority,
      status,
      updatedAtMs: Date.now(),
    };

    setLearningProgress((prev) => {
      const next = { ...prev, [skillKey]: entry };
      saveLocalLearningProgress(next);
      return next;
    });

    if (user) {
      try {
        await saveLearningProgressToCloud({
          ownerId: user.uid,
          skillName: skill.skillName,
          careerLevel,
          priority: skill.priority,
          status,
        });
      } catch (err) {
        console.error('Learning progress cloud sync error:', err);
      }
    }
  };

  const storageMode: 'cloud' | 'local' | 'local-fallback' =
    user && !cloudFallbackActive ? 'cloud' : user && cloudFallbackActive ? 'local-fallback' : 'local';
  const activeHistoryList = storageMode === 'cloud' ? cloudHistory : localHistory;
  const wordCount = resumeText.trim() ? resumeText.trim().split(/\s+/).length : 0;

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col overflow-x-clip bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
        {/* Strict 3-Zone Top Bar Contract */}
        <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-sm no-print">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 lg:px-8">
            {/* Zone 1: Single-element Brand Wordmark */}
            <button
              type="button"
              onClick={() => navigateTo('landing')}
              className="font-display text-lg font-bold tracking-tight text-slate-950 dark:text-white whitespace-nowrap shrink-0"
            >
              ResumeTailor AI
            </button>

            {/* Zone 2: 4 Clean Single-Line Text Navigation Links */}
            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
            >
              <button
                type="button"
                onClick={() => navigateTo('landing')}
                className={`transition-colors hover:text-slate-950 dark:hover:text-white whitespace-nowrap shrink-0 ${
                  view === 'landing' ? 'text-indigo-700 dark:text-indigo-400 font-semibold' : ''
                }`}
              >
                Overview
              </button>
              <button
                type="button"
                onClick={() => navigateTo('workspace')}
                className={`transition-colors hover:text-slate-950 dark:hover:text-white whitespace-nowrap shrink-0 ${
                  view === 'workspace' ? 'text-indigo-700 dark:text-indigo-400 font-semibold' : ''
                }`}
              >
                Workspace
              </button>
              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                className="transition-colors hover:text-slate-950 dark:hover:text-white whitespace-nowrap shrink-0"
              >
                History ({activeHistoryList.length})
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 transition-colors hover:text-slate-950 dark:hover:text-white whitespace-nowrap shrink-0"
                >
                  <span className="max-w-[120px] truncate">{user.displayName || user.email}</span>
                  <SignOut size={14} aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSignIn}
                  className="transition-colors hover:text-slate-950 dark:hover:text-white whitespace-nowrap shrink-0"
                >
                  Sign In
                </button>
              )}
            </nav>

            {/* Zone 3: Read-Only Live AI Status Pill + Primary CTA */}
            <div className="flex items-center gap-2.5 shrink-0">
              <div
                tabIndex={0}
                role="status"
                aria-label={
                  aiHealthLoading && !aiHealth
                    ? 'Checking AI status'
                    : aiHealth?.status === 'ok'
                      ? `AI Online: ${aiHealth.message}`
                      : `AI Offline: ${aiHealth?.message || 'AI service unavailable'}`
                }
                className="group relative inline-flex cursor-default items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    aiHealthLoading && !aiHealth
                      ? 'bg-slate-400 animate-pulse'
                      : aiHealth?.status === 'ok'
                        ? 'bg-emerald-500'
                        : 'bg-red-500'
                  }`}
                />
                <span>
                  {aiHealthLoading && !aiHealth
                    ? 'Checking AI...'
                    : aiHealth?.status === 'ok'
                      ? 'AI Online'
                      : 'AI Offline'}
                </span>

                <div
                  role="tooltip"
                  className="pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 transition-opacity duration-150 absolute right-0 top-full mt-2 w-64 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5 text-left text-[11px] leading-relaxed text-slate-600 dark:text-slate-300 shadow-lg z-50 whitespace-normal"
                >
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    {aiHealth?.status === 'ok'
                      ? `AI Online (${aiHealth.provider === 'openai' ? 'OpenAI' : 'Gemini'})`
                      : aiHealthLoading && !aiHealth
                        ? 'Checking AI connectivity...'
                        : 'AI Offline'}
                  </p>
                  <p className="mt-1">
                    {aiHealth?.message || 'Verifying server AI provider connection.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                aria-label={`Switch to ${theme === 'light' ? 'night (dark)' : 'light'} mode`}
                title={`Switch to ${theme === 'light' ? 'night (dark)' : 'light'} mode`}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                {theme === 'light' ? (
                  <>
                    <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Night</span>
                  </>
                ) : (
                  <>
                    <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Light</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => navigateTo('workspace')}
                className="rounded-lg bg-indigo-700 dark:bg-indigo-600 px-3.5 sm:px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
              >
                {view === 'workspace' ? 'Tailoring Studio' : 'Start Tailoring'}
              </button>
            </div>
          </div>
        </header>

        {/* Subtle Feedback Toast */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-white dark:bg-slate-900 px-4 py-3 text-xs font-medium text-slate-900 dark:text-slate-100 shadow-lg no-print"
          >
            <CheckCircle
              size={16}
              weight="fill"
              aria-hidden="true"
              className="text-emerald-600 dark:text-emerald-400 shrink-0"
            />
            <span>{toastMessage}</span>
          </div>
        )}

        {authError && (
          <div className="mx-auto mt-4 w-full max-w-7xl px-4 sm:px-6 lg:px-8 no-print">
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-xs text-red-800 dark:text-red-200"
            >
              <div className="flex items-center gap-2">
                <WarningCircle size={16} aria-hidden="true" className="shrink-0" />
                <span>{authError}</span>
              </div>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                className="font-medium underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8">
          {view === 'not-found' ? (
            <section className="mx-auto flex max-w-lg flex-col items-center justify-center py-24 text-center space-y-5">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-400">
                <Compass size={28} weight="duotone" aria-hidden="true" />
              </div>
              <div className="space-y-2">
                <p className="font-mono text-xs font-semibold uppercase tracking-widest text-indigo-700 dark:text-indigo-400">
                  404 · Page Not Found
                </p>
                <h1 className="font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                  We couldn&apos;t find that page
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  The URL you opened does not exist in ResumeTailor AI. Return home or jump straight into your auto-saved optimization workspace.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => navigateTo('landing')}
                  className="rounded-lg bg-indigo-700 dark:bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-800 dark:hover:bg-indigo-500 transition-colors"
                >
                  Return to Home
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('workspace')}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  Open Workspace
                </button>
              </div>
            </section>
          ) : view === 'landing' ? (
            <LandingView
              theme={theme}
              onStartWorkspace={() => navigateTo('workspace')}
              onStartWithSample={handleLoadSample}
            />
          ) : (
            <div className="py-8 space-y-10">
              {/* Workspace Utility Bar (Contextual Controls + Reset + Theme Switch + History + Auth) */}
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5 no-print">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Workspace / {careerLevel.charAt(0).toUpperCase() + careerLevel.slice(1)} Mode
                    {roleTitle ? ` / ${roleTitle}` : ''}
                  </p>
                  <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-slate-950 dark:text-white">
                    ATS Resume Optimization Studio
                  </h1>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    <ClockCounterClockwise size={15} aria-hidden="true" />
                    History ({activeHistoryList.length})
                  </button>

                  {(resumeText.trim() || jobDescription.trim() || tailoredData) && (
                    confirmReset ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleResetWorkspace}
                          className="rounded-lg bg-red-600 px-3 py-2 text-xs font-medium text-white hover:bg-red-700 transition-colors whitespace-nowrap"
                        >
                          Confirm Reset
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                      >
                        <ArrowCounterClockwise size={14} aria-hidden="true" />
                        Reset / Start Fresh
                      </button>
                    )
                  )}

                  {tailoredData && (
                    <button
                      type="button"
                      onClick={handleSaveVersion}
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 px-3.5 py-2 text-xs font-medium text-indigo-800 dark:text-indigo-200 hover:bg-indigo-100/80 dark:hover:bg-indigo-950/70 disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      <FloppyDisk size={15} aria-hidden="true" />
                      {isSaving ? 'Saving...' : activeRecordId ? 'Update Saved Version' : 'Save Version'}
                    </button>
                  )}

                  {!user && (
                    <button
                      type="button"
                      onClick={handleSignIn}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                    >
                      <GoogleLogo size={14} weight="bold" aria-hidden="true" />
                      Sign In
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                    aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
                  >
                    {theme === 'light' ? (
                      <>
                        <Moon size={15} aria-hidden="true" />
                        Dark
                      </>
                    ) : (
                      <>
                        <Sun size={15} aria-hidden="true" />
                        Light
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Intake Stage */}
              <div className="no-print">
                <IntakeSection
                  careerLevel={careerLevel}
                  onSelectCareerLevel={setCareerLevel}
                  onLoadSample={handleLoadSample}
                  resumeText={resumeText}
                  onChangeResumeText={(txt, meta) => {
                    setResumeText(txt);
                    if (meta?.fileName !== undefined) setFileName(meta.fileName);
                    if (meta?.sourceType !== undefined) setSourceType(meta.sourceType);
                    if (meta?.isSample !== undefined) setIsSample(meta.isSample);
                  }}
                  fileName={fileName}
                  sourceType={sourceType}
                  isSample={isSample}
                  jobDescription={jobDescription}
                  onChangeJobDescription={setJobDescription}
                  companyName={companyName}
                  onChangeCompanyName={setCompanyName}
                  roleTitle={roleTitle}
                  onChangeRoleTitle={setRoleTitle}
                  onOpenAtsSees={() => setAtsSeesOpen(true)}
                  onRunTailor={handleRunTailor}
                  isTailoring={isTailoring}
                  errorMessage={tailorError}
                />
              </div>

              {/* 3D Scanning Loader while /api/tailor runs */}
              {isTailoring && (
                <div ref={resultsAnchorRef}>
                  <ScanningLoader3D
                    roleTitle={roleTitle}
                    companyName={companyName}
                    onCancel={handleCancelTailor}
                  />
                </div>
              )}

              {/* Five-Tab Results Workspace */}
              {!isTailoring && originalAts && tailoredAts && tailoredData && userEdits && approvedResume && (
                <div ref={resultsAnchorRef} className="space-y-6 pt-2">
                  {/* Segmented 5-Tab Bar */}
                  <div
                    role="tablist"
                    aria-label="Resume tailoring workspace tabs"
                    className="flex gap-1.5 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1.5 no-print"
                  >
                    {WORKSPACE_TABS.map((tab) => {
                      const active = activeTab === tab.id;
                      const Icon = tab.icon;
                      return (
                        <button
                          key={tab.id}
                          role="tab"
                          type="button"
                          aria-selected={active}
                          onClick={() => handleSelectTab(tab.id)}
                          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-indigo-700 dark:bg-indigo-600 text-white'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-950 dark:hover:text-white'
                          }`}
                        >
                          <Icon size={15} weight={active ? 'fill' : 'regular'} aria-hidden="true" />
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Animated Tab Viewport */}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeTab}
                      initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? undefined : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    >
                      {activeTab === 'ats' && (
                        <TabAtsBreakdown
                          originalAts={originalAts}
                          tailoredAts={tailoredAts}
                          isRecalculating={isRecalculatingAts}
                          onNavigateTab={(t) => handleSelectTab(t)}
                        />
                      )}

                      {activeTab === 'diff' && (
                        <TabDiffEditor
                          tailored={tailoredData}
                          edits={userEdits}
                          onChangeEdits={handleUserEditsChange}
                          onSaveVersion={handleSaveVersion}
                          isSaving={isSaving}
                          isAuthenticated={Boolean(user)}
                        />
                      )}

                      {activeTab === 'preview' && (
                        <TabResumePreview approvedResume={approvedResume} />
                      )}

                      {activeTab === 'roadmap' && (
                        <TabSkillRoadmap
                          skillGaps={tailoredData.skillGaps}
                          roleRoadmap={tailoredData.roleRoadmap}
                          roleTitle={roleTitle}
                          careerLevel={careerLevel}
                          progressMap={learningProgress}
                          onUpdateStatus={handleUpdateLearningStatus}
                          roadmapChecklist={roadmapChecklist}
                          onToggleRoadmapItem={handleToggleRoadmapItem}
                          isAuthenticated={Boolean(user)}
                          isLoading={roadmapStatus === 'loading'}
                          errorMessage={roadmapError}
                          onRetry={triggerRoadmapNow}
                        />
                      )}

                      {activeTab === 'career' && (
                        <TabCareerPrep
                          tailored={tailoredData}
                          companyName={companyName}
                          roleTitle={roleTitle}
                          resumeText={resumeText}
                          jobDescription={jobDescription}
                          careerLevel={careerLevel}
                          isLoading={careerPrepStatus === 'loading'}
                          errorMessage={careerPrepError}
                          onRetry={triggerCareerPrepNow}
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              )}
            </div>
          )}
        </main>

        {/* Quiet Utility Footer */}
        <footer className="mt-16 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 no-print">
          <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <div className="space-y-1">
              <p className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                ResumeTailor AI
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ATS scores are deterministic compatibility estimates, not official commercial ATS scores. Candidate facts are never fabricated.
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Your resume is processed solely for AI tailoring and is never shared with third parties.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
              <button
                type="button"
                onClick={() => navigateTo('workspace')}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                Workspace
              </button>
              <button
                type="button"
                onClick={() => setHistoryOpen(true)}
                className="hover:text-slate-950 dark:hover:text-white transition-colors"
              >
                Saved Versions
              </button>
            </div>
          </div>
        </footer>

        {/* Modals & Drawers */}
        <AtsSeesModal
          open={atsSeesOpen}
          onClose={() => setAtsSeesOpen(false)}
          rawText={resumeText}
          fileName={fileName || 'Resume'}
          wordCount={wordCount}
          charCount={resumeText.length}
        />

        <HistoryDrawer
          open={historyOpen}
          onClose={() => setHistoryOpen(false)}
          records={activeHistoryList}
          activeRecordId={activeRecordId}
          isAuthenticated={Boolean(user)}
          storageMode={storageMode}
          onSignIn={handleSignIn}
          onLoadRecord={handleLoadRecord}
          onDuplicateRecord={handleDuplicateRecord}
          onDeleteRecord={handleDeleteRecord}
          onUpdateTracker={handleUpdateTracker}
        />
      </div>
    </ErrorBoundary>
  );
}
