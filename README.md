# Meridian Learning — Interactive Digital Education Platform

Meridian Learning is a full-stack educational technology platform built for **students, teachers, parents/guardians, and school administrators**. It pairs structured interactive lessons and multi-format assessments with a hands-on **Visual Learning Studio** (Mathematics, Physics, Chemistry, Biology) and an isolated **Programming Laboratory** — backed by Firebase Authentication, Cloud Firestore, and Firebase Storage, while remaining immediately usable in a clearly isolated **Local Development Sandbox** with zero paid API keys required.

---

## Table of Contents

1. [Vision & Core Design Principles](#1-vision--core-design-principles)
2. [Feature Overview](#2-feature-overview)
3. [Screenshots & Visual Walkthrough](#3-screenshots--visual-walkthrough)
4. [Tech Stack](#4-tech-stack)
5. [Architecture Overview](#5-architecture-overview)
6. [Folder Structure](#6-folder-structure)
7. [Prerequisites](#7-prerequisites)
8. [Installation & Local Setup](#8-installation--local-setup)
9. [Running in Local Development Mode](#9-running-in-local-development-mode)
10. [Environment Variables Reference](#10-environment-variables-reference)
11. [Firebase Setup (Auth, Firestore & Storage)](#11-firebase-setup-auth-firestore--storage)
12. [Security Model, Student Privacy & Firestore Rules](#12-security-model-student-privacy--firestore-rules)
13. [Running Tests & Security Linting](#13-running-tests--security-linting)
14. [Production Build](#14-production-build)
15. [Deployment (Vercel, Netlify & Firebase)](#15-deployment-vercel-netlify--firebase)
16. [GitHub Setup](#16-github-setup)
17. [Troubleshooting & Known Limitations](#17-troubleshooting--known-limitations)
18. [Future Integration Points](#18-future-integration-points)
19. [License](#19-license)

---

## 1. Vision & Core Design Principles

- **Immediate Utility Without Paid API Keys**: Every core learning workflow — course catalog, interactive STEM simulations, KaTeX mathematical notation, JavaScript/HTML code lab, assessments, personalized study recommendations, and role dashboards — runs out of the box without requiring external LLM or paid API credentials.
- **Honest Persistence Boundary**: When Firebase is configured, data persists in Cloud Firestore and Firebase Storage with real Firebase Authentication. When credentials are absent or Local Development Mode is selected, the app runs against `localDevDataProvider` (`localStorage`) and explicitly displays a **Local Development Sandbox** status banner so local test records are never mistaken for cloud student records.
- **Student Privacy & Least Privilege**: Student PII (`email`, guardian invite tokens) is isolated in `/users/{userId}/private/info`, role self-escalation is blocked in Firestore rules, graded submissions are locked from tampering, and guardian access requires explicit student or admin approval.

---

## 2. Feature Overview

### Student Experience
- **Student Dashboard**: Real enrollments, lesson completion metrics, weekly study goal progress, assessment performance chart (Recharts), upcoming assignments, bookmarked notes, and deterministic rule-based **Next Recommended Step** cards.
- **Course Catalog & Interactive Lesson Player**: Search/filter by subject and grade level, structured lesson blocks (prose, KaTeX formulas, worked examples, transcript-backed video/audio narration via Web Speech API, embedded simulations, knowledge checks), persistent personal notes, bookmarks, and section-level resume.
- **Visual Learning Studio**:
  - **Mathematics — Function Grapher**: Real-time SVG coordinate grid with draggable parameters (`a`, `b`, `c`, `x0`), live quadratic/linear/sine/tangent-slope overlays, and calculated vertex/intercept readouts.
  - **Mathematics — Fraction & Ratio Explorer**: Interactive part-whole partition strips, equivalence multiplier scaling, and decimal/percentage conversion.
  - **Physics — Projectile Kinematics**: Gravity (`g`), launch speed (`v0`), launch angle (`theta`), and air drag simulation with `requestAnimationFrame` trajectory playback, range, apex height, and flight-time equations.
  - **Chemistry — Bohr Atomic Explorer**: Interactive atomic number (`1–18`) selector rendering electron shells, valence ring, proton/neutron counts, and element properties.
  - **Biology — Eukaryotic Cell Explorer**: Interactive SVG cell diagram with selectable organelles (Nucleus, Mitochondria, Chloroplast, Ribosome, Golgi Apparatus, Cell Membrane) and functional inspection panel.
- **Programming Laboratory**: CodeMirror 6 editor with syntax highlighting for JavaScript, HTML/CSS, and Python; isolated **Web Worker** JavaScript runtime (`1500ms` execution timeout, network globals shadowed); script-disabled sandboxed HTML preview (`sandbox=""`); and honest configuration notice for remote Python/compiled language runners (`VITE_CODE_RUNNER_API_URL`).
- **Multi-Format Assessments**: Supports `multiple-choice`, `multiple-select`, `true-false`, `numerical` (with tolerance), `fill-blank`, `ordering`, and `short-answer`, plus timed mode, hints, immediate explanations, and weak-topic identification.

### Educator, Guardian & Administrator Workspaces
- **Teacher Workspace**: Create/publish courses and structured lessons, create classrooms with shareable join codes, issue assignments, grade student submissions with written feedback, and inspect class completion analytics.
- **Parent / Guardian Portal**: Request a link via a student's user ID or invite code; view linked student progress, recent scores, and announcements only after explicit `approved` link status.
- **Admin Workspace**: Manage user roles (`student`, `teacher`, `parent`, `admin`) and account statuses (`active`, `suspended`), publish subjects and school-wide announcements, inspect audit events, and publish initial sample catalog items to Firestore if desired.
- **Accessibility & Diagnostics**: Light/Dark theme toggle, Large Text (`17px`) mode, Reduced Motion support, keyboard focus rings, and integration diagnostics in **Account & Diagnostics**.

---

## 3. Screenshots & Visual Walkthrough

*(When publishing your repository to GitHub, capture screenshots from your running dev server and place them in `docs/screenshots/` to embed here:)*
- Landing & Course Catalog (`docs/screenshots/landing-catalog.png`)
- Visual Learning Studio (`docs/screenshots/visual-studio.png`)
- Programming Lab & Assessments (`docs/screenshots/code-lab.png`)
- Teacher & Student Dashboards (`docs/screenshots/dashboards.png`)

---

## 4. Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8 |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) |
| State Management | Zustand (`src/stores/appStore.ts`) |
| Forms & Validation | Zod (`src/schemas/validation.ts`) |
| Math & Charts | KaTeX, Recharts |
| Code Editor & Execution | CodeMirror 6 + Isolated Web Worker (JS) / Sandboxed `iframe` (HTML) |
| Backend Services | Firebase Authentication, Cloud Firestore, Firebase Storage |
| Testing & Linting | Vitest, React Testing Library, ESLint + `@firebase/eslint-plugin-security-rules` |

---

## 5. Architecture Overview

1. **Dual Data Provider Abstraction (`src/services/data/dataProvider.ts`)**:
   - `firestoreDataProvider`: Uses Firebase Web SDK (`getFirestore(app, databaseId)`) with strict schema mapping aligned to `firestore.rules`.
   - `localDevDataProvider`: Uses browser `localStorage` (`meridian_local_dev_db_v1`) seeded cleanly with clearly labeled sample curriculum (`curriculumCatalog.ts`) and local persona switching (`AccountView.tsx`).
2. **Deterministic Personalization (`src/services/recommendations/recommendationEngine.ts`)**:
   - Computes study recommendations purely from real enrollments, lesson progress, and assessment scores (`< 75%` triggers review, `>= 85%` unlocks stretch challenges) — zero external AI key dependencies.
3. **Storage Service (`src/services/storage/storageService.ts`)**:
   - Validates MIME types and file size (`10MB` limit) before uploading to Firebase Storage (`avatars/`, `course-assets/`, `submissions/`), or returns a clear local-sandbox attachment reference offline.

---

## 6. Folder Structure

```text
.
├── .env.example                    # Template for optional Firebase & external runner env vars
├── eslint.config.mjs               # ESLint config for @firebase/eslint-plugin-security-rules
├── firebase-blueprint.json         # Data schema blueprint for Firestore collections
├── firebase.json                   # Firebase Firestore & Storage rules manifest
├── firestore.rules                 # Hardened Firestore security rules
├── firebase/
│   ├── firestore.indexes.json      # Composite indexes for assignments, submissions, attempts
│   └── storage.rules               # Firebase Storage access & size/MIME rules
├── index.html                      # Entry HTML with Google Fonts & OpenGraph metadata
├── netlify.toml                    # Netlify SPA routing & HTTP security headers
├── public/
│   ├── robots.txt
│   └── sitemap.xml
├── security_spec.md                # Data invariants & adversarial payload specification
├── src/
│   ├── App.tsx                     # Root router, Suspense boundaries & shell
│   ├── assets/images/              # Generated visual curriculum cover assets
│   ├── components/                 # Reusable layout, feedback, KaTeX & media components
│   ├── features/
│   │   ├── admin/                  # AdminWorkspaceView
│   │   ├── assessments/            # Multi-format AssessmentView & scoring.ts
│   │   ├── authentication/         # AccountView (Firebase Auth + Sandbox switcher)
│   │   ├── courses/                # CatalogView
│   │   ├── dashboard/              # StudentDashboardView
│   │   ├── home/                   # HomeLandingView
│   │   ├── lessons/                # LessonPlayerView
│   │   ├── parent/                 # ParentDashboardView
│   │   ├── programming/            # ProgrammingLabView + CodeEditorPane + codeSandbox
│   │   ├── studio/                 # VisualStudioView + 5 interactive STEM simulations
│   │   └── teacher/                # TeacherWorkspaceView
│   ├── schemas/validation.ts       # Zod input schemas & URL/ID sanitizers
│   ├── services/
│   │   ├── auth/authContext.tsx
│   │   ├── data/                   # curriculumCatalog.ts & dataProvider.ts
│   │   ├── firebase/config.ts
│   │   ├── recommendations/        # Deterministic recommendationEngine.ts
│   │   └── storage/                # Firebase Storage adapter
│   ├── stores/appStore.ts
│   └── types/domain.ts
├── tests/unit/                     # Vitest unit, integration, render & rules audit suites
├── vercel.json                     # Vercel SPA routing & HTTP security headers
└── vitest.config.ts
```

---

## 7. Prerequisites

- **Node.js**: `>= 20.x`
- **npm** (or `bun` / `pnpm`)
- *(Optional, for Cloud Backend)* A free **Firebase** project (Spark or Blaze plan) and **Firebase CLI** (`npm install -g firebase-tools`).

---

## 8. Installation & Local Setup

```bash
git clone <your-repository-url>
cd meridian-learning
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## 9. Running in Local Development Mode

If you clone the repo without creating `.env.local` (and without `firebase-applet-config.json`), Meridian Learning automatically launches in **Local Development Mode**:
- Data reads and writes stay inside browser `localStorage` (`meridian_local_dev_db_v1`).
- Open **Account & Diagnostics** in the top navigation bar to switch between local sandbox personas (**Student**, **Teacher**, **Parent**, **Admin**) and reset sandbox data at any time.
- A persistent banner in the workspace toolbar explicitly indicates when you are in Local Development Sandbox mode.

---

## 10. Environment Variables Reference

Copy `.env.example` to `.env.local`:

| Variable | Required? | Purpose |
| --- | --- | --- |
| `VITE_FIREBASE_API_KEY` | Optional (Cloud) | Firebase Web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Optional (Cloud) | Firebase Auth domain (`<project>.firebaseapp.com`) |
| `VITE_FIREBASE_PROJECT_ID` | Optional (Cloud) | Firebase GCP project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Optional (Cloud) | Firebase Storage bucket (`<project>.firebasestorage.app`) |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Optional (Cloud) | Firebase messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Optional (Cloud) | Firebase Web App ID |
| `VITE_FIREBASE_DATABASE_ID` | Optional (Cloud) | Named Firestore database ID (defaults to `(default)`) |
| `VITE_CODE_RUNNER_API_URL` | Optional | Remote sandbox API endpoint (e.g., Piston/Judge0) for compiled languages / Python |
| `GEMINI_API_KEY` | Optional | Reserved server-side key for future optional AI tutoring extensions |
| `APP_URL` | Optional | Canonical app URL (`http://localhost:3000` locally) |

---

## 11. Firebase Setup (Auth, Firestore & Storage)

1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. Register a **Web App** and copy its configuration keys into `.env.local`.
3. Enable **Authentication** -> Sign-in providers:
   - **Email/Password**
   - **Google** (add your localhost and deployed domain to Authorized Domains)
4. Create a **Cloud Firestore** database and deploy security rules and indexes:
   ```bash
   firebase login
   firebase use <your-project-id>
   firebase deploy --only firestore:rules,firestore:indexes,storage
   ```
5. Review `firestore.rules` (especially the bootstrapped admin email rule in `isAdmin()`). For production deployments, prefer assigning admin privileges explicitly via `/admins/{uid}` documents or Firebase Custom Claims rather than keeping a hardcoded email rule.

---

## 12. Security Model, Student Privacy & Firestore Rules

Full security specifications and adversarial payloads are documented in `security_spec.md` and enforced in `firestore.rules`:
- **Default Deny**: Top-level `match /{document=**} { allow read, write: if false; }`.
- **No Role Self-Escalation**: Self-registration on `/users/{userId}` restricts `role` to `student` or `parent`. Only an existing admin can grant `teacher` or `admin`.
- **PII Isolation**: User email addresses and guardian invite codes live in `/users/{userId}/private/info`, accessible only to the owner or an administrator.
- **Email Verification**: Cloud write operations require `request.auth.token.email_verified == true`.
- **Assignment & Submission Integrity**: Students cannot assign numeric `score` or `status: 'graded'`; once graded, student edits to that submission are blocked.
- **Verified Guardian Links**: Parents can query a student's enrollments or attempts only when an `approved` `/guardianLinks/{guardianId}_{studentId}` document exists.

---

## 13. Running Tests & Security Linting

```bash
# TypeScript type checking
npm run lint

# Vitest unit, integration, component render, and security invariant tests
npm test

# Firebase security rules linter
npm run lint:rules
```

To run runtime Firestore rules tests against a local Firebase Emulator Suite (requires Java + `firebase-tools`):
```bash
firebase emulators:exec --only firestore "npm test"
```

---

## 14. Production Build

```bash
npm run build
npm run preview
```

Outputs static assets and copied curriculum images into `dist/`.

---

## 15. Deployment (Vercel, Netlify & Firebase)

### Vercel
1. Import the repository into Vercel.
2. Add your `VITE_FIREBASE_*` environment variables in Project Settings (or omit them to deploy in Sandbox mode).
3. `vercel.json` is preconfigured with SPA rewrites and HTTP security headers (`nosniff`, `SAMEORIGIN`, `Referrer-Policy`).

### Netlify
1. Connect the repository to Netlify.
2. `netlify.toml` preconfigures `npm run build`, `dist` publish directory, `/* -> /index.html` 200 redirects, and security headers.

### Firebase Rules & Hosting
Deploy updated Firestore and Storage rules via:
```bash
firebase deploy --only firestore:rules,firestore:indexes,storage
```

---

## 16. GitHub Setup

```bash
git init
git add .
git commit -m "Initial commit: Meridian Learning platform"
git branch -M main
git remote add origin <your-github-repo-url>
git push -u origin main
```

`.gitignore` excludes `node_modules/`, `dist/`, `.env*`, and local build caches. Never commit `.env.local`.

---

## 17. Troubleshooting & Known Limitations

- **Python / C / Java execution in Programming Lab**: JavaScript runs directly inside an isolated browser Web Worker and HTML/CSS renders in a script-disabled iframe. Compiled languages and Python require configuring `VITE_CODE_RUNNER_API_URL` (e.g., a self-hosted Piston/Judge0 endpoint); without it, the lab honestly reports that remote execution is not configured rather than faking results.
- **Video narration**: Sample lessons use structured audio narration via the browser Web Speech API (`speechSynthesis`) with full written transcripts rather than external copyrighted video streams.
- **Firestore rules emulator**: `tests/unit/firestoreRulesAudit.test.ts` statically audits rule invariants in Node/Vitest; full runtime rule evaluation requires running the Firebase Local Emulator Suite.

---

## 18. Future Integration Points

- **Remote Multi-Language Code Sandbox**: Point `VITE_CODE_RUNNER_API_URL` to a Piston-compatible API for server-isolated Python, C++, and Java execution.
- **Optional AI Tutoring Extension**: `GEMINI_API_KEY` is reserved for future server-side tutoring endpoints behind institutional opt-in controls without affecting offline core learning.
- **School SSO / LTI**: `AuthContext` and `UserProfile` are structured to accommodate future SAML/OIDC institutional providers.

---

## 19. License

Released under the [MIT License](LICENSE).
