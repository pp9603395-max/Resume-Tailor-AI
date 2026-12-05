# Workspace Override — ResumeTailor AI

## Layout & Density
- **Density**: 6/10 (high-utility split intake + focused five-tab workspace).
- **Utility Sub-Header**: Contextual workflow breadcrumb, active career-level badge text, Cloud History drawer trigger, Save Version button, and Light/Dark theme toggle.

## Intake Stage
- **Career-Level Selector**: 3 interactive Squircle Shift cards (`Student / Intern`, `Fresher (0–2 yrs)`, `Experienced (3+ yrs)`), each with its dedicated one-click sample loader button clearly marked as synthetic demonstration data.
- **Resume Upload & Paste**: Drag-and-drop zone + file browser for PDF/DOCX (5MB limit, MIME validated), paste-text tab, live extracted character/word count, scanned-PDF warning callout, and functional **"What the ATS Sees"** raw-text inspection modal.
- **Target Job Description**: Role title & company name optional inputs, validated JD textarea, quick clear/edit actions.

## AI Processing State (3D Scanning Loader)
- While `POST /api/tailor` executes: render an animated 3D perspective document card with a crisp indigo scanning beam, transparent stage messages (Parsing Structure → Deterministic Baseline ATS Scoring → Truthful X-Y-Z Optimization → Independent Re-Scoring), and a functional Cancel request button (`AbortController`).

## Tab Navigation
- Single-line segmented tab bar (`ATS Breakdown`, `Diff & Editor`, `ATS Preview & Export`, `Skill Roadmap`, `Cover Letter & Interview`) with smooth Framer Motion transitions respecting `prefers-reduced-motion`.
