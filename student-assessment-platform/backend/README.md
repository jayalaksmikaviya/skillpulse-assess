# SkillPulse Assess — Spring Boot 3 Backend

Production-structured **Java 17 / Spring Boot 3.3.5** backend for the Student Assessment & Trainer Monitoring platform across all **12 technical departments**, complete with:
- **REST APIs** for auth, departments, question bank, assessments, session hosting, live monitoring, evaluation/grading, and CSV export
- **STOMP WebSocket (`/ws`)** real-time push updates for trainer monitoring, tab-switch alerts, broadcasts, time extensions, pauses, and force-submits
- **Role-based Security (Spring Security + BCrypt + HS256 JWT)** (`ADMIN`, `TRAINER`, `STUDENT`)
- **Zero-setup H2 persistent DB** for immediate local dev + ready-to-activate **PostgreSQL profile**

## Quick Start

```bash
cd backend
mvn spring-boot:run
```

Server starts at: `http://localhost:8080`  
H2 Database Console: `http://localhost:8080/h2-console` (JDBC URL: `jdbc:h2:file:./data/skillpulse`, user: `sa`, blank password)

### Run with PostgreSQL (Production)

```bash
set DB_URL=jdbc:postgresql://localhost:5432/skillpulse
set DB_USERNAME=postgres
set DB_PASSWORD=yourpassword
mvn spring-boot:run -Dspring-boot.run.profiles=postgres
```

## Pre-Seeded Demo Credentials
All seeded accounts use password: **`password123`**

| Role | Email | Track |
|------|-------|-------|
| Admin | `admin@skillpulse.edu` | All 12 Departments |
| Trainer | `java.fullstack.trainer@skillpulse.edu` | Java Full Stack |
| Trainer | `data.science.trainer@skillpulse.edu` | Data Science |
| Trainer | `cybersecurity.trainer@skillpulse.edu` | Cybersecurity |
| Trainer | `aws.trainer@skillpulse.edu` | AWS |
| *(+ 8 more trainers)* | `<dept-slug>.trainer@skillpulse.edu` | Remaining departments |
| Student | `sneha@student.edu` | Java Full Stack (`JFS-2026-A`) |
| Student | `aditya@student.edu` | Java Full Stack (`JFS-2026-A`) |
| Student | `yashwant@student.edu` | Cybersecurity (`CS-2026-A`) |
| Student | `divya@student.edu` | AWS (`AWS-2026-A`) |

Pre-seeded live Join Codes: **`JFS482`**, **`SEC910`**, **`AWS207`**

## Core REST Endpoints

| Method | Endpoint | Access | Purpose |
|--------|----------|--------|---------|
| `POST` | `/api/auth/login` | Public | Login & receive Bearer JWT |
| `POST` | `/api/auth/register` | Public | Register a new student |
| `GET` | `/api/departments` | Public | List all 12 departments with live counts & avg scores |
| `GET/POST/DELETE` | `/api/questions` | Trainer/Admin | Question bank CRUD |
| `GET/POST/PUT/DELETE` | `/api/assessments` | Trainer/Admin (GET auth) | Assessment builder CRUD |
| `POST` | `/api/sessions/host` | Trainer/Admin | Host live/self-paced session & generate 6-char Join Code |
| `GET` | `/api/sessions/{id}/monitor` | Trainer/Admin | Snapshot of participants + proctor event feed |
| `PATCH` | `/api/sessions/{id}/status` | Trainer/Admin | Start / Pause / Resume / End session |
| `POST` | `/api/sessions/{id}/broadcast` | Trainer/Admin | Broadcast live message to all students |
| `POST` | `/api/sessions/{id}/extend` | Trainer/Admin | Add `+N` minutes to all active participants |
| `POST` | `/api/sessions/{id}/participants/{studentId}/action` | Trainer/Admin | `warn`, `extend`, `pause`, `resume`, `flag`, `clear-flag`, `force-submit` |
| `POST` | `/api/sessions/join/{joinCode}` | Student | Join a live hosted assessment by code |
| `POST` | `/api/sessions/{id}/heartbeat` | Student | Send live progress & countdown telemetry |
| `POST` | `/api/sessions/{id}/violation` | Student | Report tab switch / focus loss & check auto-submit limit |
| `POST` | `/api/submissions/submit` | Student | Submit exam (auto-grades MCQ & Multi-Select immediately) |
| `GET` | `/api/submissions` | Trainer/Admin | List submissions (filter by `status` or `departmentSlug`) |
| `POST` | `/api/submissions/{id}/evaluate` | Trainer/Admin | Save manual rubric marks, feedback & publish grade |
| `GET` | `/api/submissions/export.csv` | Trainer/Admin | Download CSV grades & integrity report |

## WebSocket Topics (STOMP over SockJS)
- Connect endpoint: `http://localhost:8080/ws`
- Subscribe `/topic/monitor` — all live updates across the institute
- Subscribe `/topic/session/{sessionId}` — real-time heartbeats, violations, broadcasts, pauses, extensions, and submissions for one hosted session
