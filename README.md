# Kadam | Voice-First Civic Assistance

**Making government application-related troubleshooting more accessible through voice.**

Kadam is a voice-first civic assistance prototype built to help Indian citizens understand and troubleshoot problems with government service applications.

Users can speak in **Indian English (`en-IN`)** or **Telugu (`te-IN`)** (or type/paste notice wording), review and edit the speech-to-text transcript, answer Kadam's clarifying follow-up questions, inspect verified official department instructions and links, and listen to the response read aloud.

> **Current scope:** The working prototype provides end-to-end voice input (`Saaras v4`), controlled multi-turn troubleshooting (`Sarvam 105B Conversations`), deterministic official-source retrieval for **PAN Services**, **Passport Services**, and the **National Scholarship Portal (NSP)**, and on-demand speech playback (`Bulbul v4 Flash`). Kadam does **not** connect to government databases, check live application status, or submit applications on behalf of citizens.

---

## Current Features

- **Browser voice recording & preview:** Records up to 25 seconds via `MediaRecorder` with inline playback before sending.
- **Speech-to-text (`saaras:v4`):** Supports automatic language detection or explicit selection of Indian English (`en-IN`) and Telugu (`te-IN`), showing provider-reported language detection probability.
- **Editable transcript confirmation:** Citizens review and correct the transcribed message before submitting it to the conversation engine.
- **Controlled intake & follow-up (`sarvam-105b-conversations`):** Identifies the government service and problem category, asking one clarifying question at a time when details are missing.
- **Verified knowledge base:** Deterministic retrieval over curated official instructions (`PAN-001`, `PAN-002`, `PASS-001`, `PASS-002`, `NSP-001`, `NSP-002`) with clickable source links and verified dates.
- **Honest unsupported handling:** Refuses to invent guidance for unverified/planned services (such as state income/caste certificates) or live application-status requests.
- **On-demand voice playback (`bulbul:v4-flash`):** Reads Kadam's guidance or follow-up questions aloud in English or Telugu when requested (`POST /api/voice/speak`), caching audio client-side to avoid duplicate calls.
- **Docker Compose & no-key startup:** Launches on port `8080` with one command and starts cleanly even when `SARVAM_API_KEY` is omitted (AI/voice endpoints return HTTP `503` gracefully).

---

## Technology Stack

| Component | Technology |
| --- | --- |
| Frontend | React 19 + TypeScript + Vite |
| Backend runtime & framework | Node.js 24 + Express 5 |
| Speech-to-text | Sarvam AI `saaras:v4` |
| Conversation & reasoning | Sarvam AI `sarvam-105b-conversations` |
| Text-to-speech | Sarvam AI `bulbul:v4-flash` |
| Audio capture & upload | Browser `MediaRecorder` + `FormData` + `Multer` |
| Knowledge retrieval | Deterministic JSON catalog & source retriever |
| Containerization & proxy | Docker + Docker Compose + Nginx |

---

## Application Architecture

### Production architecture (Docker Compose)

```text
                        CITIZEN (Browser · port 8080)
                                     |
                                     v
                         NGINX CONTAINER (port 80)
                 Serves React build & proxies /api/ requests
                                     |
                                     v
                        EXPRESS BACKEND (port 5000)
          +--------------------------+--------------------------+
          |                          |                          |
          v                          v                          v
   /api/voice/transcribe      /api/assist/turn          /api/voice/speak
   (Sarvam Saaras v4)     +----------+----------+     (Sarvam Bulbul v4 Flash)
                          |                     |
                          v                     v
                 Knowledge Retrieval    Sarvam 105B Conversations
                 (Official JSON KB)     (Intake & Grounded Steps)
```

### Local development architecture

During local development without Docker, the Vite dev server (`localhost:5173`) proxies `/api` requests to the Express backend (`localhost:5000`).

---

## Project Structure

```text
Kadam-/
|
|-- frontend/
|   |-- src/
|   |   |-- components/        # LanguageSelector, ServiceSelector, VoiceRecorder, TranscriptPreview,
|   |   |                      # ChatMessage, FollowUpQuestion, GuidanceCard, SourceCard, AudioPlayer
|   |   |-- services/api.ts    # Typed relative /api client
|   |   |-- App.tsx
|   |   |-- App.css
|   |   |-- index.css
|   |   |-- main.tsx
|   |-- Dockerfile
|   |-- nginx.conf
|   |-- .dockerignore
|   |-- package.json
|   |-- package-lock.json
|   |-- vite.config.ts
|
|-- backend/
|   |-- assistant/             # sessionStore, intake, validator, responseGenerator, conversationFlow
|   |-- knowledge/
|   |   |-- nsp/               # application-status, defective-application, rejection-and-grievance
|   |   |-- pan/               # application-status, application-errors, correction-process, new-pan-and-minor
|   |   |-- passport/          # application-status, police-verification, appointment-and-grievance
|   |   |-- service-catalog.json
|   |-- routes/                # health.js, voice.js, assistant.js
|   |-- services/              # sarvamChat.js, sarvamSpeech.js, knowledgeRetrieval.js
|   |-- tests/
|   |   |-- unit.test.mjs      # Offline unit tests (npm test)
|   |   |-- evaluate25.mjs     # 25-case live evaluation suite
|   |-- server.js
|   |-- Dockerfile
|   |-- .dockerignore
|   |-- package.json
|   |-- package-lock.json
|   |-- .env.example
|
|-- .env.example
|-- .gitignore
|-- docker-compose.yml
|-- KADAM_PRODUCT_AUDIT.md
|-- KADAM_TEST_RESULTS.md
|-- README.md
|-- SECURITY.md
```

**Environment files:** Actual `.env` files are created locally and excluded from Git.

---

# Run with Docker (Recommended)

Kadam is packaged with Docker Compose so developers and hackathon judges can launch the complete application with one command.

## Prerequisites
- Docker Desktop (Windows/macOS) or Docker Engine with Docker Compose (Linux).
- A **Sarvam AI API key** only if you want live transcription, AI guidance, and voice playback.

### 1. Clone the repository
```powershell
git clone https://github.com/shaikwasimjaffer/Kadam-.git
cd Kadam-
```

### 2. Start Kadam
```powershell
docker compose up --build
```
Visit **[http://localhost:8080](http://localhost:8080)**.

### 3. Enable Sarvam AI features (Optional for startup)
Create a root `.env` file:
```powershell
Copy-Item .env.example .env
```
Set your key in `.env`:
```env
SARVAM_API_KEY=your_sarvam_api_key
SARVAM_SPEAKER_EN=simran_en_customer
SARVAM_SPEAKER_TE=kavitha_te_conversation
```
Restart Kadam:
```powershell
docker compose down
docker compose up --build -d
```

- **View logs:** `docker compose logs -f`
- **Stop Kadam:** `docker compose down`

---

# Local Development without Docker

1. **Backend (`localhost:5000`):**
   ```powershell
   cd backend
   npm ci
   Copy-Item .env.example .env
   # Add SARVAM_API_KEY in backend/.env
   npm run dev
   ```
2. **Frontend (`localhost:5173`):**
   ```powershell
   cd frontend
   npm ci
   npm run dev
   ```

---

## Backend API Reference

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Backend availability and `sarvamConfigured` flag |
| `GET` | `/api/assist/services` | Lists active verified services from catalog |
| `POST` | `/api/voice/transcribe` | Transcribes audio (`multipart/form-data`, max 15 MB) via `saaras:v4` |
| `POST` | `/api/voice/speak` | Synthesizes MP3 audio (max 2,500 chars) via `bulbul:v4-flash` |
| `POST` | `/api/assist/sessions` | Starts an in-memory conversation session |
| `POST` | `/api/assist/turn` | Runs intake, retrieval, and grounded guidance via `sarvam-105b-conversations` |

---

## Supported Services & Languages

| Service | Jurisdiction | Status |
| --- | --- | --- |
| PAN Services (`pan`) | Central | Active (verified sources) |
| Passport Services (`passport`) | Central | Active (verified sources) |
| National Scholarship Portal (`nsp`) | Central | Active (verified sources) |
| Income & Caste Certificates | State | Planned (honestly marked unsupported) |

Supported application languages: **Indian English (`en-IN`)** and **Telugu (`te-IN`)**.

---

## Quality Audit & Evaluation

- Product & security audit: [`KADAM_PRODUCT_AUDIT.md`](KADAM_PRODUCT_AUDIT.md)
- 25-case evaluation results: [`KADAM_TEST_RESULTS.md`](KADAM_TEST_RESULTS.md)

---

## Privacy & Limitations

- API keys stay on the backend; audio is processed in memory without permanent storage.
- Do not enter Aadhaar numbers, OTPs, bank credentials, or passwords.
- Kadam is an independent prototype and is not affiliated with any government authority.

---

*Kadam | Voice-First Civic Assistance*
