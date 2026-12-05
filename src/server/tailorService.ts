import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  CareerPrepApiOutputSchema,
  CoreTailorAiOutputSchema,
  RoadmapApiOutputSchema,
  StarEvaluationSchema,
  type ApprovedResumePayload,
  type CareerLevel,
  type CareerPrepApiResponse,
  type RoadmapApiResponse,
  type StarEvaluationResult,
  type TailorAiOutput,
  type TailorApiResponse,
} from '../types/resume.ts';
import { calculateAtsScore, resumePayloadToPlainText } from './atsEngine.ts';

const GEMINI_FAST_MODEL = 'gemini-2.5-flash';
const GEMINI_FALLBACK_MODELS = ['gemini-3.1-flash-lite', 'gemini-4-hydrogen'] as const;

const CORE_TAILOR_SYSTEM_PROMPT = `You are a fast, strict ATS Resume Optimization Engine.

Tailor the candidate's resume for the target Job Description while strictly adapting to careerLevel:
"student" | "fresher" | "experienced"

STRICT RULES:
1. Never invent skills, tools, job titles, companies, employment dates, degrees, certifications, or metrics absent from the source resume.
2. Rephrase existing bullets using strong action verbs and the X-Y-Z formula ("Accomplished X as measured by Y, by doing Z") where truthful. Only include measurable results explicitly supported by the source resume.
3. Career-Stage Adaptation:
   - "student": Highlight Education (degree, GPA if present, relevant coursework), Academic/Portfolio Projects, Hackathons, TA/Research/Club Leadership, and Internships. Frame the summary around academic foundation and hands-on builds.
   - "fresher": Highlight Projects & Internships with production-oriented engineering habits (testing, Git/CI, API design, clean architecture) and connect them to the target role in a punchy 2-3 line summary.
   - "experienced": Highlight Work Experience, architectural ownership, cross-functional leadership, mentoring, and quantified business/system impact (latency, scale, reliability, revenue).
4. Never insert unverified JD skills into experience bullets, project bullets, or the skills array.
5. Preserve actual candidate facts (contact info, education, companies, titles, dates, projects).
6. Keep improvementSuggestions (3-5 concise items) and changeExplanations (2-5 concise items) crisp and grounded.
7. Return ONLY valid JSON matching the exact requested schema. No Markdown fences or extra text.`;

const ROADMAP_SYSTEM_PROMPT = `You are an expert Technical Career Strategist and Curriculum Designer.

Generate a focused, actionable skill-gap analysis and 4-phase Role Learning Roadmap strictly tailored to the candidate's careerLevel ("student" | "fresher" | "experienced"), actual source resume, and target Job Description.

STRICT RULES:
1. Never invent candidate experience; base currentEvidence strictly on what is in the source resume.
2. Focus skillGaps on the most impactful missing JD skills (up to 8), categorized as "must-have" or "nice-to-have".
3. Build a structured 4-phase roleRoadmap:
   - Phase 1 (phaseNumber: 1, phaseKey: "foundations"): Core Foundations & Prerequisites for the role (3-4 items)
   - Phase 2 (phaseNumber: 2, phaseKey: "tech-stack"): Must-Have Tools & Tech Stack from the Job Description (3-4 items)
   - Phase 3 (phaseNumber: 3, phaseKey: "projects-impact"): 2-3 Resume-Worthy Portfolio Projects (for student/fresher) OR 2-3 Architecture & High-Impact Initiatives (for experienced)
   - Phase 4 (phaseNumber: 4, phaseKey: "readiness"): Certifications, Open-Source/Internship Prep (or Senior System Design for experienced), and Interview Readiness (3-4 items)
4. Every phase and item must include realistic timelines and concrete deliverables.
5. Return ONLY valid JSON matching the exact requested schema. No Markdown fences or extra text.`;

const CAREER_PREP_SYSTEM_PROMPT = `You are an expert Technical Recruiter, Career Coach, and Interview Panelist.

Generate tailored application outreach assets and a comprehensive 16-20 question interview bank strictly grounded in the candidate's real source resume, target Job Description, and careerLevel ("student" | "fresher" | "experienced").

STRICT RULES:
1. Never fabricate companies, degrees, metrics, projects, or skills absent from the source resume.
2. Generate coverLetter, linkedinHeadline, linkedinAbout, coldEmail (Formal), referralDm (Formal, under 380 chars), and outreachDirect (Direct-tone coldEmail + referralDm under 360 chars) grounded in real achievements.
3. Generate 16-20 high-impact, role-specific interviewQuestions distributed cleanly across 4 categories:
   - "resume-deep-dive" (4-5 questions directly probing specific bullets, projects, or roles from the candidate's source resume)
   - "technical-core" (5-6 questions targeting core JD skills and missing skill gaps)
   - "behavioral-star" (4-5 realistic STAR scenario questions)
   - "hr-career-stage" (3-4 questions tailored specifically for a student, fresher, or experienced candidate)
4. Each interview question must include a sharp relevance note and 2-4 concrete talkingPoints grounded in the candidate's background.
5. Return ONLY valid JSON matching the exact requested schema. No Markdown fences or extra text.`;

const CORE_TAILOR_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    careerLevel: { type: Type.STRING, enum: ['student', 'fresher', 'experienced'] },
    contact: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        email: { type: Type.STRING },
        phone: { type: Type.STRING },
        location: { type: Type.STRING },
        links: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['name', 'email', 'phone', 'location', 'links'],
    },
    professionalSummary: {
      type: Type.OBJECT,
      properties: {
        original: { type: Type.STRING },
        suggested: { type: Type.STRING },
        reason: { type: Type.STRING },
      },
      required: ['original', 'suggested', 'reason'],
    },
    skills: { type: Type.ARRAY, items: { type: Type.STRING } },
    experience: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          role: { type: Type.STRING },
          company: { type: Type.STRING },
          dates: { type: Type.STRING },
          bullets: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                original: { type: Type.STRING },
                suggested: { type: Type.STRING },
                xyzTip: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
              required: ['id', 'original', 'suggested', 'xyzTip', 'reason'],
            },
          },
        },
        required: ['id', 'role', 'company', 'dates', 'bullets'],
      },
    },
    projects: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          name: { type: Type.STRING },
          technologies: { type: Type.STRING },
          dates: { type: Type.STRING },
          bullets: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                original: { type: Type.STRING },
                suggested: { type: Type.STRING },
                xyzTip: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
              required: ['id', 'original', 'suggested', 'xyzTip', 'reason'],
            },
          },
        },
        required: ['id', 'name', 'technologies', 'dates', 'bullets'],
      },
    },
    education: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          institution: { type: Type.STRING },
          degree: { type: Type.STRING },
          dates: { type: Type.STRING },
          details: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['institution', 'degree', 'dates', 'details'],
      },
    },
    activities: { type: Type.ARRAY, items: { type: Type.STRING } },
    certifications: { type: Type.ARRAY, items: { type: Type.STRING } },
    missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
    matchedKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
    improvementSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
    changeExplanations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          section: { type: Type.STRING },
          summary: { type: Type.STRING },
        },
        required: ['section', 'summary'],
      },
    },
  },
  required: [
    'careerLevel',
    'contact',
    'professionalSummary',
    'skills',
    'experience',
    'projects',
    'education',
    'activities',
    'certifications',
    'missingKeywords',
    'matchedKeywords',
    'improvementSuggestions',
    'changeExplanations',
  ],
};

const ROADMAP_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    skillGaps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          skillName: { type: Type.STRING },
          priority: { type: Type.STRING, enum: ['must-have', 'nice-to-have'] },
          whyItMatters: { type: Type.STRING },
          currentEvidence: { type: Type.STRING },
          estimatedLearningTime: { type: Type.STRING },
          learningSequence: { type: Type.ARRAY, items: { type: Type.STRING } },
          miniProjectIdea: { type: Type.STRING },
        },
        required: [
          'skillName',
          'priority',
          'whyItMatters',
          'currentEvidence',
          'estimatedLearningTime',
          'learningSequence',
          'miniProjectIdea',
        ],
      },
    },
    roleRoadmap: {
      type: Type.OBJECT,
      properties: {
        targetRole: { type: Type.STRING },
        careerStageFocus: { type: Type.STRING },
        totalEstimatedTimeline: { type: Type.STRING },
        phases: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              phaseNumber: { type: Type.INTEGER },
              phaseKey: {
                type: Type.STRING,
                enum: ['foundations', 'tech-stack', 'projects-impact', 'readiness'],
              },
              title: { type: Type.STRING },
              goal: { type: Type.STRING },
              estimatedTimeline: { type: Type.STRING },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    estimatedTime: { type: Type.STRING },
                    deliverable: { type: Type.STRING },
                  },
                  required: ['id', 'title', 'description', 'estimatedTime', 'deliverable'],
                },
              },
            },
            required: ['phaseNumber', 'phaseKey', 'title', 'goal', 'estimatedTimeline', 'items'],
          },
        },
      },
      required: ['targetRole', 'careerStageFocus', 'totalEstimatedTimeline', 'phases'],
    },
  },
  required: ['skillGaps', 'roleRoadmap'],
};

const CAREER_PREP_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    coverLetter: { type: Type.STRING },
    linkedinHeadline: { type: Type.STRING },
    linkedinAbout: { type: Type.STRING },
    coldEmail: {
      type: Type.OBJECT,
      properties: {
        subject: { type: Type.STRING },
        body: { type: Type.STRING },
      },
      required: ['subject', 'body'],
    },
    referralDm: { type: Type.STRING },
    outreachDirect: {
      type: Type.OBJECT,
      properties: {
        coldEmail: {
          type: Type.OBJECT,
          properties: {
            subject: { type: Type.STRING },
            body: { type: Type.STRING },
          },
          required: ['subject', 'body'],
        },
        referralDm: { type: Type.STRING },
      },
      required: ['coldEmail', 'referralDm'],
    },
    interviewQuestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          category: {
            type: Type.STRING,
            enum: ['resume-deep-dive', 'technical-core', 'behavioral-star', 'hr-career-stage'],
          },
          question: { type: Type.STRING },
          relevance: { type: Type.STRING },
          talkingPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['id', 'category', 'question', 'relevance', 'talkingPoints'],
      },
    },
  },
  required: [
    'coverLetter',
    'linkedinHeadline',
    'linkedinAbout',
    'coldEmail',
    'referralDm',
    'outreachDirect',
    'interviewQuestions',
  ],
};

const STAR_EVALUATION_GEMINI_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    score: { type: Type.INTEGER },
    starCheck: {
      type: Type.OBJECT,
      properties: {
        situation: { type: Type.BOOLEAN },
        task: { type: Type.BOOLEAN },
        action: { type: Type.BOOLEAN },
        result: { type: Type.BOOLEAN },
      },
      required: ['situation', 'task', 'action', 'result'],
    },
    strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
    improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
    improvedSampleAnswer: { type: Type.STRING },
  },
  required: ['score', 'starCheck', 'strengths', 'improvements', 'improvedSampleAnswer'],
};

function stripJsonFences(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith('```')) {
    return trimmed.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();
  }
  return trimmed;
}

export class LlmServiceError extends Error {
  statusCode: number;
  constructor(message: string, statusCode: number) {
    super(message);
    this.name = 'LlmServiceError';
    this.statusCode = statusCode;
  }
}

function extractFriendlyErrorMessage(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: { message?: string }; message?: string };
      const nested = parsed?.error?.message || parsed?.message;
      if (typeof nested === 'string' && nested.trim()) {
        return nested.trim();
      }
    } catch {
      // Fall through to raw string handling
    }
  }
  return trimmed;
}

function normalizeLlmError(err: unknown, provider: 'gemini' | 'openai'): LlmServiceError {
  if (err instanceof LlmServiceError) return err;
  const raw = err instanceof Error ? err.message : String(err || '');
  const friendly = extractFriendlyErrorMessage(raw);

  if (/429|RESOURCE_EXHAUSTED|rate[\s_-]?limit|quota/i.test(raw)) {
    return new LlmServiceError(
      'AI request rate limit reached (429). Please retry in a few moments.',
      429
    );
  }

  if (/401|403|API_KEY_INVALID|PERMISSION_DENIED|invalid[\s_-]?api[\s_-]?key|unauthorized/i.test(raw)) {
    return new LlmServiceError(
      provider === 'openai'
        ? 'Your OpenAI LLM_API_KEY appears invalid or unauthorized. Please verify your server environment configuration.'
        : 'Your Gemini API key appears invalid or lacks permission. Please verify the server GEMINI_API_KEY environment variable.',
      503
    );
  }

  if (/503|UNAVAILABLE|high demand|overloaded/i.test(raw)) {
    return new LlmServiceError(
      friendly && friendly.length <= 200
        ? friendly
        : 'The AI model is temporarily experiencing high demand. Please try again in a moment.',
      503
    );
  }

  if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|fetch failed/i.test(raw)) {
    return new LlmServiceError(
      'Unable to reach the AI provider right now. Please check connectivity and try again in a moment.',
      503
    );
  }

  return new LlmServiceError(
    friendly && friendly.length <= 240
      ? friendly
      : 'The AI service could not complete this request right now. Please try again.',
    502
  );
}

function resolveProviderConfig(): { provider: 'gemini' | 'openai'; apiKey: string } {
  const rawProvider = (process.env.LLM_PROVIDER || 'gemini').trim().toLowerCase();
  if (rawProvider !== 'gemini' && rawProvider !== 'openai') {
    throw new LlmServiceError(
      `Unsupported LLM_PROVIDER "${process.env.LLM_PROVIDER}". Configure LLM_PROVIDER as "gemini" or "openai".`,
      503
    );
  }

  const provider: 'gemini' | 'openai' = rawProvider;
  const apiKey =
    provider === 'openai'
      ? process.env.LLM_API_KEY
      : process.env.GEMINI_API_KEY || process.env.LLM_API_KEY;

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    throw new LlmServiceError(
      provider === 'openai'
        ? 'LLM_API_KEY is missing or misconfigured on the server for OpenAI.'
        : 'GEMINI_API_KEY is not configured in server environment variables.',
      503
    );
  }
  return { provider, apiKey: apiKey.trim() };
}

export interface LlmHealthStatus {
  status: 'ok' | 'error';
  provider: string;
  geminiConnected: boolean;
  message: string;
}

const HEALTH_CACHE_OK_TTL_MS = 60_000;
const HEALTH_CACHE_ERR_TTL_MS = 15_000;
let cachedHealthResult: { value: LlmHealthStatus; expiresAt: number } | null = null;
let inFlightHealthPromise: Promise<LlmHealthStatus> | null = null;

function withTimeout<T>(promise: Promise<T>, ms: number, timeoutMessage: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(timeoutMessage)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function runLiveHealthPing(): Promise<LlmHealthStatus> {
  const rawProvider = (process.env.LLM_PROVIDER || 'gemini').trim().toLowerCase();
  if (rawProvider !== 'gemini' && rawProvider !== 'openai') {
    return {
      status: 'error',
      provider: rawProvider || 'unknown',
      geminiConnected: false,
      message: `Unsupported LLM_PROVIDER "${process.env.LLM_PROVIDER}". Set LLM_PROVIDER to "gemini" or "openai".`,
    };
  }

  const provider: 'gemini' | 'openai' = rawProvider;
  const apiKey =
    provider === 'openai'
      ? process.env.LLM_API_KEY
      : process.env.GEMINI_API_KEY || process.env.LLM_API_KEY;

  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    return {
      status: 'error',
      provider,
      geminiConnected: false,
      message:
        provider === 'openai'
          ? 'LLM_API_KEY is not configured in server environment variables.'
          : 'GEMINI_API_KEY (or LLM_API_KEY) is not configured in server environment variables.',
    };
  }

  const trimmedKey = apiKey.trim();

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      if (provider === 'openai') {
        const res = await withTimeout(
          fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${trimmedKey}`,
            },
            body: JSON.stringify({
              model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
              max_tokens: 5,
              messages: [{ role: 'user', content: 'ping' }],
            }),
          }),
          8000,
          'OpenAI health check timed out.'
        );
        if (!res.ok) {
          throw new Error(`OpenAI health check failed (${res.status}).`);
        }
        return {
          status: 'ok',
          provider: 'openai',
          geminiConnected: false,
          message: 'Connected to OpenAI API.',
        };
      }

      const ai = new GoogleGenAI({
        apiKey: trimmedKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const candidateModels = [GEMINI_FAST_MODEL, ...GEMINI_FALLBACK_MODELS];
      let lastPingError: unknown = null;

      for (const healthModel of candidateModels) {
        try {
          const response = await withTimeout(
            ai.models.generateContent({
              model: healthModel,
              contents: 'ping',
              config: {
                thinkingConfig:
                  healthModel === GEMINI_FAST_MODEL
                    ? { thinkingBudget: 0 }
                    : healthModel === 'gemini-3.1-flash-lite'
                      ? { thinkingLevel: ThinkingLevel.MINIMAL }
                      : { thinkingLevel: ThinkingLevel.LOW },
                maxOutputTokens: 8,
              },
            }),
            8000,
            'Gemini health check timed out.'
          );

          if (!response || (!response.text && !response.candidates?.length)) {
            throw new Error('Gemini health check returned an empty response.');
          }

          return {
            status: 'ok',
            provider: 'gemini',
            geminiConnected: true,
            message: `Connected to Gemini API (${healthModel}).`,
          };
        } catch (modelErr) {
          lastPingError = modelErr;
          const rawMsg = modelErr instanceof Error ? modelErr.message : String(modelErr || '');
          // Stop immediately on auth or quota errors; try fallback model on 404/unsupported/503
          if (/401|403|API_KEY_INVALID|PERMISSION_DENIED|429|RESOURCE_EXHAUSTED/i.test(rawMsg)) {
            throw modelErr;
          }
        }
      }

      throw lastPingError || new Error('Gemini health check failed.');
    } catch (err) {
      const normalized = normalizeLlmError(err, provider);
      const isTransientDemand = /503|UNAVAILABLE|high demand|overloaded|timed out/i.test(
        normalized.message
      );
      if (attempt === 0 && isTransientDemand) {
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
      return {
        status: 'error',
        provider,
        geminiConnected: false,
        message: normalized.message,
      };
    }
  }

  return {
    status: 'error',
    provider,
    geminiConnected: false,
    message: 'Unable to confirm AI connectivity right now.',
  };
}

export async function checkLlmHealth(forceRefresh = false): Promise<LlmHealthStatus> {
  const now = Date.now();
  if (!forceRefresh && cachedHealthResult && now < cachedHealthResult.expiresAt) {
    return cachedHealthResult.value;
  }

  if (inFlightHealthPromise) {
    return inFlightHealthPromise;
  }

  inFlightHealthPromise = runLiveHealthPing()
    .then((result) => {
      const ttl = result.status === 'ok' ? HEALTH_CACHE_OK_TTL_MS : HEALTH_CACHE_ERR_TTL_MS;
      cachedHealthResult = {
        value: result,
        expiresAt: Date.now() + ttl,
      };
      return result;
    })
    .finally(() => {
      inFlightHealthPromise = null;
    });

  return inFlightHealthPromise;
}

function buildTailoredPlainPayload(tailored: TailorAiOutput): ApprovedResumePayload {
  return {
    careerLevel: tailored.careerLevel,
    contact: tailored.contact,
    summary: tailored.professionalSummary.suggested,
    skills: tailored.skills,
    experience: tailored.experience.map((exp) => ({
      role: exp.role,
      company: exp.company,
      dates: exp.dates,
      bullets: exp.bullets.map((b) => b.suggested),
    })),
    projects: tailored.projects.map((proj) => ({
      name: proj.name,
      technologies: proj.technologies,
      dates: proj.dates,
      bullets: proj.bullets.map((b) => b.suggested),
    })),
    education: tailored.education,
    activities: tailored.activities,
    certifications: tailored.certifications,
  };
}

function getCareerGuidance(careerLevel: CareerLevel): string {
  if (careerLevel === 'student') {
    return 'Candidate is a Student / Intern: prioritize Education, Skills, Academic/Portfolio Projects, Hackathons, Coursework, and Internships. Keep summary concise and achievement-oriented.';
  }
  if (careerLevel === 'fresher') {
    return 'Candidate is a Fresher (0-2 years): prioritize Summary, Skills, Projects & Internships, then Education. Highlight production readiness (testing, API design, CI/CD, Git).';
  }
  return 'Candidate is Experienced (3+ years): prioritize Summary, Skills, Work Experience (system architecture, leadership, cross-functional ownership, quantified business impact), then Education.';
}

function buildCoreTailorPrompt(params: {
  careerLevel: CareerLevel;
  resumeText: string;
  jobDescription: string;
  companyName: string;
  roleTitle: string;
  deterministicMissing: string[];
  deterministicMatched: string[];
}): string {
  return `CAREER LEVEL: ${params.careerLevel}
GUIDANCE: ${getCareerGuidance(params.careerLevel)}
TARGET COMPANY: ${params.companyName || 'Not specified'}
TARGET ROLE: ${params.roleTitle || 'Inferred from Job Description'}

DETERMINISTIC ATS PRE-SCAN:
- Already Matched JD Keywords: ${params.deterministicMatched.join(', ') || 'None detected'}
- Missing JD Keywords (DO NOT fabricate these into the resume): ${params.deterministicMissing.join(', ') || 'None'}

SOURCE RESUME (GROUND TRUTH — DO NOT INVENT ANY FACT NOT PRESENT HERE):
"""
${params.resumeText}
"""

TARGET JOB DESCRIPTION:
"""
${params.jobDescription}
"""

INSTRUCTIONS:
- Extract exact contact, education, experience, projects, skills, activities, and certifications from the SOURCE RESUME.
- Give every experience item a unique id ("exp-1", "exp-2", ...), every project a unique id ("proj-1", ...), and every bullet a unique id ("exp-1-b1", "proj-1-b1", ...).
- For every bullet, keep "original" verbatim from the source resume, write a stronger truthful "suggested" version using action verbs + X-Y-Z where facts exist, provide a short actionable "xyzTip", and explain the edit briefly in "reason".
- Populate matchedKeywords and missingKeywords from the JD comparison (never fabricate unverified skills into skills or bullets).
- Provide 3-5 concise improvementSuggestions and 2-5 concise changeExplanations.
- Return valid JSON strictly matching the schema.`;
}

function buildRoadmapPrompt(params: {
  careerLevel: CareerLevel;
  resumeText: string;
  jobDescription: string;
  companyName: string;
  roleTitle: string;
  missingKeywords: string[];
  matchedKeywords: string[];
}): string {
  const phase3Label =
    params.careerLevel === 'experienced'
      ? '2-3 Architecture & High-Impact Production Initiatives'
      : '2-3 Resume-Worthy Portfolio Projects';
  const phase4Focus =
    params.careerLevel === 'student'
      ? 'Open-Source / Internship Prep'
      : params.careerLevel === 'fresher'
        ? 'Open-Source / Portfolio Polish'
        : 'Technical Leadership / System Design';

  return `CAREER LEVEL: ${params.careerLevel}
GUIDANCE: ${getCareerGuidance(params.careerLevel)}
TARGET COMPANY: ${params.companyName || 'Not specified'}
TARGET ROLE: ${params.roleTitle || 'Inferred from Job Description'}

ATS KEYWORD CONTEXT:
- Matched Keywords: ${params.matchedKeywords.join(', ') || 'None detected'}
- Missing JD Keywords: ${params.missingKeywords.join(', ') || 'None'}

SOURCE RESUME (GROUND TRUTH):
"""
${params.resumeText.slice(0, 12000)}
"""

TARGET JOB DESCRIPTION:
"""
${params.jobDescription.slice(0, 8000)}
"""

INSTRUCTIONS:
- For "skillGaps": analyze the highest-impact missing JD skills (up to 8), categorize each as "must-have" or "nice-to-have", explain whyItMatters, state currentEvidence from the source resume, give estimatedLearningTime, a 3-4 step learningSequence, and a concrete career-level miniProjectIdea.
- For "roleRoadmap": create a structured 4-phase roadmap tailored to "${params.careerLevel}" and "${params.roleTitle || 'inferred target role'}":
  * Phase 1 (phaseNumber: 1, phaseKey: "foundations"): Core Foundations & Prerequisites for the role (3-4 items)
  * Phase 2 (phaseNumber: 2, phaseKey: "tech-stack"): Must-Have Tools & Tech Stack from the Job Description (3-4 items)
  * Phase 3 (phaseNumber: 3, phaseKey: "projects-impact"): ${phase3Label} (2-3 items with concrete deliverables)
  * Phase 4 (phaseNumber: 4, phaseKey: "readiness"): Certifications, ${phase4Focus}, and Interview Readiness (3-4 items)
  Include realistic "estimatedTimeline" per phase, "totalEstimatedTimeline", and unique item ids ("p1-1", "p1-2", "p2-1", ...).
- Return valid JSON strictly matching the schema.`;
}

function buildCareerPrepPrompt(params: {
  careerLevel: CareerLevel;
  resumeText: string;
  jobDescription: string;
  companyName: string;
  roleTitle: string;
  missingKeywords: string[];
  matchedKeywords: string[];
}): string {
  return `CAREER LEVEL: ${params.careerLevel}
GUIDANCE: ${getCareerGuidance(params.careerLevel)}
TARGET COMPANY: ${params.companyName || 'Not specified'}
TARGET ROLE: ${params.roleTitle || 'Inferred from Job Description'}

ATS KEYWORD CONTEXT:
- Matched Keywords: ${params.matchedKeywords.join(', ') || 'None detected'}
- Missing JD Keywords: ${params.missingKeywords.join(', ') || 'None'}

SOURCE RESUME (GROUND TRUTH — DO NOT INVENT ANY FACT):
"""
${params.resumeText.slice(0, 12000)}
"""

TARGET JOB DESCRIPTION:
"""
${params.jobDescription.slice(0, 8000)}
"""

INSTRUCTIONS:
- Write a tailored "coverLetter" grounded strictly in verified candidate details, target company, and JD.
- Write "linkedinHeadline" and "linkedinAbout" grounded in verified background.
- Write "coldEmail" (Formal tone: subject + body under 140 words referencing the candidate's top 2 REAL achievements) and "referralDm" (Formal tone: polite LinkedIn message strictly under 380 characters).
- Write "outreachDirect": crisp Direct-tone versions of both "coldEmail" (under 100 words) and "referralDm" (strictly under 360 characters).
- Produce 16-20 important, role-specific "interviewQuestions" (unique ids "q-1" to "q-20") distributed cleanly across 4 categories:
  * "resume-deep-dive": 4-5 questions probing specific bullets, projects, or roles from the candidate's SOURCE RESUME
  * "technical-core": 5-6 questions targeting key JD skills & missing skill gaps
  * "behavioral-star": 4-5 realistic STAR scenario questions relevant to the role
  * "hr-career-stage": 3-4 career-stage-specific HR/fit questions tailored for a ${params.careerLevel} candidate
  Each question must include a sharp "relevance" note and 2-4 concrete "talkingPoints" grounded in the candidate's real resume.
- Return valid JSON strictly matching the schema.`;
}

async function callGeminiJson(params: {
  systemInstruction: string;
  userPrompt: string;
  responseSchema: object;
  apiKey: string;
}): Promise<{ text: string; modelUsed: string }> {
  const ai = new GoogleGenAI({
    apiKey: params.apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const candidateModels = [GEMINI_FAST_MODEL, ...GEMINI_FALLBACK_MODELS];
  let lastError: unknown = null;

  for (const model of candidateModels) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: params.userPrompt,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
          thinkingConfig:
            model === GEMINI_FAST_MODEL
              ? { thinkingBudget: 0 }
              : model === 'gemini-3.1-flash-lite'
                ? { thinkingLevel: ThinkingLevel.MINIMAL }
                : { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      if (!response.text) {
        throw new Error('Gemini returned an empty response. Please try again.');
      }
      return { text: response.text, modelUsed: model };
    } catch (err) {
      lastError = err;
      const rawMsg = err instanceof Error ? err.message : String(err || '');
      // Never swallow auth or rate-limit errors; only fall back if model is unavailable/unsupported
      if (/401|403|API_KEY_INVALID|PERMISSION_DENIED|429|RESOURCE_EXHAUSTED/i.test(rawMsg)) {
        throw err;
      }
      console.warn(`[Gemini fallback] ${model} failed (${rawMsg.slice(0, 120)}), trying next model...`);
    }
  }

  throw lastError || new Error('Gemini failed to generate a response.');
}

async function callOpenAiJson(params: {
  systemInstruction: string;
  userPrompt: string;
  apiKey: string;
}): Promise<string> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: params.userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`OpenAI request failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error('OpenAI returned an empty response.');
  }
  return content;
}

async function invokeConfiguredLlm(params: {
  systemInstruction: string;
  userPrompt: string;
  geminiSchema: object;
}): Promise<{ rawJson: string; providerLabel: string }> {
  const { provider, apiKey } = resolveProviderConfig();
  let rawJson = '';
  let resolvedProviderLabel = provider === 'openai' ? 'openai' : GEMINI_FAST_MODEL;
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      if (provider === 'openai') {
        rawJson = await callOpenAiJson({
          systemInstruction: params.systemInstruction,
          userPrompt: params.userPrompt,
          apiKey,
        });
        resolvedProviderLabel = 'openai';
      } else {
        const geminiRes = await callGeminiJson({
          systemInstruction: params.systemInstruction,
          userPrompt: params.userPrompt,
          responseSchema: params.geminiSchema,
          apiKey,
        });
        rawJson = geminiRes.text;
        resolvedProviderLabel = geminiRes.modelUsed;
      }
      break;
    } catch (err) {
      const normalized = normalizeLlmError(err, provider);
      lastError = normalized;
      const isAuthOrConfigError = /invalid|unauthorized|lacks permission|not configured|missing/i.test(
        normalized.message
      );
      if (normalized.statusCode === 429 || (normalized.statusCode === 503 && isAuthOrConfigError)) {
        throw normalized;
      }
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 700));
      }
    }
  }

  if (!rawJson) {
    throw lastError instanceof LlmServiceError
      ? lastError
      : new LlmServiceError('AI service failed to respond. Please try again.', 503);
  }

  return {
    rawJson,
    providerLabel: resolvedProviderLabel,
  };
}

export async function runTailorWorkflow(params: {
  careerLevel: CareerLevel;
  resumeText: string;
  jobDescription: string;
  companyName?: string;
  roleTitle?: string;
}): Promise<TailorApiResponse> {
  const startedAt = Date.now();

  // 1. Always compute deterministic Original ATS score first
  const originalAts = calculateAtsScore(
    params.resumeText,
    params.jobDescription,
    params.careerLevel
  );

  const userPrompt = buildCoreTailorPrompt({
    careerLevel: params.careerLevel,
    resumeText: params.resumeText,
    jobDescription: params.jobDescription,
    companyName: params.companyName || '',
    roleTitle: params.roleTitle || '',
    deterministicMissing: originalAts.missingKeywords,
    deterministicMatched: originalAts.matchedKeywords,
  });

  // 2. Call configured LLM provider for lean core ATS tailoring only
  const { rawJson, providerLabel } = await invokeConfiguredLlm({
    systemInstruction: CORE_TAILOR_SYSTEM_PROMPT,
    userPrompt,
    geminiSchema: CORE_TAILOR_GEMINI_SCHEMA,
  });

  // 3. Parse & validate core tailoring output
  let parsedJson: Record<string, unknown>;
  try {
    parsedJson = JSON.parse(stripJsonFences(rawJson)) as Record<string, unknown>;
  } catch {
    throw new Error('The AI response was not valid JSON. Please retry tailoring.');
  }

  const validation = CoreTailorAiOutputSchema.safeParse(parsedJson);
  if (!validation.success) {
    const issueSummary = validation.error.issues
      .slice(0, 3)
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`AI response validation failed (${issueSummary}). Please retry.`);
  }

  const tailored: TailorAiOutput = {
    ...validation.data,
    skillGaps: [],
    roleRoadmap: undefined,
    coverLetter: '',
    linkedinHeadline: '',
    linkedinAbout: '',
    coldEmail: undefined,
    referralDm: '',
    outreachDirect: undefined,
    interviewQuestions: [],
  };

  // 4. Re-score the tailored resume using the EXACT SAME deterministic ATS engine
  const tailoredPlainText = resumePayloadToPlainText(buildTailoredPlainPayload(tailored));
  const tailoredAts = calculateAtsScore(
    tailoredPlainText,
    params.jobDescription,
    params.careerLevel
  );

  tailored.matchedKeywords = tailoredAts.matchedKeywords;
  tailored.missingKeywords = tailoredAts.missingKeywords;

  const timingMs = Date.now() - startedAt;
  console.log(`[Timing] /api/tailor completed in ${timingMs} ms`);

  return {
    originalAts,
    tailoredAts,
    tailored,
    provider: providerLabel,
    timingMs,
  };
}

export async function runRoadmapWorkflow(params: {
  careerLevel: CareerLevel;
  resumeText: string;
  jobDescription: string;
  companyName?: string;
  roleTitle?: string;
  missingKeywords?: string[];
  matchedKeywords?: string[];
}): Promise<RoadmapApiResponse> {
  const startedAt = Date.now();

  let missingKeywords = params.missingKeywords;
  let matchedKeywords = params.matchedKeywords;
  if (!missingKeywords || !matchedKeywords) {
    const ats = calculateAtsScore(params.resumeText, params.jobDescription, params.careerLevel);
    missingKeywords = ats.missingKeywords;
    matchedKeywords = ats.matchedKeywords;
  }

  const userPrompt = buildRoadmapPrompt({
    careerLevel: params.careerLevel,
    resumeText: params.resumeText,
    jobDescription: params.jobDescription,
    companyName: params.companyName || '',
    roleTitle: params.roleTitle || '',
    missingKeywords,
    matchedKeywords,
  });

  const { rawJson, providerLabel } = await invokeConfiguredLlm({
    systemInstruction: ROADMAP_SYSTEM_PROMPT,
    userPrompt,
    geminiSchema: ROADMAP_GEMINI_SCHEMA,
  });

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(stripJsonFences(rawJson));
  } catch {
    throw new Error('The AI roadmap response was not valid JSON. Please retry.');
  }

  const validation = RoadmapApiOutputSchema.safeParse(parsedJson);
  if (!validation.success) {
    const issueSummary = validation.error.issues
      .slice(0, 3)
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`AI roadmap validation failed (${issueSummary}). Please retry.`);
  }

  const timingMs = Date.now() - startedAt;
  console.log(`[Timing] /api/roadmap completed in ${timingMs} ms`);

  return {
    skillGaps: validation.data.skillGaps,
    roleRoadmap: validation.data.roleRoadmap,
    provider: providerLabel,
    timingMs,
  };
}

export async function runCareerPrepWorkflow(params: {
  careerLevel: CareerLevel;
  resumeText: string;
  jobDescription: string;
  companyName?: string;
  roleTitle?: string;
  missingKeywords?: string[];
  matchedKeywords?: string[];
}): Promise<CareerPrepApiResponse> {
  const startedAt = Date.now();

  let missingKeywords = params.missingKeywords;
  let matchedKeywords = params.matchedKeywords;
  if (!missingKeywords || !matchedKeywords) {
    const ats = calculateAtsScore(params.resumeText, params.jobDescription, params.careerLevel);
    missingKeywords = ats.missingKeywords;
    matchedKeywords = ats.matchedKeywords;
  }

  const userPrompt = buildCareerPrepPrompt({
    careerLevel: params.careerLevel,
    resumeText: params.resumeText,
    jobDescription: params.jobDescription,
    companyName: params.companyName || '',
    roleTitle: params.roleTitle || '',
    missingKeywords,
    matchedKeywords,
  });

  const { rawJson, providerLabel } = await invokeConfiguredLlm({
    systemInstruction: CAREER_PREP_SYSTEM_PROMPT,
    userPrompt,
    geminiSchema: CAREER_PREP_GEMINI_SCHEMA,
  });

  let parsedJson: Record<string, unknown>;
  try {
    parsedJson = JSON.parse(stripJsonFences(rawJson)) as Record<string, unknown>;
  } catch {
    throw new Error('The AI career prep response was not valid JSON. Please retry.');
  }

  if (typeof parsedJson.referralDm === 'string' && parsedJson.referralDm.length > 398) {
    parsedJson.referralDm = `${parsedJson.referralDm.slice(0, 395).trimEnd()}...`;
  }
  const directObj = parsedJson.outreachDirect as
    | { referralDm?: string; coldEmail?: { subject?: string; body?: string } }
    | undefined;
  if (directObj && typeof directObj.referralDm === 'string' && directObj.referralDm.length > 398) {
    directObj.referralDm = `${directObj.referralDm.slice(0, 395).trimEnd()}...`;
  }

  const validation = CareerPrepApiOutputSchema.safeParse(parsedJson);
  if (!validation.success) {
    const issueSummary = validation.error.issues
      .slice(0, 3)
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`AI career prep validation failed (${issueSummary}). Please retry.`);
  }

  const timingMs = Date.now() - startedAt;
  console.log(`[Timing] /api/career-prep completed in ${timingMs} ms`);

  return {
    ...validation.data,
    provider: providerLabel,
    timingMs,
  };
}

const STAR_EVAL_SYSTEM_PROMPT = `You are a Senior Technical Hiring Manager and Interview Coach evaluating a candidate's practice interview response using the STAR framework (Situation, Task, Action, Result).

STRICT RULES:
1. Evaluate the candidate's ACTUAL written response honestly on a 1-10 integer scale.
2. Accurately determine starCheck booleans: situation, task, action, result based strictly on what the candidate actually wrote.
3. Provide 2-4 concrete strengths and 2-4 specific, actionable improvements.
4. Write an improvedSampleAnswer using clean STAR structure grounded STRICTLY in facts, projects, companies, tools, and metrics present in the candidate's SOURCE RESUME. NEVER fabricate companies, projects, skills, or metrics absent from the source resume.
5. Return ONLY valid JSON matching the exact requested schema.`;

export async function evaluateInterviewAnswer(params: {
  question: string;
  category: string;
  userAnswer: string;
  resumeText: string;
  jobDescription: string;
  careerLevel: CareerLevel;
  roleTitle?: string;
  companyName?: string;
}): Promise<StarEvaluationResult> {
  const userPrompt = `CAREER LEVEL: ${params.careerLevel}
TARGET ROLE: ${params.roleTitle || 'Not specified'}
TARGET COMPANY: ${params.companyName || 'Not specified'}
INTERVIEW QUESTION (${params.category}): ${params.question}

CANDIDATE'S PRACTICE ANSWER:
"""
${params.userAnswer}
"""

CANDIDATE'S REAL SOURCE RESUME (GROUND TRUTH FOR improvedSampleAnswer — DO NOT INVENT ANY EXPERIENCE OR METRICS):
"""
${params.resumeText}
"""

TARGET JOB DESCRIPTION CONTEXT:
"""
${params.jobDescription.slice(0, 3500)}
"""

Return ONLY valid JSON with:
- score (integer 1 to 10)
- starCheck: { situation: boolean, task: boolean, action: boolean, result: boolean }
- strengths: string[] (2-4 concise bullets)
- improvements: string[] (2-4 concrete actionable bullets)
- improvedSampleAnswer: string (concise, high-impact STAR sample answer strictly grounded in the candidate's real resume).`;

  const { rawJson } = await invokeConfiguredLlm({
    systemInstruction: STAR_EVAL_SYSTEM_PROMPT,
    userPrompt,
    geminiSchema: STAR_EVALUATION_GEMINI_SCHEMA,
  });

  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonFences(rawJson));
  } catch {
    throw new Error('Could not parse STAR evaluation response as JSON. Please try again.');
  }

  const validated = StarEvaluationSchema.safeParse(parsed);
  if (!validated.success) {
    throw new Error('STAR evaluation response did not match the expected schema. Please retry.');
  }

  return validated.data;
}
