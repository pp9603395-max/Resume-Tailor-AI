# ResumeTailor AI — Master Design System

## 1. Design Philosophy & Dials
- **Product Type**: AI-powered ATS Resume Optimization & Career Readiness SaaS.
- **Target Audience**: Students, interns, fresh graduates (0–2 yrs), and experienced professionals (3+ yrs).
- **Aesthetic Direction**: Editorial precision, high-trust minimal SaaS, light-mode first with full dark-mode parity.
- **Dials**: Visual Variance 5/10 · Motion 3/10 · Landing Density 4/10 · Workspace Density 6/10 · Analysis Density 7/10.

## 2. Color Palette & Semantic Tokens (60-30-10 Budget)
### Light Theme (Default)
- `--bg-canvas`: `#F8FAFC` (60% neutral canvas)
- `--bg-surface`: `#FFFFFF` (30% structural cards & panels)
- `--bg-subtle`: `#F1F5F9` (secondary surface & code blocks)
- `--border-subtle`: `#E2E8F0` (1px hairline dividers)
- `--text-primary`: `#0F172A` (15.4:1 contrast on white)
- `--text-secondary`: `#475569` (7.1:1 contrast on white)
- `--text-muted`: `#64748B` (4.6:1 contrast on white — WCAG AA compliant)
- `--accent-primary`: `#3730A3` (Deep Indigo — 10% action budget, 9.4:1 contrast with white text)
- `--accent-hover`: `#312E81`
- `--semantic-success`: `#047857` / surface `#ECFDF5` (Matched keywords & completed skills)
- `--semantic-warning`: `#B45309` / surface `#FFFBEB` (Missing keywords & warnings)
- `--semantic-error`: `#B91C1C` / surface `#FEF2F2` (Validation & upload errors)

### Dark Theme (`.dark`)
- `--bg-canvas`: `#0B1120`
- `--bg-surface`: `#111827`
- `--bg-subtle`: `#1E293B`
- `--border-subtle`: `#1F2937`
- `--text-primary`: `#F8FAFC`
- `--text-secondary`: `#CBD5E1`
- `--text-muted`: `#94A3B8`
- `--accent-primary`: `#6366F1`
- `--accent-hover`: `#818CF8`
- `--semantic-success`: `#34D399` / surface `rgba(16, 185, 129, 0.12)`
- `--semantic-warning`: `#FBBF24` / surface `rgba(245, 158, 11, 0.12)`
- `--semantic-error`: `#F87171` / surface `rgba(239, 68, 68, 0.12)`

## 3. Typography Scale (2+1 Font Rule)
- **Display / Headings / Brand**: `Plus Jakarta Sans` (`font-display`), tight tracking (`-0.02em`), weights 600–700.
- **Body / UI Prose**: `DM Sans` (`font-sans`), line-height 1.55–1.65, weights 400–500.
- **Data / Scores / Extracted ATS Raw Text**: `JetBrains Mono` (`font-mono tabular-nums`), strictly enforcing tabular numerals for vertical metric alignment.
- **Hero H1**: `clamp(2.25rem, 4vw, 3.75rem)` with `text-wrap: balance`.
- **Section H2**: `1.5rem–2rem`, SemiBold.
- **Body**: `0.9375rem–1rem` (15px–16px).
- **Metadata**: `0.75rem–0.8125rem` (12px–13px), rendered as unboxed prose with `·` separators.

## 4. Spacing, Radius, Elevation & Grid
- **Container Max Width**: `1280px` (`max-w-7xl`) on 1440px desktop baseline, `24px–32px` outer gutters.
- **Spacing Scale**: 4px base (`4, 8, 12, 16, 24, 32, 48, 64, 96px`). Outer container padding always `>=` inner gap.
- **Border Radius**: `6px` (small controls/tokens), `10px` (inputs/buttons), `14px` (cards), `18px` (dialogs), Squircle Shift superellipse clip-path for select interactive feature/mode cards.
- **Elevation**: Single-elevation depth — 1px hairline borders on flat surfaces (`border-slate-200 dark:border-slate-800`), avoiding nested cards inside cards.
- **Breakpoints**: `sm` 640px · `md` 768px · `lg` 1024px · `xl` 1280px.

## 5. Component Rules
- **Top Bar Contract**: Strictly 3 zones (`ResumeTailor AI` wordmark — 4 single-line links — 1 primary CTA). Zero subtitle tags or status dots in the header.
- **Buttons**: Horizontal padding ~2x vertical (`px-4 py-2`), single-line (`whitespace-nowrap shrink-0`), visible `focus-visible:ring-2` ring, minimum 40px touch height.
- **Icons**: Phosphor Icons (`@phosphor-icons/react`) exclusively, `aria-hidden="true"` on decorative icons, zero emojis as UI icons.
- **Forms & Validation**: Explicit labels, inline helper text, clear error banners with icons + text (never color alone).
- **ATS Score Visualization**: Dual before/after SVG radial arc gauge + 5 deterministic progress bars using `tabular-nums`, explicitly labeled as an estimated ATS compatibility score.

## 6. Motion & Accessibility Principles
- Routine feedback settles within `150ms–200ms` using `cubic-bezier(0.16, 1, 0.3, 1)`.
- Perspective tilt cards use restrained `rotateX`/`rotateY` (`±4deg` max) with Framer Motion springs and automatically disable under `prefers-reduced-motion`.
- 3D Hero scene lazy-loaded with Suspense + ErrorBoundary + static fallback + software WebGL pacing.
- ATS Resume Preview (Tab 3) and exported PDF/DOCX remain strictly flat 2D, single-column, and text-selectable.
- WCAG AA contrast (`>= 4.5:1`), semantic landmarks, keyboard-accessible tabs and modals.

## 7. Anti-Patterns (Strictly Forbidden)
- No static pill badge sandwiches on metadata.
- No thick left accent borders (`border-l-4`).
- No pulsing status dots (`animate-pulse` circles).
- No code-comment headings (`// 01`) or fake system telemetry tickers.
- No emojis as UI icons.
- No fabricating candidate skills or artificially inflating ATS scores.
