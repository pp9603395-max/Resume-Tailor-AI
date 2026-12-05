import type { CareerLevel } from '../types/resume.ts';

export interface SampleWorkflow {
  careerLevel: CareerLevel;
  label: string;
  buttonLabel: string;
  summaryLine: string;
  sectionOrderLabel: string;
  companyName: string;
  roleTitle: string;
  fileName: string;
  resumeText: string;
  jobDescription: string;
}

export const SAMPLE_WORKFLOWS: Record<CareerLevel, SampleWorkflow> = {
  student: {
    careerLevel: 'student',
    label: 'Student / Intern',
    buttonLabel: 'Load Student Sample Resume & JD',
    summaryLine: 'Prioritizes Education, Skills, Academic & Portfolio Projects, Hackathons, and Internships.',
    sectionOrderLabel: 'Education · Skills · Projects · Internships & Activities',
    companyName: 'CloudScale Labs',
    roleTitle: 'Software Engineering Intern (Full-Stack)',
    fileName: 'Sample_Maya_Lin_Student_Resume.txt',
    resumeText: `MAYA LIN
maya.lin@stateu.edu | (415) 555-0148 | Seattle, WA | github.com/mayalin-dev | linkedin.com/in/mayalin-cs

EDUCATION
University of Washington — Seattle, WA
Bachelor of Science in Computer Science (Expected June 2027) | GPA: 3.84/4.0
Relevant Coursework: Data Structures & Algorithms, Web Systems, Database Internals, Operating Systems

SKILLS
Languages: TypeScript, JavaScript, Python, Java, SQL
Frameworks & Tools: React, Node.js, Express, Tailwind CSS, PostgreSQL, Git, REST API

PROJECTS
Campus Study Room Finder | React, TypeScript, Node.js, PostgreSQL | Jan 2026 – Apr 2026
- Worked on a web app that lets students check library room availability across 4 campus buildings.
- Was responsible for building REST API endpoints in Express and connecting them to a PostgreSQL database.
- Helped improve search speed by adding basic SQL indexing for room schedule queries serving 320 weekly student users.

TransitPulse Hackathon App | Python, React, Leaflet | Nov 2025
- Built a real-time campus shuttle ETA tracker in 36 hours during DubHacks with a team of 3 students.
- Parsed live GTFS bus feed updates every 15 seconds and won 2nd place in the Civic Tech track.

INTERNSHIPS & ACTIVITIES
Undergraduate Teaching Assistant — Intro to Programming | University of Washington | Sep 2025 – Present
- Responsible for leading weekly lab sessions for 28 students and grading Python assignments.
- Assisted students with debugging recursion, hash maps, and unit testing exercises.

ACM Student Chapter — Workshop Coordinator | Sep 2024 – Present
- Helped organize 4 introductory Git and React workshops attended by 140 undergraduate students.`,
    jobDescription: `Software Engineering Intern — Full-Stack (Summer 2027)
Company: CloudScale Labs

About the Role:
CloudScale Labs is looking for a curious Software Engineering Intern to join our Developer Experience team. You will collaborate with senior engineers to build fast, accessible web interfaces and reliable backend APIs.

Responsibilities:
- Build responsive frontend features using React, TypeScript, and modern CSS (Tailwind CSS).
- Develop and test RESTful APIs with Node.js and PostgreSQL.
- Write automated unit testing and integration testing using Jest or Vitest.
- Containerize local development workflows with Docker and collaborate via Git and GitHub Actions CI/CD pipelines.
- Participate in code reviews, agile sprint planning, and technical design discussions.

Required Qualifications:
- Currently pursuing a Bachelor's or Master's degree in Computer Science or a related engineering field.
- Solid foundation in Data Structures, Algorithms, TypeScript, JavaScript, and SQL.
- Experience building full-stack projects with React, Node.js, and relational databases (PostgreSQL).
- Familiarity with Git, REST APIs, and automated testing.

Preferred Qualifications:
- Exposure to Docker, Redis caching, or GraphQL APIs.
- Hackathon, open-source, or teaching assistant experience.`,
  },

  fresher: {
    careerLevel: 'fresher',
    label: 'Fresher (0–2 years)',
    buttonLabel: 'Load Fresher Sample Resume & JD',
    summaryLine: 'Prioritizes Summary, Skills, Projects & Internships, then Education.',
    sectionOrderLabel: 'Summary · Skills · Projects & Internships · Education',
    companyName: 'FinLedger Systems',
    roleTitle: 'Junior Full-Stack Software Engineer',
    fileName: 'Sample_Arjun_Patel_Fresher_Resume.txt',
    resumeText: `ARJUN PATEL
arjun.patel.dev@gmail.com | (646) 555-0192 | Austin, TX | github.com/arjunpatel-eng | linkedin.com/in/arjunpatel-swe

PROFESSIONAL SUMMARY
Recent Computer Science graduate with 1 year of internship and full-stack development experience building web applications in TypeScript, React, and Node.js. Looking for a software engineering role to build reliable backend and frontend products.

SKILLS
Languages: TypeScript, JavaScript, Python, SQL
Frontend: React, Next.js, Tailwind CSS, HTML, CSS
Backend & Data: Node.js, Express, PostgreSQL, Prisma, REST API, Git, Jest

PROJECTS & INTERNSHIPS
Software Engineering Intern | BrightCart Commerce | May 2025 – Dec 2025
- Responsible for building merchant payout dashboard pages using React, TypeScript, and Tailwind CSS.
- Worked on Express REST API endpoints for order reconciliation across 18,000 monthly transactions.
- Helped reduce dashboard API load time from 840ms to 310ms by removing N+1 PostgreSQL queries.
- Assisted with writing 35 Jest unit tests for checkout validation logic.

InvoiceFlow — Automated Expense Tracker | Next.js, TypeScript, PostgreSQL, Prisma | Jan 2025 – Apr 2025
- Built a multi-user expense approval web app with role-based views and CSV export.
- Designed relational PostgreSQL tables and Prisma schemas handling receipt categorization and monthly summaries.
- Deployed the application with automated lint and test checks on pull requests.

Real-Time Markdown Notes App | React, Node.js, WebSockets | Aug 2024 – Nov 2024
- Developed a collaborative notes editor supporting instant sync between multiple browser tabs.
- Implemented JWT authentication and optimistic UI updates for smooth typing latency.

EDUCATION
University of Texas at Austin — B.S. in Computer Science | May 2025 | GPA: 3.72/4.0`,
    jobDescription: `Junior Full-Stack Software Engineer (0–2 Years Experience)
Company: FinLedger Systems

Role Overview:
FinLedger Systems builds real-time treasury and invoice automation tools for high-growth startups. We are hiring a Junior Full-Stack Engineer to help scale our customer dashboard and financial APIs.

What You Will Do:
- Build accessible, data-dense React and Next.js interfaces in TypeScript and Tailwind CSS.
- Architect and maintain Node.js / Express REST APIs backed by PostgreSQL and Prisma.
- Implement caching with Redis and asynchronous job queues for high-volume invoice ingestion.
- Write comprehensive unit testing and end-to-end testing (Jest, Playwright) integrated into GitHub Actions CI/CD.
- Containerize services using Docker and monitor API performance and error rates.

Minimum Qualifications:
- 0–2 years of software engineering experience (including internships or production projects) and a Bachelor's degree in Computer Science or equivalent.
- Strong proficiency in TypeScript, React, Next.js, Node.js, SQL, and PostgreSQL.
- Experience with REST API design, JWT / OAuth authentication, and Git workflows.

Nice-to-Have Qualifications:
- Familiarity with Docker, Redis, AWS (Lambda / S3), and Playwright end-to-end testing.
- Exposure to fintech, accounting ledgers, or high-precision numeric UIs.`,
  },

  experienced: {
    careerLevel: 'experienced',
    label: 'Experienced (3+ years)',
    buttonLabel: 'Load Experienced Sample Resume & JD',
    summaryLine: 'Prioritizes Summary, Skills, Work Experience & Leadership Impact, then Education.',
    sectionOrderLabel: 'Summary · Skills · Work Experience · Education',
    companyName: 'Meridian Cloud',
    roleTitle: 'Senior Full-Stack & Frontend Platform Engineer',
    fileName: 'Sample_Elena_Rostova_Experienced_Resume.txt',
    resumeText: `ELENA ROSTOVA
elena.rostova@protonmail.com | (206) 555-0174 | San Francisco, CA | linkedin.com/in/elenarostova | github.com/erostova

PROFESSIONAL SUMMARY
Senior Software Engineer with 6+ years of experience building scalable web platforms, design systems, and distributed APIs using TypeScript, React, Next.js, and Node.js. Experienced in leading cross-functional teams, improving web performance, and mentoring engineers.

SKILLS
Frontend: TypeScript, React, Next.js, Tailwind CSS, Design Systems, Web Accessibility (WCAG), Vite, Webpack
Backend & Cloud: Node.js, Express, GraphQL, REST API, PostgreSQL, Redis, AWS, Docker, CI/CD, GitHub Actions
Testing & Observability: Jest, Playwright, Storybook, Datadog, Sentry

WORK EXPERIENCE
Senior Frontend Engineer | Verve Analytics | Mar 2023 – Present
- Led the frontend architecture for a B2B observability dashboard used by 42,000 monthly active engineers.
- Responsible for migrating 95 legacy pages from JavaScript to strict TypeScript and React 18, cutting production UI exceptions by 41%.
- Built a shared accessible component library in Storybook adopted by 4 product squads, cutting new feature UI build time by 30%.
- Worked on improving Largest Contentful Paint from 3.4s to 1.5s through route code-splitting and Redis-backed API response caching.
- Mentored 5 mid-level engineers through bi-weekly architecture reviews and RFC templates.

Full-Stack Software Engineer | HarborPay Financial | Jul 2020 – Feb 2023
- Engineered customer onboarding and KYC document workflows in React, Node.js, and PostgreSQL processing 120,000 annual applications.
- Designed GraphQL and REST API gateways with rate limiting and Datadog latency alerts, maintaining 99.95% uptime.
- Automated Playwright end-to-end testing suites inside GitHub Actions CI/CD, reducing release regression incidents by 58%.
- Collaborated with Product and Design stakeholders to raise WCAG 2.1 AA accessibility compliance across core billing flows.

Software Engineer | Northstar Digital | Jun 2019 – Jun 2020
- Developed responsive SaaS analytics modules in React, TypeScript, and Express backed by PostgreSQL.
- Helped containerize staging microservices with Docker to standardize onboarding for new engineers.

EDUCATION
Georgia Institute of Technology — B.S. in Computer Science | May 2019

CERTIFICATIONS
AWS Certified Developer – Associate`,
    jobDescription: `Senior Full-Stack & Frontend Platform Engineer (5+ Years)
Company: Meridian Cloud

About Meridian Cloud:
Meridian Cloud delivers enterprise cloud governance and Kubernetes cost-intelligence platforms to global engineering organizations. We are looking for a Senior Engineer to own our frontend platform architecture and developer experience.

Key Responsibilities:
- Architect and evolve our multi-team TypeScript, React, and Next.js platform serving 100k+ enterprise users.
- Own the shared Design System, WCAG accessibility standards, and micro-frontends federation strategy.
- Partner with backend teams on Node.js, GraphQL, PostgreSQL, and Redis APIs with sub-200ms p95 latency.
- Drive observability and release reliability using Playwright, Storybook, Datadog, Terraform, and Kubernetes deployment pipelines.
- Mentor senior and mid-level engineers, author technical RFCs, and lead cross-functional roadmap planning.

Required Qualifications:
- 5+ years of production software engineering experience with TypeScript, React, Next.js, and Node.js.
- Proven track record of leading architecture migrations, performance optimization, and accessible Design Systems.
- Strong background with GraphQL, REST APIs, PostgreSQL, Redis, Docker, and CI/CD (GitHub Actions).
- Experience mentoring engineers and collaborating directly with Product and Design leadership.

Preferred Qualifications:
- Hands-on experience with Kubernetes, Terraform infrastructure as code, and micro-frontends architecture.
- AWS or GCP cloud certifications and observability tooling (Datadog, OpenTelemetry).`,
  },
};
