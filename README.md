# ResumeTailor AI

APP URL:https://resume-tailor-ai-yruz.onrender.com/
An AI-powered ATS resume optimization and career readiness platform for **Students / Interns**, **Freshers (0–2 years)**, and **Experienced Professionals (3+ years)**.

## Key Features
- **Three Career-Level Modes & Synthetic Sample Workflows**: One-click sample resume + job description loaders clearly labeled as demonstration data, automatically adapting AI prompts, ATS relevance weighting, resume section order, and learning project difficulty.
- **Real PDF & DOCX Parsing (`POST /api/parse`)**: Uses `pdf-parse` and `mammoth` with 5 MB upload limits, MIME/extension validation, scanned-PDF detection, and a **"What the ATS Sees"** raw-text inspection modal.
- **Transparent Five-Component ATS Engine (`POST /api/ats-score`)**: Independent deterministic 100-point rubric (Keyword Match `/40`, Skills Alignment `/20`, Experience & Project Relevance `/20`, Presentation & Formatting `/10`, Qualifications Match `/10`) applied identically before and after tailoring.
- **Truthful AI Tailoring (`POST /api/tailor`)**: Powered by server-side Google Gemini (`@google/genai`, `gemini-4-hydrogen`) or optional OpenAI provider with strict Zod schema validation and zero skill/metric fabrication.
- **Five-Tab Workspace**:
  1. **ATS Score Breakdown** — Animated before/after gauges, five component bars, and filterable matched/missing keywords.
  2. **Side-by-Side Diff & Editor** — Word-level diffs with **Accept**, **Keep Original**, and **Inline Edit** per summary and bullet, plus X-Y-Z impact tips and live ATS re-scoring.
  3. **Live ATS-Safe Resume Preview & Export** — Strictly flat 2D single-column layout, **6-Second Recruiter Scan** top-third overlay, and real text-selectable PDF (`pdf-lib`) & editable DOCX (`docx`) downloads.
  4. **Skill Gaps & Learning Roadmap** — Must-Have vs. Nice-to-Have grouping, learning sequences, career-level mini-projects, and 3-state progress tracking synced to `localStorage` and Firestore.
  5. **Career Communication & Interview Prep** — Grounded Cover Letter, LinkedIn Headline, LinkedIn About (with Copy buttons), and 5–7 role-specific interview questions.
- **Safe 3D Visuals & Squircle Shift**: Lazy-loaded Three.js floating geometric orb with `Suspense`, `ErrorBoundary`, WebGL detection, software-WebGL pacing, and static SVG fallback, plus 3D perspective scanning loader and Framer Motion tilt cards respecting `prefers-reduced-motion`.
- **Cloud Persistence & Authentication**: Firebase Authentication (Google Sign-In) + Firestore with ESLint-verified, per-user isolated security rules (`firestore.rules`) for resume version history and learning progress.

## Design System Documentation
See `design-system/resumetailor/`:
- `MASTER.md` — Semantic tokens, light/dark parity, typography, spacing, and accessibility standards.
- `landing.md`, `workspace.md`, `analysis.md` — Page-level architecture overrides.

## Environment Variables
Copy `.env.example` and configure server-side secrets (never expose keys to client bundles):
- `GEMINI_API_KEY` — Required for server-side Gemini AI calls (`gemini-4-hydrogen`).
- `LLM_PROVIDER` — Optional (`gemini` default, or `openai`).
- `LLM_API_KEY` — Optional provider key when using `openai` or overriding `GEMINI_API_KEY`.
- `APP_URL` — Hosted application URL.

## Scripts
- `npm run dev` — Starts the Express + Vite full-stack development server on port `3000`.
- `npm run build` — Builds the production frontend bundle (`dist/`).
- `npm run start` — Runs the production Express server (`server.ts`).
- `npm run lint` — Runs TypeScript type-checking (`tsc --noEmit`).
- `npm run lint:rules` — Runs `@firebase/eslint-plugin-security-rules` against `firestore.rules`.

