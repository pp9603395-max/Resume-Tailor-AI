import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import {
  CareerLevelSchema,
  ResumeFormatOptionsSchema,
  type ApprovedResumePayload,
  type ResumeFormatOptions,
} from './src/types/resume.ts';
import { calculateAtsScore, resumePayloadToPlainText } from './src/server/atsEngine.ts';
import {
  buildParseResponse,
  extractTextFromFile,
  SCANNED_PDF_ERROR_MESSAGE,
} from './src/server/resumeParser.ts';
import {
  checkLlmHealth,
  evaluateInterviewAnswer,
  LlmServiceError,
  runCareerPrepWorkflow,
  runRoadmapWorkflow,
  runTailorWorkflow,
} from './src/server/tailorService.ts';
import {
  DEFAULT_FORMAT_OPTIONS,
  generateAtsDocx,
  generateAtsPdf,
} from './src/server/exportService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// In-memory sliding-window IP rate limiter for AI endpoints (max 45 requests per IP per hour)
const aiRateMap = new Map<string, number[]>();
const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_MAX_REQUESTS = 45;

function checkAiRateLimit(req: Request, res: Response, next: NextFunction) {
  const key = req.ip || 'unknown';
  const now = Date.now();

  // Opportunistic cleanup so stale IP buckets do not accumulate indefinitely
  if (aiRateMap.size > 500) {
    for (const [ipKey, list] of aiRateMap.entries()) {
      const fresh = list.filter((ts) => now - ts < RATE_WINDOW_MS);
      if (fresh.length === 0) {
        aiRateMap.delete(ipKey);
      } else {
        aiRateMap.set(ipKey, fresh);
      }
    }
  }

  const timestamps = (aiRateMap.get(key) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    aiRateMap.set(key, timestamps);
    return res.status(429).json({
      error: `Hourly AI request limit reached (${RATE_MAX_REQUESTS} requests per IP per hour). Please try again later.`,
    });
  }
  timestamps.push(now);
  aiRateMap.set(key, timestamps);
  next();
}

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedMimes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/octet-stream',
    ];
    if ((ext === '.pdf' || ext === '.docx') && allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF (.pdf) and Word (.docx) files are accepted.'));
    }
  },
});

const TailorRequestSchema = z.object({
  careerLevel: CareerLevelSchema,
  resumeText: z.string().min(60, 'Resume text must be at least 60 characters.').max(60000),
  jobDescription: z.string().min(40, 'Job description must be at least 40 characters.').max(30000),
  companyName: z.string().max(120).optional().default(''),
  roleTitle: z.string().max(160).optional().default(''),
});

const SecondaryAiRequestSchema = TailorRequestSchema.extend({
  missingKeywords: z.array(z.string().max(80)).max(60).optional(),
  matchedKeywords: z.array(z.string().max(80)).max(60).optional(),
});

const EvaluateAnswerRequestSchema = z.object({
  question: z.string().min(8).max(800),
  category: z.string().min(2).max(60),
  userAnswer: z.string().min(20, 'Please write at least 20 characters for your practice answer.').max(6000),
  resumeText: z.string().min(40).max(60000),
  jobDescription: z.string().min(20).max(30000),
  careerLevel: CareerLevelSchema,
  roleTitle: z.string().max(160).optional().default(''),
  companyName: z.string().max(120).optional().default(''),
});

const ApprovedResumeSchema = z.object({
  careerLevel: CareerLevelSchema,
  contact: z.object({
    name: z.string().max(140),
    email: z.string().max(180),
    phone: z.string().max(60),
    location: z.string().max(140),
    links: z.array(z.string().max(260)).max(8),
  }),
  summary: z.string().max(5000),
  skills: z.array(z.string().max(80)).max(80),
  experience: z
    .array(
      z.object({
        role: z.string().max(160),
        company: z.string().max(160),
        dates: z.string().max(80),
        bullets: z.array(z.string().max(800)).max(20),
      })
    )
    .max(20),
  projects: z
    .array(
      z.object({
        name: z.string().max(160),
        technologies: z.string().max(240),
        dates: z.string().max(80),
        bullets: z.array(z.string().max(800)).max(15),
      })
    )
    .max(20),
  education: z
    .array(
      z.object({
        institution: z.string().max(180),
        degree: z.string().max(180),
        dates: z.string().max(80),
        details: z.array(z.string().max(400)).max(12),
      })
    )
    .max(10),
  activities: z.array(z.string().max(400)).max(20),
  certifications: z.array(z.string().max(300)).max(20),
});

const AtsScoreRequestSchema = z.object({
  careerLevel: CareerLevelSchema,
  jobDescription: z.string().min(20).max(30000),
  resumeText: z.string().max(60000).optional(),
  approvedResume: ApprovedResumeSchema.optional(),
});

function extractFormatOptions(body: unknown): ResumeFormatOptions {
  const rawOpts = (body as { formatOptions?: unknown } | undefined)?.formatOptions;
  const parsed = ResumeFormatOptionsSchema.safeParse(rawOpts);
  return parsed.success ? parsed.data : DEFAULT_FORMAT_OPTIONS;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  // Live AI Health check (cached 60s server-side)
  app.get('/api/health', async (_req, res) => {
    const health = await checkLlmHealth();
    res.json({
      ...health,
      service: 'ResumeTailor AI',
    });
  });

  // POST /api/parse — Supports multipart PDF/DOCX upload or JSON pasted text
  app.post('/api/parse', (req, res) => {
    const contentType = req.headers['content-type'] || '';

    if (contentType.includes('multipart/form-data')) {
      upload.single('file')(req, res, async (uploadErr) => {
        if (uploadErr) {
          const msg =
            uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE'
              ? 'File exceeds the 5 MB upload limit.'
              : uploadErr instanceof Error
                ? uploadErr.message
                : 'File upload failed.';
          return res.status(400).json({ error: msg });
        }

        const file = req.file;
        if (!file) {
          return res.status(400).json({ error: 'No resume file was uploaded.' });
        }

        try {
          const { rawText, sourceType } = await extractTextFromFile(
            file.buffer,
            file.originalname,
            file.mimetype
          );
          const payload = buildParseResponse(rawText, file.originalname, sourceType);
          return res.json(payload);
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Unable to parse resume file.';
          const isScanned = message === SCANNED_PDF_ERROR_MESSAGE;
          return res.status(422).json({
            error: message,
            code: isScanned ? 'SCANNED_PDF' : 'PARSE_ERROR',
          });
        }
      });
      return;
    }

    const PasteSchema = z.object({
      text: z.string().min(40, 'Please paste at least 40 characters of resume text.').max(60000),
      fileName: z.string().max(180).optional().default('Pasted Resume.txt'),
      sourceType: z.enum(['paste', 'sample']).optional().default('paste'),
    });

    const parsed = PasteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid resume text input.',
      });
    }

    const payload = buildParseResponse(
      parsed.data.text,
      parsed.data.fileName,
      parsed.data.sourceType
    );
    return res.json(payload);
  });

  // POST /api/ats-score — Deterministic 5-component ATS scoring for raw text or approved resume edits
  app.post('/api/ats-score', (req, res) => {
    const parsed = AtsScoreRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid ATS scoring payload.',
      });
    }

    const { careerLevel, jobDescription, resumeText, approvedResume } = parsed.data;
    const textToScore = approvedResume
      ? resumePayloadToPlainText(approvedResume as ApprovedResumePayload)
      : resumeText || '';

    if (textToScore.trim().length < 20) {
      return res.status(400).json({ error: 'Resume content is required to calculate an ATS score.' });
    }

    const score = calculateAtsScore(textToScore, jobDescription, careerLevel);
    return res.json(score);
  });

  // POST /api/tailor — Fast core AI tailoring + deterministic before/after ATS scoring
  app.post('/api/tailor', checkAiRateLimit, async (req, res) => {
    const parsed = TailorRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid tailoring request.',
      });
    }

    try {
      const result = await runTailorWorkflow(parsed.data);
      return res.json(result);
    } catch (err) {
      if (err instanceof LlmServiceError) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      const message =
        err instanceof Error ? err.message : 'An unexpected error occurred during tailoring.';
      const status = /RESOURCE_EXHAUSTED|429|rate limit/i.test(message)
        ? 429
        : /PERMISSION_DENIED|API_KEY_INVALID|not configured|LLM_PROVIDER|LLM_API_KEY/i.test(message)
          ? 503
          : 500;
      return res.status(status).json({ error: message });
    }
  });

  // POST /api/roadmap — Role-specific 4-phase learning roadmap + skill gap plans
  app.post('/api/roadmap', checkAiRateLimit, async (req, res) => {
    const parsed = SecondaryAiRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid roadmap request.',
      });
    }

    try {
      const result = await runRoadmapWorkflow(parsed.data);
      return res.json(result);
    } catch (err) {
      if (err instanceof LlmServiceError) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      const message =
        err instanceof Error ? err.message : 'An unexpected error occurred while generating the roadmap.';
      const status = /RESOURCE_EXHAUSTED|429|rate limit/i.test(message)
        ? 429
        : /PERMISSION_DENIED|API_KEY_INVALID|not configured|LLM_PROVIDER|LLM_API_KEY/i.test(message)
          ? 503
          : 500;
      return res.status(status).json({ error: message });
    }
  });

  // POST /api/career-prep — Cover letter, LinkedIn, outreach assets, and 16-20 interview questions
  app.post('/api/career-prep', checkAiRateLimit, async (req, res) => {
    const parsed = SecondaryAiRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid career prep request.',
      });
    }

    try {
      const result = await runCareerPrepWorkflow(parsed.data);
      return res.json(result);
    } catch (err) {
      if (err instanceof LlmServiceError) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      const message =
        err instanceof Error ? err.message : 'An unexpected error occurred while generating career prep.';
      const status = /RESOURCE_EXHAUSTED|429|rate limit/i.test(message)
        ? 429
        : /PERMISSION_DENIED|API_KEY_INVALID|not configured|LLM_PROVIDER|LLM_API_KEY/i.test(message)
          ? 503
          : 500;
      return res.status(status).json({ error: message });
    }
  });

  // POST /api/evaluate-answer — Interactive STAR interview answer evaluation grounded strictly in user's resume
  app.post('/api/evaluate-answer', checkAiRateLimit, async (req, res) => {
    const parsed = EvaluateAnswerRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid interview answer evaluation request.',
      });
    }

    try {
      const result = await evaluateInterviewAnswer(parsed.data);
      return res.json(result);
    } catch (err) {
      if (err instanceof LlmServiceError) {
        return res.status(err.statusCode).json({ error: err.message });
      }
      const message =
        err instanceof Error ? err.message : 'Unable to evaluate your answer right now.';
      const status = /RESOURCE_EXHAUSTED|429|rate limit/i.test(message)
        ? 429
        : /PERMISSION_DENIED|API_KEY_INVALID|not configured|LLM_PROVIDER|LLM_API_KEY/i.test(message)
          ? 503
          : 500;
      return res.status(status).json({ error: message });
    }
  });

  // POST /api/export/pdf — Generates real text-selectable 2D ATS PDF with template & typography options
  app.post('/api/export/pdf', async (req, res) => {
    const parsed = ApprovedResumeSchema.safeParse(req.body?.resume ?? req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid resume payload for PDF export.',
      });
    }

    const formatOptions = extractFormatOptions(req.body);

    try {
      const pdfBytes = await generateAtsPdf(
        parsed.data as ApprovedResumePayload,
        formatOptions
      );
      const safeFileBase = (parsed.data.contact.name || 'Resume')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .slice(0, 60);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeFileBase}_ATS_Resume.pdf"`
      );
      return res.send(Buffer.from(pdfBytes));
    } catch (err) {
      console.error('PDF export error:', err instanceof Error ? err.message : err);
      return res.status(500).json({ error: 'Failed to generate ATS PDF file.' });
    }
  });

  // POST /api/export/docx — Generates real editable single-column ATS DOCX matching template & options
  app.post('/api/export/docx', async (req, res) => {
    const parsed = ApprovedResumeSchema.safeParse(req.body?.resume ?? req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid resume payload for DOCX export.',
      });
    }

    const formatOptions = extractFormatOptions(req.body);

    try {
      const docxBuffer = await generateAtsDocx(
        parsed.data as ApprovedResumePayload,
        formatOptions
      );
      const safeFileBase = (parsed.data.contact.name || 'Resume')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .slice(0, 60);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${safeFileBase}_ATS_Resume.docx"`
      );
      return res.send(docxBuffer);
    } catch (err) {
      console.error('DOCX export error:', err instanceof Error ? err.message : err);
      return res.status(500).json({ error: 'Failed to generate editable DOCX file.' });
    }
  });

  // Explicit JSON 404 for any unmatched /api/* route (registered BEFORE static/Vite SPA middleware)
  app.use('/api', (req, res) => {
    return res.status(404).json({
      error: `API route not found: ${req.method} ${req.originalUrl}`,
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(distPath, 'index.html');
    app.use(express.static(distPath, { index: false }));
    app.get(/^(?!\/api(?:\/|$)).*/, (_req, res) => {
      if (fs.existsSync(indexHtmlPath)) {
        return res.sendFile(indexHtmlPath);
      }
      return res
        .status(503)
        .type('text/plain')
        .send('Application build not found. Please run npm run build.');
    });
  }

  // Global Express error handler — ALWAYS returns JSON for /api/* routes (including Multer & SyntaxError)
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const errObj = err as { status?: number; statusCode?: number; message?: string; code?: string };
    const isSyntaxErr =
      err instanceof SyntaxError && (errObj.status === 400 || errObj.statusCode === 400);
    const isMulterErr = err instanceof multer.MulterError;

    const status = isSyntaxErr
      ? 400
      : isMulterErr
        ? err.code === 'LIMIT_FILE_SIZE'
          ? 413
          : 400
        : typeof errObj?.status === 'number' && errObj.status >= 400 && errObj.status < 600
          ? errObj.status
          : typeof errObj?.statusCode === 'number' && errObj.statusCode >= 400 && errObj.statusCode < 600
            ? errObj.statusCode
            : 500;

    const message = isSyntaxErr
      ? 'Malformed JSON payload in request body.'
      : isMulterErr && err.code === 'LIMIT_FILE_SIZE'
        ? 'File exceeds the 5 MB upload limit.'
        : err instanceof Error && err.message
          ? err.message
          : 'Internal server error';

    if (req.originalUrl.startsWith('/api')) {
      return res.status(status).json({ error: message });
    }

    return res.status(status).type('text/plain').send(message);
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ResumeTailor AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
