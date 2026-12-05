import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import { LOCAL_STORAGE_KEYS } from './resumeHelpers.ts';
import type {
  ApplicationStatus,
  ApplicationTrackerFields,
  AtsScoreResult,
  CareerLevel,
  LearningProgressEntry,
  LearningStatus,
  SavedResumeRecord,
  SourceType,
  TailorAiOutput,
  UserEditsState,
} from '../types/resume.ts';

function clampString(value: string, maxLen: number): string {
  return (value || '').trim().slice(0, maxLen);
}

export function isPermissionOrAuthError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error || '')).toLowerCase();
  return (
    msg.includes('permission-denied') ||
    msg.includes('permission_denied') ||
    msg.includes('missing or insufficient permissions') ||
    msg.includes('unauthenticated') ||
    msg.includes('unavailable') ||
    msg.includes('the client is offline') ||
    msg.includes('could not reach cloud firestore')
  );
}

function normalizeTrackerRecord(record: SavedResumeRecord): SavedResumeRecord {
  const validStatuses: ApplicationStatus[] = [
    'saved',
    'applied',
    'interviewing',
    'offer',
    'rejected',
  ];
  const status =
    record.applicationStatus && validStatuses.includes(record.applicationStatus)
      ? record.applicationStatus
      : 'saved';
  return {
    ...record,
    applicationStatus: status,
    jobUrl: typeof record.jobUrl === 'string' ? record.jobUrl : '',
    appliedDate: typeof record.appliedDate === 'string' ? record.appliedDate : '',
    notes: typeof record.notes === 'string' ? record.notes : '',
  };
}

export function loadLocalResumeHistory(): SavedResumeRecord[] {
  try {
    let raw = window.localStorage.getItem(LOCAL_STORAGE_KEYS.SAVED_HISTORY);
    if (!raw) {
      const legacy = window.localStorage.getItem(LOCAL_STORAGE_KEYS.LEGACY_LOCAL_HISTORY);
      if (legacy) {
        window.localStorage.setItem(LOCAL_STORAGE_KEYS.SAVED_HISTORY, legacy);
        raw = legacy;
      }
    }
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedResumeRecord[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeTrackerRecord);
  } catch {
    return [];
  }
}

export function saveLocalResumeHistory(records: SavedResumeRecord[]): void {
  try {
    window.localStorage.setItem(
      LOCAL_STORAGE_KEYS.SAVED_HISTORY,
      JSON.stringify(records.slice(0, 50))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function upsertLocalResumeRecord(record: SavedResumeRecord): SavedResumeRecord[] {
  const normalized = normalizeTrackerRecord(record);
  const existing = loadLocalResumeHistory();
  const next = [normalized, ...existing.filter((r) => r.id !== normalized.id)];
  saveLocalResumeHistory(next);
  return next;
}

export function updateLocalResumeTracker(
  recordId: string,
  tracker: ApplicationTrackerFields
): SavedResumeRecord[] {
  const existing = loadLocalResumeHistory();
  const next = existing.map((rec) =>
    rec.id === recordId
      ? {
          ...rec,
          applicationStatus: tracker.applicationStatus,
          jobUrl: clampString(tracker.jobUrl, 500),
          appliedDate: clampString(tracker.appliedDate, 40),
          notes: clampString(tracker.notes, 1000),
          updatedAt: Date.now(),
        }
      : rec
  );
  saveLocalResumeHistory(next);
  return next;
}

export function patchLocalResumeTailoredData(
  recordId: string,
  patch: Partial<TailorAiOutput>
): SavedResumeRecord[] {
  const existing = loadLocalResumeHistory();
  const next = existing.map((rec) =>
    rec.id === recordId
      ? {
          ...rec,
          tailoredData: {
            ...rec.tailoredData,
            ...patch,
          },
          updatedAt: Date.now(),
        }
      : rec
  );
  saveLocalResumeHistory(next);
  return next;
}

export function deleteLocalResumeRecord(recordId: string): SavedResumeRecord[] {
  const existing = loadLocalResumeHistory();
  const next = existing.filter((r) => r.id !== recordId);
  saveLocalResumeHistory(next);
  return next;
}

export function makeSafeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}_${ts}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 96);
}

export function slugifySkillKey(skillName: string): string {
  return (
    skillName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 64) || 'skill'
  );
}

export async function upsertUserProfile(params: {
  uid: string;
  email: string;
  displayName: string;
  defaultCareerLevel: CareerLevel;
  theme: 'light' | 'dark';
}): Promise<boolean> {
  const path = `users/${params.uid}`;
  const ref = doc(db, 'users', params.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: params.uid,
        email: clampString(params.email, 254),
        displayName: clampString(params.displayName || 'ResumeTailor Member', 120),
        defaultCareerLevel: params.defaultCareerLevel,
        theme: params.theme,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName: clampString(params.displayName || 'ResumeTailor Member', 120),
        defaultCareerLevel: params.defaultCareerLevel,
        theme: params.theme,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    if (isPermissionOrAuthError(error)) {
      return false;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveResumeVersion(params: {
  ownerId: string;
  title: string;
  careerLevel: CareerLevel;
  companyName: string;
  roleTitle: string;
  fileName: string;
  sourceType: SourceType;
  rawResumeText: string;
  jobDescription: string;
  originalAts: AtsScoreResult;
  tailoredAts: AtsScoreResult;
  tailoredData: TailorAiOutput;
  userEdits: UserEditsState;
  versionNumber: number;
  parentResumeId?: string;
  isSample: boolean;
  applicationStatus?: ApplicationStatus;
  jobUrl?: string;
  appliedDate?: string;
  notes?: string;
}): Promise<{ id: string; usedLocalFallback: boolean; localRecords?: SavedResumeRecord[] }> {
  const resumeId = makeSafeDocId('res');
  const path = `resumes/${resumeId}`;
  const payload = {
    ownerId: params.ownerId,
    title: clampString(params.title || 'Tailored Resume', 160),
    careerLevel: params.careerLevel,
    companyName: clampString(params.companyName, 120),
    roleTitle: clampString(params.roleTitle, 160),
    fileName: clampString(params.fileName || 'Resume', 180),
    sourceType: params.sourceType,
    rawResumeText: clampString(params.rawResumeText, 60000),
    jobDescription: clampString(params.jobDescription, 30000),
    originalAtsScore: Math.max(0, Math.min(100, Math.round(params.originalAts.totalScore))),
    tailoredAtsScore: Math.max(0, Math.min(100, Math.round(params.tailoredAts.totalScore))),
    originalAts: params.originalAts,
    tailoredAts: params.tailoredAts,
    tailoredData: params.tailoredData,
    userEdits: params.userEdits,
    versionNumber: Math.max(1, Math.min(999, Math.round(params.versionNumber))),
    parentResumeId: clampString(params.parentResumeId || '', 128),
    isSample: Boolean(params.isSample),
    applicationStatus: params.applicationStatus ?? 'saved',
    jobUrl: clampString(params.jobUrl || '', 500),
    appliedDate: clampString(params.appliedDate || '', 40),
    notes: clampString(params.notes || '', 1000),
  };

  try {
    await setDoc(doc(db, 'resumes', resumeId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: resumeId, usedLocalFallback: false };
  } catch (error) {
    if (isPermissionOrAuthError(error)) {
      const localRecord: SavedResumeRecord = {
        id: `local_${resumeId}`,
        ...payload,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      const localRecords = upsertLocalResumeRecord(localRecord);
      return { id: localRecord.id, usedLocalFallback: true, localRecords };
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateResumeEditsInCloud(params: {
  resumeId: string;
  title: string;
  userEdits: UserEditsState;
  tailoredAts: AtsScoreResult;
}): Promise<{ usedLocalFallback: boolean; localRecords?: SavedResumeRecord[] }> {
  const path = `resumes/${params.resumeId}`;
  try {
    await updateDoc(doc(db, 'resumes', params.resumeId), {
      title: clampString(params.title || 'Tailored Resume', 160),
      userEdits: params.userEdits,
      tailoredAtsScore: Math.max(0, Math.min(100, Math.round(params.tailoredAts.totalScore))),
      tailoredAts: params.tailoredAts,
      updatedAt: serverTimestamp(),
    });
    return { usedLocalFallback: false };
  } catch (error) {
    if (isPermissionOrAuthError(error)) {
      const existing = loadLocalResumeHistory();
      const next = existing.map((rec) =>
        rec.id === params.resumeId
          ? {
              ...rec,
              title: clampString(params.title || 'Tailored Resume', 160),
              userEdits: params.userEdits,
              tailoredAtsScore: Math.max(
                0,
                Math.min(100, Math.round(params.tailoredAts.totalScore))
              ),
              tailoredAts: params.tailoredAts,
              updatedAt: Date.now(),
            }
          : rec
      );
      saveLocalResumeHistory(next);
      return { usedLocalFallback: true, localRecords: next };
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateResumeTailoredDataInCloud(params: {
  resumeId: string;
  tailoredData: TailorAiOutput;
}): Promise<{ usedLocalFallback: boolean; localRecords?: SavedResumeRecord[] }> {
  const path = `resumes/${params.resumeId}`;
  try {
    await updateDoc(doc(db, 'resumes', params.resumeId), {
      tailoredData: params.tailoredData,
      updatedAt: serverTimestamp(),
    });
    return { usedLocalFallback: false };
  } catch (error) {
    if (isPermissionOrAuthError(error)) {
      const localRecords = patchLocalResumeTailoredData(params.resumeId, params.tailoredData);
      return { usedLocalFallback: true, localRecords };
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateResumeTrackerInCloud(params: {
  resumeId: string;
  applicationStatus: ApplicationStatus;
  jobUrl: string;
  appliedDate: string;
  notes: string;
}): Promise<{ usedLocalFallback: boolean; localRecords?: SavedResumeRecord[] }> {
  const path = `resumes/${params.resumeId}`;
  const sanitized = {
    applicationStatus: params.applicationStatus,
    jobUrl: clampString(params.jobUrl, 500),
    appliedDate: clampString(params.appliedDate, 40),
    notes: clampString(params.notes, 1000),
  };
  try {
    await updateDoc(doc(db, 'resumes', params.resumeId), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
    return { usedLocalFallback: false };
  } catch (error) {
    if (isPermissionOrAuthError(error)) {
      const localRecords = updateLocalResumeTracker(params.resumeId, sanitized);
      return { usedLocalFallback: true, localRecords };
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserResumes(
  ownerId: string,
  onData: (records: SavedResumeRecord[]) => void,
  onError?: (err: Error, isPermissionFallback: boolean) => void
): Unsubscribe {
  const path = 'resumes';
  const q = query(collection(db, 'resumes'), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    (snapshot) => {
      const records: SavedResumeRecord[] = snapshot.docs.map((d) =>
        normalizeTrackerRecord({
          id: d.id,
          ...(d.data() as Omit<SavedResumeRecord, 'id'>),
        })
      );
      records.sort((a, b) => {
        const ta = (a.updatedAt as { seconds?: number } | undefined)?.seconds ?? 0;
        const tb = (b.updatedAt as { seconds?: number } | undefined)?.seconds ?? 0;
        return tb - ta;
      });
      onData(records);
    },
    (err) => {
      if (isPermissionOrAuthError(err)) {
        onData(loadLocalResumeHistory());
        if (onError) onError(err instanceof Error ? err : new Error(String(err)), true);
        return;
      }
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) {
          onError(wrapped, false);
        }
      }
    }
  );
}

export async function deleteResumeFromCloud(
  resumeId: string
): Promise<{ usedLocalFallback: boolean; localRecords?: SavedResumeRecord[] }> {
  const path = `resumes/${resumeId}`;
  try {
    await deleteDoc(doc(db, 'resumes', resumeId));
    return { usedLocalFallback: false };
  } catch (error) {
    if (isPermissionOrAuthError(error)) {
      const localRecords = deleteLocalResumeRecord(resumeId);
      return { usedLocalFallback: true, localRecords };
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveLearningProgressToCloud(params: {
  ownerId: string;
  skillName: string;
  careerLevel: CareerLevel;
  priority: 'must-have' | 'nice-to-have';
  status: LearningStatus;
}): Promise<boolean> {
  const skillKey = slugifySkillKey(params.skillName);
  const docId = `${params.ownerId}_${skillKey}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  const path = `learningProgress/${docId}`;
  const ref = doc(db, 'learningProgress', docId);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: params.ownerId,
        skillKey,
        skillName: clampString(params.skillName, 120),
        careerLevel: params.careerLevel,
        priority: params.priority,
        status: params.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        skillName: clampString(params.skillName, 120),
        careerLevel: params.careerLevel,
        priority: params.priority,
        status: params.status,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    if (isPermissionOrAuthError(error)) {
      return false;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchLearningProgressFromCloud(
  ownerId: string
): Promise<Record<string, LearningProgressEntry>> {
  const path = 'learningProgress';
  try {
    const q = query(collection(db, 'learningProgress'), where('ownerId', '==', ownerId));
    const snap = await getDocs(q);
    const map: Record<string, LearningProgressEntry> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data() as LearningProgressEntry;
      map[data.skillKey] = { ...data, id: docSnap.id };
    });
    return map;
  } catch (error) {
    if (isPermissionOrAuthError(error)) {
      return {};
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
