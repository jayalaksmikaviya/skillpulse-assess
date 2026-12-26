# Deploying SkillPulse Assess Online (Public HTTPS Links)

Everything is packaged into a **single multi-stage Docker image** that bundles the **Frontend** (`index.html`, `styles.css`, `*.js`) directly inside the **Spring Boot 3** JAR with **PostgreSQL** support and automatic HTTPS origin detection.

---

## Option 1: Render.com (Fastest Public HTTPS URL + Managed PostgreSQL)

1. Push the `student-assessment-platform` folder to a **GitHub** repository.
2. Sign in to [render.com](https://render.com) → click **New +** → **Blueprint**.
3. Select your GitHub repo. Render automatically reads [render.yaml](render.yaml) and provisions:
   - `skillpulse-assess` (Docker web service with auto HTTPS)
   - `skillpulse-db` (managed PostgreSQL database)
   - Auto-generated `APP_JWT_SECRET`
4. Click **Apply**. Once the build turns green (~3 minutes), copy your URL (e.g., `https://skillpulse-assess.onrender.com`).

### Your Live Public Links (replace with your Render URL)
- **Staff / Trainer / Admin:** `https://<YOUR-APP>.onrender.com/?portal=staff`
- **Student Portal:** `https://<YOUR-APP>.onrender.com/?portal=student`
- **Direct Test Link:** `https://<YOUR-APP>.onrender.com/?portal=student&code=JFS482`

---

## Option 2: Docker Compose (Institute Server / VPS)

```bash
cd C:\Users\PUMO IT\.gemini\antigravity\scratch\student-assessment-platform

# Set your own secrets (optional; defaults provided for quick testing)
set DB_PASSWORD=StrongDbPasswordHere!
set APP_JWT_SECRET=LongRandom64CharJwtSecretHere!

docker compose up --build -d
```

Check health:
```bash
docker compose ps
docker compose logs -f app
```

- **Staff / Trainer:** `http://<SERVER-IP>:8080/?portal=staff`
- **Student Portal:** `http://<SERVER-IP>:8080/?portal=student`
- **Direct Test Link:** `http://<SERVER-IP>:8080/?portal=student&code=JFS482`

*(Put Nginx / Caddy / Cloudflare Tunnel in front of port `8080` for public HTTPS.)*

---

## Option 3: Railway.app

1. Push this folder to GitHub.
2. In [railway.app](https://railway.app), click **New Project** → **Deploy from GitHub repo** (auto-detects [Dockerfile](Dockerfile)).
3. Add a **PostgreSQL** plugin to the same project.
4. Add environment variables on the app service:
   - `SPRING_PROFILES_ACTIVE=postgres`
   - `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD` (mapped from the Postgres service)
   - `APP_JWT_SECRET` (a random 32+ character string)
5. Generate a domain under **Settings → Networking**.

---

## Important Production Checklist
- Change default passwords for seeded accounts (currently `password123`) before live exams.
- Always set a strong unique `APP_JWT_SECRET`.
- In `render.yaml`, you can switch `plan: starter` to `free` if testing (note: Render free Postgres expires after 30 days and free web services sleep when idle).
- Remember to keep your `DB_PASSWORD` secret and never commit `.env` files to GitHub.
