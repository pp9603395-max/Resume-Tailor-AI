import type {
  ApprovedResumePayload,
  CareerLevel,
  EditDecision,
  LearningProgressEntry,
  TailorAiOutput,
  UserEditsState,
} from '../types/resume.ts';

export const LOCAL_STORAGE_KEYS = {
  THEME: 'resumetailor_theme',
  LEARNING_PROGRESS: 'resumetailor_learning_progress_v1',
  ROADMAP_CHECKLIST: 'resumetailor_roadmap_checklist_v1',
  ACTIVE_WORKSPACE: 'resumetailor_active_workspace',
  SAVED_HISTORY: 'resumetailor_saved_history',
  // Legacy keys read once for seamless migration
  LEGACY_DRAFT_WORKSPACE: 'resumetailor_draft_workspace_v1',
  LEGACY_LOCAL_HISTORY: 'resumetailor_local_history_v1',
} as const;

export function createInitialUserEdits(tailored: TailorAiOutput): UserEditsState {
  const bullets: Record<string, EditDecision> = {};
  for (const exp of tailored.experience) {
    for (const b of exp.bullets) {
      bullets[b.id] = { choice: 'suggested' };
    }
  }
  for (const proj of tailored.projects) {
    for (const b of proj.bullets) {
      bullets[b.id] = { choice: 'suggested' };
    }
  }

  return {
    summary: { choice: 'suggested' },
    bullets,
    skills: [...tailored.skills],
  };
}

export function resolveDecisionText(
  decision: EditDecision | undefined,
  original: string,
  suggested: string
): string {
  if (!decision || decision.choice === 'suggested') return suggested;
  if (decision.choice === 'original') return original;
  return (decision.customText ?? suggested).trim();
}

export function buildApprovedResume(
  tailored: TailorAiOutput,
  edits: UserEditsState,
  careerLevelOverride?: CareerLevel
): ApprovedResumePayload {
  const summary = resolveDecisionText(
    edits.summary,
    tailored.professionalSummary.original,
    tailored.professionalSummary.suggested
  );

  return {
    careerLevel: careerLevelOverride ?? tailored.careerLevel,
    contact: tailored.contact,
    summary,
    skills: edits.skills.length ? edits.skills : tailored.skills,
    experience: tailored.experience.map((exp) => ({
      role: exp.role,
      company: exp.company,
      dates: exp.dates,
      bullets: exp.bullets.map((b) =>
        resolveDecisionText(edits.bullets[b.id], b.original, b.suggested)
      ),
    })),
    projects: tailored.projects.map((proj) => ({
      name: proj.name,
      technologies: proj.technologies,
      dates: proj.dates,
      bullets: proj.bullets.map((b) =>
        resolveDecisionText(edits.bullets[b.id], b.original, b.suggested)
      ),
    })),
    education: tailored.education,
    activities: tailored.activities,
    certifications: tailored.certifications,
  };
}

export interface WordDiffToken {
  text: string;
  type: 'same' | 'added' | 'removed';
}

/**
 * Lightweight deterministic word-level diff highlighter for Tab 2 Side-by-Side Diff.
 */
export function computeWordDiff(original: string, revised: string): {
  originalTokens: WordDiffToken[];
  revisedTokens: WordDiffToken[];
} {
  const origWords = original.trim().split(/\s+/).filter(Boolean);
  const revWords = revised.trim().split(/\s+/).filter(Boolean);

  const origSet = new Set(origWords.map((w) => w.toLowerCase().replace(/[.,;:!?()]/g, '')));
  const revSet = new Set(revWords.map((w) => w.toLowerCase().replace(/[.,;:!?()]/g, '')));

  const originalTokens: WordDiffToken[] = origWords.map((word) => {
    const clean = word.toLowerCase().replace(/[.,;:!?()]/g, '');
    return {
      text: word,
      type: revSet.has(clean) ? 'same' : 'removed',
    };
  });

  const revisedTokens: WordDiffToken[] = revWords.map((word) => {
    const clean = word.toLowerCase().replace(/[.,;:!?()]/g, '');
    return {
      text: word,
      type: origSet.has(clean) ? 'same' : 'added',
    };
  });

  return { originalTokens, revisedTokens };
}

export function loadLocalLearningProgress(): Record<string, LearningProgressEntry> {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEYS.LEARNING_PROGRESS);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, LearningProgressEntry>;
  } catch {
    return {};
  }
}

export function saveLocalLearningProgress(
  map: Record<string, LearningProgressEntry>
): void {
  try {
    window.localStorage.setItem(
      LOCAL_STORAGE_KEYS.LEARNING_PROGRESS,
      JSON.stringify(map)
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function loadLocalRoadmapChecklist(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEYS.ROADMAP_CHECKLIST);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLocalRoadmapChecklist(map: Record<string, boolean>): void {
  try {
    window.localStorage.setItem(
      LOCAL_STORAGE_KEYS.ROADMAP_CHECKLIST,
      JSON.stringify(map)
    );
  } catch {
    // Ignore storage quota issues
  }
}

export function getCareerOrderDisplay(careerLevel: CareerLevel): string[] {
  if (careerLevel === 'student') {
    return ['Education', 'Skills', 'Projects', 'Work Experience', 'Summary', 'Certifications'];
  }
  if (careerLevel === 'fresher') {
    return ['Summary', 'Skills', 'Projects', 'Work Experience', 'Education', 'Certifications'];
  }
  return ['Summary', 'Skills', 'Work Experience', 'Projects', 'Education', 'Certifications'];
}

export interface CareerStageBlueprint {
  level: CareerLevel;
  title: string;
  pageLength: string;
  sectionOrder: string[];
  recruiterLookFor: string;
  whatToHighlight: string[];
  whatToAvoid: string[];
}

export const CAREER_STAGE_BLUEPRINTS: Record<CareerLevel, CareerStageBlueprint> = {
  student: {
    level: 'student',
    title: 'Student / Intern Blueprint',
    pageLength: '1 page strict (400–650 words)',
    sectionOrder: ['Education', 'Skills', 'Projects', 'Internships & Activities', 'Summary'],
    recruiterLookFor:
      'Strong CS/domain fundamentals, hands-on technical projects with deployed links, coursework relevance, and initiative through hackathons, teaching, or clubs.',
    whatToHighlight: [
      'Degree, expected graduation date, GPA (if >= 3.3), and 4–5 JD-relevant courses',
      '2–3 technical projects showing real stack choices, problem solved, and user/performance metrics',
      'Hackathons, open-source contributions, TA/research roles, and technical leadership',
    ],
    whatToAvoid: [
      'Spilling onto a second page with filler coursework or high school details',
      'Listing passive tasks ("Worked on...", "Responsible for...") without concrete tools or outcomes',
    ],
  },
  fresher: {
    level: 'fresher',
    title: 'Fresher (0–2 Years) Blueprint',
    pageLength: '1 page recommended (450–700 words)',
    sectionOrder: ['Summary', 'Skills', 'Projects & Internships', 'Work Experience', 'Education'],
    recruiterLookFor:
      'Production-readiness: ability to ship full features, write tests, collaborate via Git/CI, and back every listed skill with applied internship or capstone evidence.',
    whatToHighlight: [
      'Targeted 2–3 line summary connecting internship/project execution directly to the role',
      'Internships and capstone projects using X-Y-Z impact bullets (latency, tests, reliability, users)',
      'Core stack grouped cleanly so every skill in Skills appears inside a real bullet',
    ],
    whatToAvoid: [
      'Generic objective statements ("Seeking a challenging role to grow my skills")',
      'Unverified buzzword stuffing in Skills that is never referenced in Projects or Internships',
    ],
  },
  experienced: {
    level: 'experienced',
    title: 'Experienced (3+ Years) Blueprint',
    pageLength: '1–2 pages based on tenure (600–1,050 words)',
    sectionOrder: ['Summary', 'Skills', 'Work Experience', 'Projects', 'Education'],
    recruiterLookFor:
      'Quantified business & engineering impact, system/architecture ownership, cross-functional leadership, scale metrics, and mentorship across production teams.',
    whatToHighlight: [
      'Executive-style summary stating years of experience, domain scale, and core architectural strengths',
      'Work Experience leading with ownership verbs (Architected, Scaled, Spearheaded, Mentored) + KPIs',
      'Production reliability, cost/latency reductions, team enablement, and stakeholder delivery',
    ],
    whatToAvoid: [
      'Burying senior impact beneath early-career college activities or dated entry-level coursework',
      'Duty-list bullets lacking scale, latency, revenue, adoption, or team-scope context',
    ],
  },
};

const MONTH_ABBREV: Record<string, string> = {
  january: 'Jan',
  february: 'Feb',
  march: 'Mar',
  april: 'Apr',
  may: 'May',
  june: 'Jun',
  july: 'Jul',
  august: 'Aug',
  september: 'Sep',
  october: 'Oct',
  november: 'Nov',
  december: 'Dec',
};

export function normalizeAtsDate(raw: string): string {
  if (!raw) return '';
  let out = raw.trim();
  for (const [full, abbr] of Object.entries(MONTH_ABBREV)) {
    out = out.replace(new RegExp(`\\b${full}\\b`, 'gi'), abbr);
  }
  out = out.replace(/\bSept\b\.?/gi, 'Sep');
  out = out.replace(/\s*(?:--|—|–|-|to)\s*/gi, ' \u2013 ');
  out = out.replace(/\bcurrent\b/gi, 'Present');
  return out.replace(/\s{2,}/g, ' ').trim();
}

export function isSafeHttpUrl(raw: string): boolean {
  if (!raw || !raw.trim()) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
