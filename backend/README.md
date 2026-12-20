# JobSeeker API

FastAPI server for **Practice** (mock interviews) and **Track** (job applications). Speech-to-text and follow-up questions run on this server's CPU, so recordings and answers are never sent to an outside AI service.

```mermaid
flowchart LR
  Web["Web app (React)"] -->|"HTTPS + Supabase token"| API["FastAPI routers"]
  API --> DB[("PostgreSQL or SQLite")]
  API --> Files[("Recordings: Supabase Storage or local folder")]
  API --> STT["faster-whisper: speech to text"]
  API --> LLM["llama.cpp: follow-up question"]
```

## Run it locally

Tested with Python 3.12. Run everything from this folder.

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/pip install -r requirements-followup.txt   # optional: local follow-up model
cp .env.example .env
```

In `.env`, set `AUTH_DISABLED=true`. This skips sign-in and is for local development only; the server refuses to start with it when `APP_ENV=production`. Then start the server:

```bash
.venv/bin/uvicorn app.main:app --reload --port 8000
```

- API docs: http://localhost:8000/docs
- Status of the server and its models: http://localhost:8000/health
- With `DATABASE_URL` empty, data goes to a local SQLite file, `jobseeker.db`.

Models are downloaded the first time they are used. To download them ahead of time:

```bash
.venv/bin/python -m app.stt download
.venv/bin/python -m app.followup_model download
```

Without the follow-up model, the server asks a fixed follow-up question instead.

## Folders

| Path | What it holds |
|---|---|
| `app/main.py` | Starts the app, adds the starter questions, cleans up expired recordings |
| `app/routers/` | HTTP endpoints: `practice.py` and `track.py` |
| `app/services/` | Logic shared by endpoints and background jobs, such as coaching and essay versions |
| `app/models.py`, `schemas.py`, `db.py` | Tables, request and response shapes, database connection |
| `app/auth.py`, `config.py` | Supabase token check, settings and start-up checks |
| `app/stt.py`, `followup_model.py`, `question_polish.py` | Local models |
| `app/followup_text.py` | Prompt for the follow-up model, and the checks its output must pass |
| `app/coaching.py` | Rule-based coaching. It gives no hiring score |
| `app/storage.py`, `retention.py` | Saves recordings and deletes them on schedule |
| `tests/`, `integration/` | Tests |
| `evals/` | Quality checks for speech-to-text, follow-up questions and coaching |

## Main endpoints

The full list is at `/docs`.

| Task | Endpoint |
|---|---|
| List, add or generate questions | `GET`, `POST /practice/questions`, `POST /practice/questions/generate` |
| Start and finish an interview | `POST /practice/sessions`, `POST /practice/sessions/{id}/finish` |
| Upload and transcribe an answer | `POST /practice/answers/{id}/audio`, `POST /practice/answers/{id}/transcribe` |
| Coaching and follow-up question | `POST /practice/answers/{id}/coach`, `POST /practice/answers/{id}/followup` |
| Practice weak answers again | `POST /practice/sessions/{id}/redrill` |
| Delete all recordings | `DELETE /practice/recordings` |
| List or add applications | `GET`, `POST /track/applications` |
| Record a stage result | `POST /track/applications/{id}/events` |
| Save, restore or submit an essay version | `POST /track/essays/{id}/versions`, `POST /track/versions/{id}/restore`, `POST /track/versions/{id}/submit` |
| Calendar and statistics | `GET /track/calendar`, `GET /track/stats` |

## Main settings

Most settings are explained in [`.env.example`](.env.example).

| Setting | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL address. Empty means SQLite |
| `SUPABASE_URL`, `SUPABASE_JWT_MODE`, `SUPABASE_JWT_SECRET` | Check sign-in tokens |
| `SUPABASE_SERVICE_ROLE_KEY` | Store recordings in Supabase Storage. Keep it on the server only |
| `STT_PROVIDER`, `LOCAL_STT_MODEL` | Turn speech-to-text on or off, and choose the model size |
| `FOLLOWUP_MODEL` | `local`, or `off` for fixed follow-up questions |
| `AUDIO_RETENTION_DAYS` | Days to keep a recording that failed to transcribe or that the user chose to keep (default 30). Other recordings are deleted once transcribed |
| `CORS_ORIGINS` | Web addresses allowed to call the API |

## Test

```bash
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/python -m pytest
```

These tests use SQLite. The PostgreSQL tests in `integration/` run separately and need their own runtime, set up by `scripts/practice-track/setup_pg_validation_runtime.py`.

## Deploy

- Database: run `supabase/schema.sql` once, then the files in `supabase/migrations/` in name order.
- Server (Ubuntu): run `scripts/practice-track/deploy/install.sh <domain>`, fill in `/etc/jobseeker/api.env`, then run it again.
- Check: `scripts/practice-track/deploy/check_server.py` and `scripts/practice-track/check_supabase.py`.

The default follow-up model, EXAONE 4.0 1.2B, is licensed for research and education only.
