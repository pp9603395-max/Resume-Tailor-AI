import { z } from 'zod';

export type CareerLevel = 'student' | 'fresher' | 'experienced';

export type LearningStatus = 'not_started' | 'in_progress' | 'completed';

export type SourceType = 'pdf' | 'docx' | 'paste' | 'sample';

export type WorkspaceTab = 'ats' | 'diff' | 'preview' | 'roadmap' | 'career';

export type ResumeTemplateId = 'harvard' | 'modern' | 'compact';

export type ResumeFontSize = 'small' | 'medium' | 'large';

export type ResumeSpacing = 'compact' | 'normal' | 'relaxed';

export type ApplicationStatus = 'saved' | 'applied' | 'interviewing' | 'offer' | 'rejected';

export interface ResumeFormatOptions {
  template: ResumeTemplateId;
  fontSize: ResumeFontSize;
  spacing: ResumeSpacing;
}

export const CareerLevelSchema = z.enum(['student', 'fresher', 'experienced']);

export const ResumeFormatOptionsSchema = z.object({
  template: z.enum(['harvard', 'modern', 'compact']).default('modern'),
  fontSize: z.enum(['small', 'medium', 'large']).default('medium'),
  spacing: z.enum(['compact', 'normal', 'relaxed']).default('normal'),
});

export interface ContactInfo {
  name: string;
  email: string;
  phone: string;
  location: string;
  links: string[];
}

export interface EducationEntry {
  institution: string;
  degree: string;
  dates: string;
  details: string[];
}

export interface ParsedResumeSections {
  contact: ContactInfo;
  summary: string;
  skills: string[];
  experience: Array<{
    id: string;
    role: string;
    company: string;
    dates: string;
    bullets: string[];
  }>;
  projects: Array<{
    id: string;
    name: string;
    technologies: string;
    dates: string;
    bullets: string[];
  }>;
  education: EducationEntry[];
  activities: string[];
  certifications: string[];
}

export interface ParseResumeResponse {
  rawText: string;
  wordCount: number;
  charCount: number;
  fileName: string;
  sourceType: SourceType;
  sections: ParsedResumeSections;
  warning?: string;
}

export interface AtsComponentBreakdown {
  key: 'keywordMatch' | 'skillsAlignment' | 'experienceRelevance' | 'presentationFormatting' | 'qualificationsMatch';
  label: string;
  score: number;
  maxScore: number;
  explanation: string;
  details: string[];
}

export interface AtsScoreResult {
  totalScore: number;
  maxScore: 100;
  components: AtsComponentBreakdown[];
  matchedKeywords: string[];
  missingKeywords: string[];
  totalJdKeywords: number;
  disclaimer: string;
}

export const BulletSuggestionSchema = z.object({
  id: z.string(),
  original: z.string(),
  suggested: z.string(),
  xyzTip: z.string(),
  reason: z.string(),
});

export const ExperienceTailorSchema = z.object({
  id: z.string(),
  role: z.string(),
  company: z.string(),
  dates: z.string(),
  bullets: z.array(BulletSuggestionSchema),
});

export const ProjectTailorSchema = z.object({
  id: z.string(),
  name: z.string(),
  technologies: z.string(),
  dates: z.string(),
  bullets: z.array(BulletSuggestionSchema),
});

export const SkillGapRecommendationSchema = z.object({
  skillName: z.string(),
  priority: z.enum(['must-have', 'nice-to-have']),
  whyItMatters: z.string(),
  currentEvidence: z.string(),
  estimatedLearningTime: z.string(),
  learningSequence: z.array(z.string()).min(1).max(6),
  miniProjectIdea: z.string(),
});

export const RoadmapStepSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  estimatedTime: z.string(),
  deliverable: z.string().optional().default(''),
});

export const RoadmapPhaseSchema = z.object({
  phaseNumber: z.number().int().min(1).max(4),
  phaseKey: z.enum(['foundations', 'tech-stack', 'projects-impact', 'readiness']),
  title: z.string(),
  goal: z.string(),
  estimatedTimeline: z.string(),
  items: z.array(RoadmapStepSchema).min(2).max(5),
});

export const RoleRoadmapSchema = z.object({
  targetRole: z.string(),
  careerStageFocus: z.string(),
  totalEstimatedTimeline: z.string(),
  phases: z.array(RoadmapPhaseSchema).length(4),
});

export const InterviewQuestionCategorySchema = z.enum([
  'resume-deep-dive',
  'technical-core',
  'behavioral-star',
  'hr-career-stage',
  // Legacy categories kept for backward compatibility with previously saved history records
  'technical',
  'project',
  'experience',
  'behavioral',
  'skill-gap',
]);

export const InterviewQuestionSchema = z.object({
  id: z.string(),
  category: InterviewQuestionCategorySchema,
  question: z.string(),
  relevance: z.string(),
  talkingPoints: z.array(z.string()).min(1).max(5),
});

export const ChangeExplanationSchema = z.object({
  section: z.string(),
  summary: z.string(),
});

export const ColdEmailSchema = z.object({
  subject: z.string().min(4).max(200),
  body: z.string().min(20).max(2400),
});

export const OutreachDirectSchema = z.object({
  coldEmail: ColdEmailSchema,
  referralDm: z.string().min(15).max(420),
});

export const CoreTailorAiOutputSchema = z.object({
  careerLevel: CareerLevelSchema,
  contact: z.object({
    name: z.string(),
    email: z.string(),
    phone: z.string(),
    location: z.string(),
    links: z.array(z.string()),
  }),
  professionalSummary: z.object({
    original: z.string(),
    suggested: z.string(),
    reason: z.string(),
  }),
  skills: z.array(z.string()),
  experience: z.array(ExperienceTailorSchema),
  projects: z.array(ProjectTailorSchema),
  education: z.array(
    z.object({
      institution: z.string(),
      degree: z.string(),
      dates: z.string(),
      details: z.array(z.string()),
    })
  ),
  activities: z.array(z.string()),
  certifications: z.array(z.string()),
  missingKeywords: z.array(z.string()).default([]),
  matchedKeywords: z.array(z.string()).default([]),
  improvementSuggestions: z.array(z.string()),
  changeExplanations: z.array(ChangeExplanationSchema),
});

export const RoadmapApiOutputSchema = z.object({
  skillGaps: z.array(SkillGapRecommendationSchema),
  roleRoadmap: RoleRoadmapSchema,
});

export const CareerPrepApiOutputSchema = z.object({
  coverLetter: z.string(),
  linkedinHeadline: z.string(),
  linkedinAbout: z.string(),
  coldEmail: ColdEmailSchema,
  referralDm: z.string().min(15).max(420),
  outreachDirect: OutreachDirectSchema.optional(),
  interviewQuestions: z.array(InterviewQuestionSchema).min(5).max(24),
});

export const TailorAiOutputSchema = CoreTailorAiOutputSchema.extend({
  skillGaps: z.array(SkillGapRecommendationSchema).default([]),
  roleRoadmap: RoleRoadmapSchema.optional(),
  coverLetter: z.string().default(''),
  linkedinHeadline: z.string().default(''),
  linkedinAbout: z.string().default(''),
  coldEmail: ColdEmailSchema.optional(),
  referralDm: z.string().max(420).optional().default(''),
  outreachDirect: OutreachDirectSchema.optional(),
  interviewQuestions: z.array(InterviewQuestionSchema).max(24).default([]),
});

export const StarEvaluationSchema = z.object({
  score: z.number().int().min(1).max(10),
  starCheck: z.object({
    situation: z.boolean(),
    task: z.boolean(),
    action: z.boolean(),
    result: z.boolean(),
  }),
  strengths: z.array(z.string()).min(1).max(5),
  improvements: z.array(z.string()).min(1).max(5),
  improvedSampleAnswer: z.string().min(20).max(3000),
});

export type CoreTailorAiOutput = z.infer<typeof CoreTailorAiOutputSchema>;
export type RoadmapApiOutput = z.infer<typeof RoadmapApiOutputSchema>;
export type CareerPrepApiOutput = z.infer<typeof CareerPrepApiOutputSchema>;
export type TailorAiOutput = z.infer<typeof TailorAiOutputSchema>;
export type BulletSuggestion = z.infer<typeof BulletSuggestionSchema>;
export type SkillGapRecommendation = z.infer<typeof SkillGapRecommendationSchema>;
export type RoadmapStep = z.infer<typeof RoadmapStepSchema>;
export type RoadmapPhase = z.infer<typeof RoadmapPhaseSchema>;
export type RoleRoadmap = z.infer<typeof RoleRoadmapSchema>;
export type InterviewQuestion = z.infer<typeof InterviewQuestionSchema>;
export type StarEvaluationResult = z.infer<typeof StarEvaluationSchema>;

export interface EditDecision {
  choice: 'suggested' | 'original' | 'custom';
  customText?: string;
}

export interface UserEditsState {
  summary: EditDecision;
  bullets: Record<string, EditDecision>;
  skills: string[];
}

export interface TailorApiResponse {
  originalAts: AtsScoreResult;
  tailoredAts: AtsScoreResult;
  tailored: TailorAiOutput;
  provider: string;
  timingMs?: number;
}

export interface RoadmapApiResponse {
  skillGaps: SkillGapRecommendation[];
  roleRoadmap: RoleRoadmap;
  provider: string;
  timingMs: number;
}

export interface CareerPrepApiResponse extends CareerPrepApiOutput {
  provider: string;
  timingMs: number;
}

export interface ApprovedResumePayload {
  careerLevel: CareerLevel;
  contact: ContactInfo;
  summary: string;
  skills: string[];
  experience: Array<{
    role: string;
    company: string;
    dates: string;
    bullets: string[];
  }>;
  projects: Array<{
    name: string;
    technologies: string;
    dates: string;
    bullets: string[];
  }>;
  education: EducationEntry[];
  activities: string[];
  certifications: string[];
}

export interface ApplicationTrackerFields {
  applicationStatus: ApplicationStatus;
  jobUrl: string;
  appliedDate: string;
  notes: string;
}

export interface SavedResumeRecord {
  id: string;
  ownerId: string;
  title: string;
  careerLevel: CareerLevel;
  companyName: string;
  roleTitle: string;
  fileName: string;
  sourceType: SourceType;
  rawResumeText: string;
  jobDescription: string;
  originalAtsScore: number;
  tailoredAtsScore: number;
  originalAts: AtsScoreResult;
  tailoredAts: AtsScoreResult;
  tailoredData: TailorAiOutput;
  userEdits: UserEditsState;
  versionNumber: number;
  parentResumeId: string;
  isSample: boolean;
  applicationStatus?: ApplicationStatus;
  jobUrl?: string;
  appliedDate?: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LearningProgressEntry {
  id?: string;
  ownerId?: string;
  skillKey: string;
  skillName: string;
  careerLevel: CareerLevel;
  priority: 'must-have' | 'nice-to-have';
  status: LearningStatus;
  updatedAtMs?: number;
}
