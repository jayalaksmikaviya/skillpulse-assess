# SkillPulse Assess — Student Assessment & Trainer Monitoring Platform

A zero-dependency, browser-ready web application for training institutes where trainers can **create, host, assign, live-monitor, and evaluate** technical assessments across all **12 departments**.

## Included Departments (12)
1. **Data Science** (`DS`)
2. **Java Full Stack** (`JFS`)
3. **Python Full Stack** (`PFS`)
4. **Java Backend Only** (`JB`)
5. **Python Backend Only** (`PB`)
6. **Frontend** (`FE`)
7. **Data Analyst** (`DA`)
8. **AWS** (`AWS`)
9. **DevOps** (`DO`)
10. **Data Engineering** (`DE`)
11. **Cybersecurity** (`CS`)
12. **Networking** (`NET`)

## Key Features
- **Trainer Portal**:
  - **Dashboard**: Live sessions KPI, students online, pending evaluations, pass rate, live alert strip, and 12-department average score chart.
  - **Assessment Builder**: Create/edit/duplicate assessments with MCQ, Multi-Select, Coding/SQL, and Short Answer/Scenario questions. Pick directly from the department Question Bank or add custom inline questions. Configure fullscreen, tab-switch limits, copy/paste blocking, and auto-submit rules.
  - **Host & Assign**: Generate 6-character Join Codes (e.g., `JFS482`), assign batches or individual students, choose **Live Proctored** or **Self-Paced**, broadcast announcements, extend time (`+5m All`), pause, resume, or end & lock sessions.
  - **Live Proctoring Monitor**: Card and table views with real-time progress, countdown timer, tab-switch count, integrity score, and trainer actions (**Warn**, **+5m**, **Pause/Resume**, **Flag/Clear**, **Force End**). Includes live simulation tick toggle.
  - **Evaluation Workbench**: Auto-graded scores for MCQs & Multi-Select, side-by-side manual rubric grading for Coding/SQL & Scenario answers, trainer comments, draft saving, and one-click grade publishing.
  - **Question Bank**: Seeded with 36 authentic technical questions across all 12 departments (add, filter, search, delete).
  - **Departments & Students**: Overview cards for all 12 departments, searchable student roster, enroll student modal, and quick "Open as Student" demo button.
  - **Reports & Analytics**: Department ranking chart, submission outcome donut chart, top performers table, and downloadable **CSV report export**.
- **Student Portal & Proctored Exam Runner**:
  - Join any trainer-hosted session by **Join Code** or launch assigned department tests.
  - Real `visibilitychange` **tab-switch detection**, optional **copy/paste block**, countdown timer, question palette (Answered / Marked for Review / Unanswered), monospace code editor with starter code, live trainer broadcast & warning banners, and real-time pause/extension/force-submit sync.
  - View published scores, auto-graded vs manual marks, and trainer feedback.

## How to Run
1. Open [index.html](index.html) directly in Chrome, Edge, or Firefox (works offline — no build step or npm install required!).
2. **Pro tip (Live Multi-Tab Sync)**: Open `index.html` in **two browser tabs side-by-side** — keep one on **Trainer → Live Monitor** and switch the other to **Student** to join a hosted test with its Join Code (e.g., `JFS482`). Tab switches, broadcasts, `+5m` extensions, pauses, and submissions sync live across tabs via `localStorage`.

## Sample Live Join Codes (Pre-Seeded)
- `JFS482` — Java Full Stack (Live Proctored)
- `SEC910` — Cybersecurity (Live Proctored)
- `AWS207` — AWS (Self-Paced)

## Project Structure
- `index.html` — Application shell and script loader
- `styles.css` — Design system, responsive layout, live monitor & exam runner styles
- `data.js` — Seed data for all 12 departments, 12 trainers, 37 students, 36 questions, 12 assessments, sessions, and submissions
- `store.js` — Persistent `localStorage` state store, multi-tab sync, simulation tick, CSV export
- `charts.js` — Inline SVG icons and zero-dependency charts
- `views-trainer.js` — Trainer portal views
- `views-student.js` — Student portal and live proctored exam runner
- `app.js` — Controller, router, interactive modals, notifications, and live loop
