import mammoth from 'mammoth';
import { createRequire } from 'module';
import type { ParseResumeResponse, ParsedResumeSections, SourceType } from '../types/resume.ts';

const require = createRequire(import.meta.url);
// pdf-parse v1.1.1 ships a CommonJS module at pdf-parse/lib/pdf-parse.js
// Importing the internal lib avoids pdf-parse's index.js debug test file read quirk.
const pdfParseLib: (dataBuffer: Buffer) => Promise<{ text: string; numpages?: number }> =
  require('pdf-parse/lib/pdf-parse.js');

export const SCANNED_PDF_ERROR_MESSAGE =
  'This PDF appears to be scanned or contains text that could not be extracted. Please upload a text-based PDF or paste your resume content.';

function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function extractTextFromFile(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<{ rawText: string; sourceType: SourceType }> {
  if (!buffer || buffer.length === 0) {
    throw new Error('The uploaded file is empty (0 bytes). Please upload a valid PDF or DOCX resume.');
  }
  if (buffer.length > 5 * 1024 * 1024) {
    throw new Error('File exceeds the 5 MB upload limit. Please compress or paste your resume text.');
  }

  const lowerName = fileName.toLowerCase();
  const isPdf = mimeType === 'application/pdf' || lowerName.endsWith('.pdf');
  const isDocx =
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    lowerName.endsWith('.docx');

  if (isPdf) {
    let parsed: { text: string; numpages?: number };
    try {
      parsed = await pdfParseLib(buffer);
    } catch {
      throw new Error(
        'This PDF file appears corrupted, encrypted, or unsupported. Please upload an unlocked text-based PDF or paste your resume text.'
      );
    }
    const cleaned = cleanExtractedText(parsed.text || '');
    const meaningfulChars = cleaned.replace(/[^a-zA-Z0-9]/g, '').length;
    if (meaningfulChars < 40) {
      throw new Error(SCANNED_PDF_ERROR_MESSAGE);
    }
    return { rawText: cleaned, sourceType: 'pdf' };
  }

  if (isDocx) {
    let result: { value: string };
    try {
      result = await mammoth.extractRawText({ buffer });
    } catch {
      throw new Error(
        'This DOCX file could not be read. Please verify it is a valid .docx file or paste your resume text.'
      );
    }
    const cleaned = cleanExtractedText(result.value || '');
    const meaningfulChars = cleaned.replace(/[^a-zA-Z0-9]/g, '').length;
    if (meaningfulChars < 30) {
      throw new Error(
        'Could not extract readable text from this DOCX file. Please check the file or paste your resume text.'
      );
    }
    return { rawText: cleaned, sourceType: 'docx' };
  }

  throw new Error('Unsupported file type. Please upload a text-based PDF (.pdf) or Word (.docx) file (max 5 MB).');
}

export function parseResumeStructure(rawText: string): ParsedResumeSections {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const emailMatch = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = rawText.match(/(\+?\d{1,3}[\s.-]?)?(\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4})/);
  const linkMatches = rawText.match(/(https?:\/\/[^\s|,]+|(?:linkedin\.com|github\.com)\/[^\s|,]+)/gi) || [];

  const firstLine = lines[0] || 'Candidate Name';
  const name =
    firstLine.length <= 60 && !firstLine.includes('@') && !/resume|curriculum/i.test(firstLine)
      ? firstLine
      : 'Candidate';

  const sections: ParsedResumeSections = {
    contact: {
      name,
      email: emailMatch ? emailMatch[0] : '',
      phone: phoneMatch ? phoneMatch[0].trim() : '',
      location: '',
      links: Array.from(new Set(linkMatches)).slice(0, 4),
    },
    summary: '',
    skills: [],
    experience: [],
    projects: [],
    education: [],
    activities: [],
    certifications: [],
  };

  type Bucket = 'header' | 'summary' | 'skills' | 'experience' | 'projects' | 'education' | 'activities' | 'certifications';
  let activeBucket: Bucket = 'header';
  const buckets: Record<Bucket, string[]> = {
    header: [],
    summary: [],
    skills: [],
    experience: [],
    projects: [],
    education: [],
    activities: [],
    certifications: [],
  };

  for (const line of lines.slice(1)) {
    const headingCandidate = line.replace(/[:\-_]+$/g, '').trim();
    if (headingCandidate.length <= 42) {
      if (/^(professional\s+)?(summary|profile|objective|about)$/i.test(headingCandidate)) {
        activeBucket = 'summary';
        continue;
      }
      if (/^(technical\s+)?(skills|core\s+competencies|technologies|tech\s+stack)$/i.test(headingCandidate)) {
        activeBucket = 'skills';
        continue;
      }
      if (/^(work\s+|professional\s+)?(experience|employment(\s+history)?|internships?)$/i.test(headingCandidate)) {
        activeBucket = 'experience';
        continue;
      }
      if (/^(selected\s+|key\s+|academic\s+)?(projects?|personal\s+projects?)$/i.test(headingCandidate)) {
        activeBucket = 'projects';
        continue;
      }
      if (/^(education|academic\s+background)$/i.test(headingCandidate)) {
        activeBucket = 'education';
        continue;
      }
      if (/^(activities|leadership|extracurriculars?|hackathons?|volunteering)$/i.test(headingCandidate)) {
        activeBucket = 'activities';
        continue;
      }
      if (/^(certifications?|licenses?|awards?)$/i.test(headingCandidate)) {
        activeBucket = 'certifications';
        continue;
      }
    }
    buckets[activeBucket].push(line);
  }

  sections.summary = buckets.summary.join(' ').trim();

  if (buckets.skills.length) {
    const skillTokens = buckets.skills
      .join(', ')
      .replace(/[A-Za-z\s]+:\s*/g, '')
      .split(/[,|•·]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 1 && s.length <= 40);
    sections.skills = Array.from(new Set(skillTokens)).slice(0, 40);
  }

  // Group bullets under experience headings
  let expIndex = 0;
  for (const line of buckets.experience) {
    const isBullet = /^[•\-*▪–—]/.test(line);
    if (!isBullet && line.length <= 110 && (sections.experience.length === 0 || line.includes('|') || line.includes('—') || /\b20\d\d\b/.test(line))) {
      expIndex += 1;
      const parts = line.split(/\s*[|—–]\s*/);
      sections.experience.push({
        id: `exp-${expIndex}`,
        role: parts[0] || line,
        company: parts[1] || '',
        dates: parts[2] || '',
        bullets: [],
      });
    } else {
      if (sections.experience.length === 0) {
        expIndex += 1;
        sections.experience.push({
          id: `exp-${expIndex}`,
          role: 'Experience',
          company: '',
          dates: '',
          bullets: [],
        });
      }
      sections.experience[sections.experience.length - 1].bullets.push(line.replace(/^[•\-*▪–—]\s*/, ''));
    }
  }

  // Group bullets under project headings
  let projIndex = 0;
  for (const line of buckets.projects) {
    const isBullet = /^[•\-*▪–—]/.test(line);
    if (!isBullet && line.length <= 110 && (sections.projects.length === 0 || line.includes('|') || line.includes('—') || line.includes('-'))) {
      projIndex += 1;
      const parts = line.split(/\s*[|—]\s*/);
      sections.projects.push({
        id: `proj-${projIndex}`,
        name: parts[0] || line,
        technologies: parts[1] || '',
        dates: parts[2] || '',
        bullets: [],
      });
    } else {
      if (sections.projects.length === 0) {
        projIndex += 1;
        sections.projects.push({
          id: `proj-${projIndex}`,
          name: 'Project',
          technologies: '',
          dates: '',
          bullets: [],
        });
      }
      sections.projects[sections.projects.length - 1].bullets.push(line.replace(/^[•\-*▪–—]\s*/, ''));
    }
  }

  if (buckets.education.length) {
    sections.education.push({
      institution: buckets.education[0] || '',
      degree: buckets.education[1] || '',
      dates: '',
      details: buckets.education.slice(2),
    });
  }

  sections.activities = buckets.activities.map((l) => l.replace(/^[•\-*▪–—]\s*/, ''));
  sections.certifications = buckets.certifications.map((l) => l.replace(/^[•\-*▪–—]\s*/, ''));

  return sections;
}

export function buildParseResponse(
  rawText: string,
  fileName: string,
  sourceType: SourceType
): ParseResumeResponse {
  const cleaned = cleanExtractedText(rawText);
  const words = cleaned.split(/\s+/).filter(Boolean);
  return {
    rawText: cleaned,
    wordCount: words.length,
    charCount: cleaned.length,
    fileName,
    sourceType,
    sections: parseResumeStructure(cleaned),
  };
}
