# Kadam | Voice-First Civic Assistance

**Making government application-related troubleshooting more accessible through voice.**

Kadam is a voice-first civic assistance prototype built to help Indian citizens understand and troubleshoot problems with government service applications.

---

## Product Overview

Navigating government portals and application rejection notices can be difficult, confusing, and full of bureaucratic jargon. Kadam provides an accessible, conversational voice interface designed for Indian citizens.

Citizens can speak naturally in **Indian English (`en-IN`)**, **Telugu (`te-IN`)**, or **Hindi (`hi-IN`)** (or type and paste official notice wording). Kadam transcribes the speech, allows citizens to review and edit the transcript for accuracy, asks clarifying follow-up questions when necessary, and delivers grounded guidance citing verified official department sources—with the option to listen to the explanation read aloud.

---

## Current Features

- **Browser voice recording & preview:** High-fidelity voice capture via `MediaRecorder` with live recording timer and inline playback before sending.
- **Speech-to-text (`saaras:v4`):** Supports automatic language detection or explicit selection of Indian English (`en-IN`), Telugu (`te-IN`), and Hindi (`hi-IN`), displaying provider-reported language detection probability.
- **Editable transcript confirmation:** Citizens review and correct the transcribed message before submitting it to the conversation engine.
- **Controlled intake & follow-up (`sarvam-105b-conversations`):** Identifies the government service and problem category, asking one clarifying question at a time when details are missing.
- **Verified knowledge base:** Deterministic retrieval over curated official instructions with clickable source links and verified check dates.
- **Honest unsupported handling:** Refuses to invent guidance for unverified or unsupported services outside its verified scope, or for live application-status requests.
- **On-demand voice playback (`bulbul:v4-flash`):** Reads Kadam's guidance or follow-up questions aloud in English, Telugu, or Hindi on demand, caching audio client-side to prevent duplicate calls.
- **Docker Compose & no-key startup:** Launches on port `8080` with one command and starts cleanly even when `SARVAM_API_KEY` is omitted (AI/voice endpoints return HTTP `503` gracefully).

---

## Current Prototype Scope

The working prototype is focused on three high-volume citizen services:

1. **National Scholarship Portal (NSP):**
   - Application status clarification (institute verification delays, state/ministry approval stages).
   - Defective application resolution and correction procedures.
   - Rejection causes and official grievance escalation pathways.
2. **PAN Card Services:**
   - Application status interpretation (NSDL/Protean and UTIITSL).
   - Identity, name, and address mismatch resolution.
   - Correction and reissue procedures (Form 49A / 49AA).
   - Form 49A Minor and Representative Assessee guidelines.
3. **Passport Seva:**
   - Passport application stage interpretation.
   - Police verification requirements and status stages.
   - Appointment requirements, document checklists, and Regional Passport Office (RPO) grievance procedures.

### Operational Boundaries & Non-Goals

- **No live portal tracking:** Kadam does not connect to live government databases or query real-time application status by tracking number.
- **No live transaction submissions:** Kadam does not submit, edit, or modify government applications on behalf of citizens.
- **Strict PII protection:** Kadam rejects and warns against submitting sensitive credentials (such as Aadhaar numbers, OTPs, or banking passwords).
- **No speculative answers:** Requests outside the three supported services or lacking verified evidence are explicitly and honestly declined.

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

## Production Architecture (Docker Compose)

Kadam runs as a containerized multi-tier application orchestrated by Docker Compose:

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

---

## Project Structure

```text
kadam/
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
|   |   |-- unit.test.mjs      # Offline unit tests
|   |   |-- evaluate25.mjs     # 25-case live evaluation suite
|   |-- server.js
|   |-- Dockerfile
|   |-- .dockerignore
|   |-- package.json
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

## Run Kadam with Docker

Docker Compose is the primary and recommended method to run Kadam. Both the frontend and backend are containerized, with Nginx reverse-proxying API traffic to the Express backend.

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows / macOS) or Docker Engine with Docker Compose (Linux).
- A **Sarvam AI API key** for voice transcription, conversational AI guidance, and voice playback. (Startup without an API key is supported for health checking; voice/AI endpoints gracefully return HTTP `503`).

### 1. Clone the repository
```powershell
git clone https://github.com/shaikwasimjaffer/kadam.git
cd kadam
```

### 2. Environment configuration
Create a root `.env` file from the example template:
```powershell
Copy-Item .env.example .env
```
*(On Linux or macOS, use `cp .env.example .env`)*

Configure your Sarvam API credentials in `.env`:
```env
SARVAM_API_KEY=your_sarvam_api_key_here
SARVAM_SPEAKER_EN=simran_en_customer
SARVAM_SPEAKER_TE=kavitha_te_conversation
SARVAM_SPEAKER_HI=simran_hi_assistant
MAX_SESSION_TURNS=50
```

### 3. Start with Docker Compose
Build and start the application containers:
```powershell
docker compose up --build
```
To run in the background (detached mode):
```powershell
docker compose up --build -d
```

### 4. Open the application
Once the containers are running and healthy, open your browser and navigate to:
**[http://localhost:8080](http://localhost:8080)**

### 5. Viewing logs
To view real-time container output and API logs:
```powershell
docker compose logs -f
```

### 6. Stopping containers
To stop and remove Kadam containers:
```powershell
docker compose down
```

---

## Supported Services and Languages

### Supported Services

| Service | Jurisdiction | Status | Curated Official Evidence |
| --- | --- | --- | --- |
| National Scholarship Portal (`nsp`) | Central | Active | Verified official guidelines (`scholarships.gov.in`) |
| PAN Card Services (`pan`) | Central | Active | Verified official guidelines (`incometaxindia.gov.in`, `proteantech.in`) |
| Passport Seva (`passport`) | Central | Active | Verified official guidelines (`passportindia.gov.in`) |

Any queries regarding unverified services or requests outside these three domains are safely routed to unsupported handling without generating ungrounded advice.

### Supported Languages

Kadam supports three languages across its entire voice-first interaction pipeline:

| Language | Code | Speech-to-Text (`saaras:v4`) | Conversational Reasoning (`sarvam-105b-conversations`) | Text-to-Speech (`bulbul:v4-flash`) |
| --- | --- | --- | --- | --- |
| Indian English | `en-IN` | Supported (Auto / Explicit) | Grounded English responses | Supported (`simran_en_customer`) |
| Telugu | `te-IN` | Supported (Auto / Explicit) | Native Telugu script (తెలుగు) | Supported (`kavitha_te_conversation`) |
| Hindi | `hi-IN` | Supported (Auto / Explicit) | Native Devanagari script (हिन्दी) | Supported (`simran_hi_assistant`) |

- **Bilingual & Code-Mixing:** The pipeline accommodates mixed-language queries (e.g., English terms within Hindi or Telugu sentences).
- **Client-Side Audio Caching:** Synthesized speech is cached in-session on the client to optimize latency and minimize unnecessary TTS requests.

---

## Privacy and Limitations

- **API key security:** API keys remain strictly on the backend server and are never exposed to browser client assets.
- **Ephemeral audio processing:** Audio recordings are streamed into in-memory buffers for transcription and are not permanently stored on disk.
- **Sensitive data policy:** Citizens must never enter or share Aadhaar numbers, OTPs, bank account credentials, or passwords. Kadam incorporates guardrails that detect and reject sensitive credential sharing.
- **Independent prototype disclaimer:** Kadam is an independent civic assistance prototype created for demonstration and educational purposes. It is not affiliated with, endorsed by, or an official product of any government ministry or department.

---

*Kadam | Voice-First Civic Assistance*
