# Analysis Dashboard Override — ResumeTailor AI

## Layout & Density
- **Density**: 7/10 (high-clarity analytical telemetry with tabular numerals and actionable controls).

## Tab 1 — ATS Score Breakdown
- Side-by-side Original vs. Tailored radial SVG gauges with net score delta (`+N pts`), explicitly labeled *"Estimated ATS Compatibility Score"*.
- Five deterministic component breakdown bars (Keyword Match /40, Skills Alignment /20, Experience & Project Relevance /20, Presentation & Formatting /10, Qualifications Match /10) with per-component explanations.
- Interactive Matched Keywords (emerald + check icon) and Missing Keywords (amber + alert icon) lists with click-to-filter/highlight behavior.

## Tab 2 — Side-by-Side Diff & Editor
- Structured Original vs. AI-Suggested comparison for Summary, Experience bullets, and Project bullets with word-level change highlights.
- Every item provides three active controls: `Accept Suggestion`, `Keep Original`, and `Inline Edit`, plus contextual X-Y-Z impact coaching tips and change explanations.
- Live status summary showing how many suggestions are accepted, original, or custom-edited; approved edits propagate immediately to Tab 3 preview and PDF/DOCX export.

## Tab 3 — Live ATS-Safe Resume Preview
- Strictly flat 2D single-column document sheet (US Letter proportion), automatic career-level section ordering, selectable text, multi-page flow.
- Functional **"6-Second Recruiter Scan"** overlay toggle highlighting the top third of page one (Contact Details, Summary, Core Skills).
- Functional **"Download ATS PDF"** (`pdf-lib` real text-selectable PDF) and **"Download Editable DOCX"** (`docx`) actions reflecting exact user-accepted edits.

## Tab 4 — Skill Gaps & Learning Roadmap
- Groups `missingKeywords` into **Must-Have Skills** and **Nice-to-Have Skills**.
- Each skill card (subtle Framer Motion perspective tilt) displays why it matters, current resume evidence, priority, estimated learning time, ordered learning sequence, and one career-level-tailored mini-project idea.
- Three-state progress control (`Not Started`, `In Progress`, `Completed`) saved immediately to `localStorage` and synchronized to Firestore for signed-in users, accompanied by a clear note that tracking progress does not certify skill proficiency.

## Tab 5 — Career Communication & Interview Preparation
- Tailored Cover Letter, LinkedIn Headline, and LinkedIn About sections—each with one-click Copy buttons and confirmation feedback.
- 5–7 role-specific Interview Preparation questions tagged by category (Technical, Project, Experience, Behavioral, Skill-Gap) with relevance explanations and expandable talking-point guidance.
