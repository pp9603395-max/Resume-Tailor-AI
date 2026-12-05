import type {
  AtsComponentBreakdown,
  AtsScoreResult,
  ApprovedResumePayload,
  CareerLevel,
} from '../types/resume.ts';

const TECH_PHRASES = [
  'machine learning', 'deep learning', 'natural language processing', 'computer vision',
  'data structures', 'system design', 'distributed systems', 'cloud computing',
  'ci/cd', 'rest api', 'restful api', 'graphql', 'unit testing', 'integration testing',
  'end-to-end testing', 'test driven development', 'agile', 'scrum', 'kanban',
  'product management', 'project management', 'cross-functional', 'stakeholder management',
  'version control', 'micro-frontends', 'microservices', 'event-driven', 'message queue',
  'relational database', 'nosql', 'data modeling', 'data visualization', 'data engineering',
  'etl', 'data pipeline', 'a/b testing', 'statistical analysis', 'predictive modeling',
  'responsive design', 'web accessibility', 'wcag', 'ui/ux', 'design systems',
  'performance optimization', 'search engine optimization', 'security', 'oauth', 'jwt',
  'kubernetes', 'docker', 'terraform', 'ansible', 'jenkins', 'github actions', 'gitlab ci',
  'aws', 'amazon web services', 'gcp', 'google cloud', 'azure', 'serverless', 'lambda',
  'node.js', 'next.js', 'react', 'react native', 'vue.js', 'angular', 'svelte', 'typescript',
  'javascript', 'python', 'java', 'c++', 'c#', 'golang', 'go', 'rust', 'ruby', 'php', 'swift',
  'kotlin', 'scala', 'sql', 'postgresql', 'postgres', 'mysql', 'mongodb', 'redis', 'dynamodb',
  'elasticsearch', 'kafka', 'rabbitmq', 'snowflake', 'bigquery', 'spark', 'airflow', 'dbt',
  'pandas', 'numpy', 'scikit-learn', 'pytorch', 'tensorflow', 'keras', 'hugging face', 'langchain',
  'tableau', 'power bi', 'excel', 'looker', 'figma', 'sketch', 'tailwind css', 'css', 'html',
  'sass', 'webpack', 'vite', 'prisma', 'drizzle', 'express', 'fastapi', 'django', 'flask',
  'spring boot', 'dotnet', 'linux', 'bash', 'git', 'jira', 'confluence', 'prometheus', 'grafana',
  'datadog', 'sentry', 'jest', 'vitest', 'cypress', 'playwright', 'storybook', 'three.js', 'webgl',
  'firebase', 'firestore', 'supabase', 'stripe', 'twilio', 'openapi', 'swagger',
];

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'will', 'your', 'our', 'you',
  'are', 'not', 'but', 'all', 'can', 'has', 'had', 'was', 'were', 'been', 'being', 'about',
  'into', 'over', 'after', 'before', 'between', 'under', 'above', 'such', 'through', 'during',
  'where', 'when', 'while', 'which', 'what', 'who', 'whom', 'their', 'them', 'they', 'there',
  'these', 'those', 'more', 'most', 'some', 'any', 'each', 'other', 'than', 'then', 'only',
  'also', 'very', 'well', 'just', 'like', 'make', 'made', 'work', 'working', 'role', 'team',
  'company', 'experience', 'years', 'year', 'strong', 'ability', 'skills', 'skill', 'required',
  'preferred', 'responsibilities', 'qualifications', 'looking', 'seeking', 'candidate', 'ideal',
  'including', 'across', 'within', 'using', 'used', 'build', 'building', 'develop', 'developing',
  'support', 'ensure', 'help', 'great', 'good', 'best', 'high', 'new', 'plus', 'must', 'should',
  'would', 'could', 'join', 'position', 'job', 'description', 'apply', 'equal', 'opportunity',
  'employer', 'benefits', 'salary', 'full', 'time', 'part', 'remote', 'hybrid', 'onsite',
  'excellent', 'communication', 'written', 'verbal', 'passion', 'fast', 'paced', 'environment',
  'collaborate', 'collaborative', 'self', 'motivated', 'detail', 'oriented', 'problem', 'solving',
  'proven', 'track', 'record', 'familiarity', 'knowledge', 'understanding', 'proficiency',
  'proficient', 'hands', 'bonus', 'nice', 'related', 'field', 'equivalent', 'minimum',
]);

const ACTION_VERBS = [
  'achieved', 'architected', 'automated', 'built', 'collaborated', 'configured', 'created',
  'cut', 'decreased', 'delivered', 'deployed', 'designed', 'developed', 'directed', 'drove',
  'eliminated', 'engineered', 'enhanced', 'established', 'executed', 'expanded', 'generated',
  'grew', 'implemented', 'improved', 'increased', 'initiated', 'integrated', 'launched', 'led',
  'managed', 'mentored', 'migrated', 'modernized', 'optimized', 'orchestrated', 'owned',
  'pioneered', 'produced', 'published', 'rebuilt', 'redesigned', 'reduced', 'refactored',
  'researched', 'resolved', 'scaled', 'shipped', 'simplified', 'spearheaded', 'standardized',
  'streamlined', 'strengthened', 'structured', 'transformed', 'upgraded', 'validated',
];

const PASSIVE_PHRASES = [
  'responsible for',
  'duties included',
  'tasked with',
  'helped with',
  'worked on',
  'assisted with',
  'was involved in',
  'in charge of',
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeText(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

function containsTerm(normalizedHaystack: string, term: string): boolean {
  const cleanTerm = term.toLowerCase().trim();
  if (!cleanTerm) return false;
  // Handle special tokens like C++, C#, Node.js, CI/CD, .NET
  if (/[+#./]/.test(cleanTerm)) {
    const pattern = new RegExp(`(^|[\\s,;:()\\[\\]])${escapeRegex(cleanTerm)}($|[\\s,;:()\\[\\].])`, 'i');
    return pattern.test(` ${normalizedHaystack} `);
  }
  const pattern = new RegExp(`\\b${escapeRegex(cleanTerm)}\\b`, 'i');
  return pattern.test(normalizedHaystack);
}

/**
 * Deterministic keyword extraction from a Job Description.
 * Prioritizes recognized technical/domain phrases and high-signal domain terms.
 */
export function extractJdKeywords(jobDescription: string): string[] {
  const normalized = normalizeText(jobDescription);
  const found = new Map<string, string>();

  // 1. Match known technical & domain phrases first
  for (const phrase of TECH_PHRASES) {
    if (containsTerm(normalized, phrase)) {
      found.set(phrase.toLowerCase(), phrase);
    }
  }

  // 2. Extract capitalized/technical tokens and frequent domain nouns (excluding stopwords)
  const rawTokens = jobDescription
    .replace(/[^a-zA-Z0-9+#./\-\s]/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^[.\-/]+|[.\-/]+$/g, ''))
    .filter((t) => t.length >= 2 && t.length <= 32);

  const freq = new Map<string, { count: number; original: string }>();
  for (const token of rawTokens) {
    const lower = token.toLowerCase();
    if (STOPWORDS.has(lower) || /^\d+$/.test(lower)) continue;
    if (found.has(lower)) continue;
    const isLikelyTech =
      /[A-Z]{2,}/.test(token) ||
      /[+#.]/.test(token) ||
      (token.length >= 4 && /^[A-Z][a-z]/.test(token));
    const entry = freq.get(lower);
    if (entry) {
      entry.count += isLikelyTech ? 2 : 1;
    } else {
      freq.set(lower, { count: isLikelyTech ? 2 : 1, original: token });
    }
  }

  const supplemental = Array.from(freq.entries())
    .filter(([, meta]) => meta.count >= 2)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, Math.max(0, 28 - found.size));

  for (const [lower, meta] of supplemental) {
    if (!found.has(lower)) {
      found.set(lower, meta.original.toLowerCase());
    }
  }

  // Fallback if JD is very short
  if (found.size < 5) {
    const fallbackWords = Array.from(freq.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 12);
    for (const [lower, meta] of fallbackWords) {
      found.set(lower, meta.original.toLowerCase());
    }
  }

  return Array.from(found.values()).slice(0, 32);
}

function splitResumeAreas(resumeText: string): {
  skillsBlock: string;
  experienceProjectBlock: string;
  educationBlock: string;
} {
  const lines = resumeText.split(/\r?\n/);
  let current: 'other' | 'skills' | 'exp' | 'edu' = 'other';
  const buckets = { skills: [] as string[], exp: [] as string[], edu: [] as string[] };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    const lower = line.toLowerCase().replace(/[:\-_]+$/g, '').trim();

    if (/^(technical\s+)?skills|core\s+competencies|technologies|tech\s+stack$/i.test(lower)) {
      current = 'skills';
      continue;
    }
    if (/^(work\s+|professional\s+)?experience|employment|projects|internships?|activities|hackathons?$/i.test(lower)) {
      current = 'exp';
      continue;
    }
    if (/^education|academic|certifications?|licenses?$/i.test(lower)) {
      current = 'edu';
      continue;
    }
    if (/^(professional\s+)?summary|profile|objective$/i.test(lower)) {
      current = 'other';
      continue;
    }

    if (current === 'skills') buckets.skills.push(line);
    else if (current === 'exp') buckets.exp.push(line);
    else if (current === 'edu') buckets.edu.push(line);
  }

  return {
    skillsBlock: buckets.skills.join('\n'),
    experienceProjectBlock: buckets.exp.join('\n') || resumeText,
    educationBlock: buckets.edu.join('\n') || resumeText,
  };
}

/**
 * Transparent Five-Component Deterministic ATS Compatibility Engine (Total: 100 pts)
 * Uses identical rules for both Original and Tailored resumes — never inflates scores.
 */
export function calculateAtsScore(
  resumeText: string,
  jobDescription: string,
  careerLevel: CareerLevel
): AtsScoreResult {
  const normalizedResume = normalizeText(resumeText);
  const normalizedJd = normalizeText(jobDescription);
  const jdKeywords = extractJdKeywords(jobDescription);

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const kw of jdKeywords) {
    if (containsTerm(normalizedResume, kw)) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  const totalJdKeywords = Math.max(1, jdKeywords.length);

  // A. Keyword Match — 40 points: Matched JD Keywords / Total JD Keywords * 40
  const keywordScore = Math.min(
    40,
    Math.round((matchedKeywords.length / totalJdKeywords) * 40)
  );

  // B. Skills Alignment — 20 points
  // Evaluates JD skills present in both Skills section AND Experience/Projects
  const { skillsBlock, experienceProjectBlock, educationBlock } = splitResumeAreas(resumeText);
  const normSkills = normalizeText(skillsBlock);
  const normExpProj = normalizeText(experienceProjectBlock);

  let inBothCount = 0;
  let inOneOnlyCount = 0;
  const recognizedJdSkills = jdKeywords.filter((kw) => TECH_PHRASES.includes(kw.toLowerCase()));
  const skillPool = recognizedJdSkills.length >= 3 ? recognizedJdSkills : jdKeywords;

  for (const skill of skillPool) {
    const inSkills = normSkills.length > 0 && containsTerm(normSkills, skill);
    const inExp = containsTerm(normExpProj, skill);
    if (inSkills && inExp) {
      inBothCount += 1;
    } else if (inSkills || inExp) {
      inOneOnlyCount += 1;
    }
  }

  const weightedSkillHits = inBothCount * 1.0 + inOneOnlyCount * 0.45;
  const skillsScore = Math.min(
    20,
    Math.round((weightedSkillHits / Math.max(1, skillPool.length)) * 20)
  );

  // C. Experience / Project Relevance — 20 points
  // Adapts criteria to careerLevel
  let relevanceScore = 0;
  const relevanceDetails: string[] = [];

  const expKeywordOverlap = jdKeywords.filter((kw) => containsTerm(normExpProj, kw)).length;
  const expOverlapPts = Math.min(10, Math.round((expKeywordOverlap / totalJdKeywords) * 12));
  relevanceScore += expOverlapPts;
  relevanceDetails.push(
    `${expKeywordOverlap} of ${totalJdKeywords} JD terms appear directly inside experience or project descriptions.`
  );

  const metricMatches = resumeText.match(/(\d+%|\$\d[\d,.]*[kmb]?|\b\d+\+?\s*(users|clients|requests|ms|seconds|hours|days|projects|team|engineers|features|endpoints|records|customers|x)\b)/gi) || [];

  if (careerLevel === 'student' || careerLevel === 'fresher') {
    const hasProjects = /\b(projects?|capstone|portfolio|built|developed|github)\b/i.test(resumeText);
    const hasInternOrActivity = /\b(intern|internship|hackathon|coursework|club|teaching assistant|research|volunteer|open[- ]source)\b/i.test(resumeText);
    const hasConcreteArtifacts = metricMatches.length >= 2 || /\b(deployed|github\.com|live demo|architecture|api)\b/i.test(resumeText);

    if (hasProjects) {
      relevanceScore += 4;
      relevanceDetails.push('Includes substantive project evidence aligned to student/fresher evaluation criteria.');
    } else {
      relevanceDetails.push('Missing clear Projects section or project descriptions.');
    }
    if (hasInternOrActivity) {
      relevanceScore += 3;
      relevanceDetails.push('Demonstrates internships, coursework, hackathons, or technical activities.');
    } else {
      relevanceDetails.push('Add relevant coursework, hackathons, or internship experience to strengthen early-career fit.');
    }
    if (hasConcreteArtifacts) {
      relevanceScore += 3;
      relevanceDetails.push('Demonstrates tangible outcomes, deployments, or measurable results.');
    }
  } else {
    // Experienced (3+ years)
    const hasWorkExp = /\b(experience|employment|senior|lead|staff|principal|manager|engineer|architect|analyst)\b/i.test(resumeText);
    const hasLeadership = /\b(led|mentored|spearheaded|architected|owned|directed|managed|cross-functional|stakeholders|roadmap|strategy)\b/i.test(resumeText);
    const hasBusinessImpact = metricMatches.length >= 3;

    if (hasWorkExp) {
      relevanceScore += 4;
      relevanceDetails.push('Contains structured professional work history aligned to experienced-level roles.');
    }
    if (hasLeadership) {
      relevanceScore += 3;
      relevanceDetails.push('Shows leadership, architectural ownership, or cross-functional impact.');
    } else {
      relevanceDetails.push('Highlight scope, mentorship, or technical ownership where truthful.');
    }
    if (hasBusinessImpact) {
      relevanceScore += 3;
      relevanceDetails.push(`Found ${metricMatches.length} quantified impact signals in work history.`);
    } else {
      relevanceDetails.push('Quantified business outcomes (latency, scale, revenue, efficiency) are sparse.');
    }
  }
  relevanceScore = Math.min(20, relevanceScore);

  // D. Presentation and Formatting — 10 points
  let formattingScore = 0;
  const formattingDetails: string[] = [];

  const standardHeadingsFound = [
    /\b(education|academic)\b/i,
    /\b(skills|technologies|competencies)\b/i,
    /\b(experience|projects|internships?)\b/i,
  ].filter((re) => re.test(resumeText)).length;

  if (standardHeadingsFound >= 3) {
    formattingScore += 2;
    formattingDetails.push('Standard ATS-readable section headings detected.');
  } else {
    formattingDetails.push('Missing one or more standard ATS headings (Education, Skills, Experience/Projects).');
  }

  const hasEmail = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(resumeText);
  const hasContactLink = /(linkedin\.com|github\.com|https?:\/\/|\+?\d[\d\s().\-]{8,})/i.test(resumeText);
  if (hasEmail && hasContactLink) {
    formattingScore += 2;
    formattingDetails.push('Valid email and contact/profile links detected.');
  } else if (hasEmail || hasContactLink) {
    formattingScore += 1;
    formattingDetails.push('Partial contact details detected; include both email and LinkedIn/GitHub or phone.');
  } else {
    formattingDetails.push('Missing clear contact details (email, phone, or profile link).');
  }

  const actionVerbHits = ACTION_VERBS.filter((verb) =>
    new RegExp(`\\b${verb}\\b`, 'i').test(resumeText)
  ).length;
  if (actionVerbHits >= 5) {
    formattingScore += 2;
    formattingDetails.push(`Strong action verb variety detected (${actionVerbHits} distinct verbs).`);
  } else if (actionVerbHits >= 2) {
    formattingScore += 1;
    formattingDetails.push(`Moderate action verbs (${actionVerbHits} found); start bullets with stronger impact verbs.`);
  } else {
    formattingDetails.push('Very few strong action verbs detected at the start of accomplishments.');
  }

  const passiveHits = PASSIVE_PHRASES.filter((phrase) => normalizedResume.includes(phrase));
  if (passiveHits.length === 0) {
    formattingScore += 2;
    formattingDetails.push('Free of passive phrases such as "Responsible for" or "Duties included".');
  } else {
    formattingDetails.push(`Contains passive phrasing (${passiveHits.join(', ')}) that weakens ATS readability.`);
  }

  const wordCount = resumeText.trim().split(/\s+/).filter(Boolean).length;
  const idealMin = careerLevel === 'experienced' ? 320 : 200;
  const idealMax = careerLevel === 'experienced' ? 1100 : 750;
  if (wordCount >= idealMin && wordCount <= idealMax) {
    formattingScore += 2;
    formattingDetails.push(`Concise ATS-friendly length (${wordCount} words).`);
  } else if (wordCount >= 120 && wordCount <= 1400) {
    formattingScore += 1;
    formattingDetails.push(`Resume length is ${wordCount} words (recommended ${idealMin}–${idealMax} for ${careerLevel}).`);
  } else {
    formattingDetails.push(`Word count (${wordCount}) is outside the optimal ATS range.`);
  }
  formattingScore = Math.min(10, formattingScore);

  // E. Qualifications Match — 10 points
  let qualificationsScore = 0;
  const qualDetails: string[] = [];

  const jdMentionsDegree = /\b(bachelor|master|b\.?s\.?|m\.?s\.?|b\.?tech|m\.?tech|ph\.?d|degree|computer science|engineering|enrolled|pursuing)\b/i.test(normalizedJd);
  const resumeHasDegree = /\b(bachelor|master|b\.?s\.?|m\.?s\.?|b\.?tech|m\.?tech|b\.?sc|m\.?sc|ph\.?d|university|college|institute|gpa|degree|diploma)\b/i.test(educationBlock) ||
    /\b(bachelor|master|b\.?s\.?|m\.?s\.?|b\.?tech|university|college)\b/i.test(resumeText);

  if (resumeHasDegree) {
    qualificationsScore += 4;
    qualDetails.push('Education/degree credentials present and parseable.');
  } else if (!jdMentionsDegree) {
    qualificationsScore += 3;
    qualDetails.push('No strict degree requirement detected in the JD.');
  } else {
    qualDetails.push('JD references formal education or degree credentials not clearly detected in resume.');
  }

  const jdMentionsCert = /\b(certif|aws certified|pmp|cka|scrum master|google cloud|azure)\b/i.test(normalizedJd);
  const resumeHasCert = /\b(certif|certified|aws|gcp|azure|coursera|udemy|specialization|license)\b/i.test(resumeText);
  if (resumeHasCert) {
    qualificationsScore += 3;
    qualDetails.push('Relevant certifications or specialized credentials detected.');
  } else if (!jdMentionsCert) {
    qualificationsScore += 2;
    qualDetails.push('No mandatory certifications required by the target JD.');
  } else {
    qualDetails.push('Target JD mentions certifications not yet listed in your resume.');
  }

  const jdYearsMatch = normalizedJd.match(/(\d+)\+?\s*(?:to\s*\d+\s*)?years?/i);
  const requiredYears = jdYearsMatch ? parseInt(jdYearsMatch[1], 10) : 0;
  const levelFit =
    (careerLevel === 'student' && requiredYears <= 1) ||
    (careerLevel === 'fresher' && requiredYears <= 2) ||
    (careerLevel === 'experienced' && (requiredYears <= 8 || /\b(201\d|202\d)\b/.test(resumeText)));

  if (levelFit || requiredYears === 0) {
    qualificationsScore += 3;
    qualDetails.push(`Experience level aligns with target role requirements (${careerLevel} profile).`);
  } else {
    qualificationsScore += 1;
    qualDetails.push(`JD references ${requiredYears}+ years of experience compared to selected ${careerLevel} level.`);
  }
  qualificationsScore = Math.min(10, qualificationsScore);

  const totalScore = Math.min(
    100,
    keywordScore + skillsScore + relevanceScore + formattingScore + qualificationsScore
  );

  const components: AtsComponentBreakdown[] = [
    {
      key: 'keywordMatch',
      label: 'Keyword Match',
      score: keywordScore,
      maxScore: 40,
      explanation: `${matchedKeywords.length} of ${totalJdKeywords} deterministic JD keywords matched (${Math.round((matchedKeywords.length / totalJdKeywords) * 100)}%).`,
      details: [
        `Formula: (${matchedKeywords.length} matched / ${totalJdKeywords} JD keywords) × 40 = ${keywordScore}/40.`,
      ],
    },
    {
      key: 'skillsAlignment',
      label: 'Skills Alignment',
      score: skillsScore,
      maxScore: 20,
      explanation: `${inBothCount} core JD skills verified in both Skills and Experience/Projects; ${inOneOnlyCount} in one section only.`,
      details: [
        'Full weight awarded when a skill appears in both the Skills inventory and applied Experience/Projects bullets.',
      ],
    },
    {
      key: 'experienceRelevance',
      label: 'Experience & Project Relevance',
      score: relevanceScore,
      maxScore: 20,
      explanation:
        careerLevel === 'experienced'
          ? 'Evaluated against professional work scope, leadership ownership, and quantified business impact.'
          : 'Evaluated against project depth, internships, hackathons, coursework, and technical artifacts.',
      details: relevanceDetails,
    },
    {
      key: 'presentationFormatting',
      label: 'Presentation & Formatting',
      score: formattingScore,
      maxScore: 10,
      explanation: 'Deterministic audit of ATS headings, contact links, action verbs, passive phrasing, and length.',
      details: formattingDetails,
    },
    {
      key: 'qualificationsMatch',
      label: 'Qualifications Match',
      score: qualificationsScore,
      maxScore: 10,
      explanation: 'Evaluates degree credentials, certifications, and role experience-level alignment.',
      details: qualDetails,
    },
  ];

  return {
    totalScore,
    maxScore: 100,
    components,
    matchedKeywords,
    missingKeywords,
    totalJdKeywords,
    disclaimer:
      'Estimated ATS compatibility score calculated deterministically from keyword overlap, skills placement, career-level relevance, formatting checks, and qualifications — not an official score from a commercial ATS vendor.',
  };
}

/**
 * Converts a structured ApprovedResumePayload into clean plain text
 * so the exact same deterministic ATS engine can re-score tailored or user-edited resumes.
 */
export function resumePayloadToPlainText(payload: ApprovedResumePayload): string {
  const lines: string[] = [];

  lines.push(payload.contact.name);
  const contactRow = [
    payload.contact.email,
    payload.contact.phone,
    payload.contact.location,
    ...payload.contact.links,
  ].filter(Boolean);
  if (contactRow.length) lines.push(contactRow.join(' | '));
  lines.push('');

  const addSummary = () => {
    if (!payload.summary.trim()) return;
    lines.push('PROFESSIONAL SUMMARY');
    lines.push(payload.summary.trim());
    lines.push('');
  };

  const addSkills = () => {
    if (!payload.skills.length) return;
    lines.push('SKILLS');
    lines.push(payload.skills.join(', '));
    lines.push('');
  };

  const addExperience = () => {
    if (!payload.experience.length) return;
    lines.push(payload.careerLevel === 'student' ? 'INTERNSHIPS & ACTIVITIES' : 'WORK EXPERIENCE');
    for (const exp of payload.experience) {
      lines.push(`${exp.role} — ${exp.company} (${exp.dates})`);
      for (const bullet of exp.bullets) {
        if (bullet.trim()) lines.push(`- ${bullet.trim()}`);
      }
    }
    lines.push('');
  };

  const addProjects = () => {
    if (!payload.projects.length) return;
    lines.push('PROJECTS');
    for (const proj of payload.projects) {
      lines.push(`${proj.name}${proj.technologies ? ` | ${proj.technologies}` : ''}${proj.dates ? ` (${proj.dates})` : ''}`);
      for (const bullet of proj.bullets) {
        if (bullet.trim()) lines.push(`- ${bullet.trim()}`);
      }
    }
    lines.push('');
  };

  const addEducation = () => {
    if (!payload.education.length) return;
    lines.push('EDUCATION');
    for (const edu of payload.education) {
      lines.push(`${edu.degree} — ${edu.institution} (${edu.dates})`);
      for (const d of edu.details) {
        if (d.trim()) lines.push(`- ${d.trim()}`);
      }
    }
    lines.push('');
  };

  const addExtras = () => {
    if (payload.activities.length) {
      lines.push('ACTIVITIES');
      for (const act of payload.activities) lines.push(`- ${act}`);
      lines.push('');
    }
    if (payload.certifications.length) {
      lines.push('CERTIFICATIONS');
      for (const cert of payload.certifications) lines.push(`- ${cert}`);
      lines.push('');
    }
  };

  if (payload.careerLevel === 'student') {
    addEducation();
    addSkills();
    addProjects();
    addExperience();
    addSummary();
    addExtras();
  } else if (payload.careerLevel === 'fresher') {
    addSummary();
    addSkills();
    addProjects();
    addExperience();
    addEducation();
    addExtras();
  } else {
    addSummary();
    addSkills();
    addExperience();
    addProjects();
    addEducation();
    addExtras();
  }

  return lines.join('\n').trim();
}
