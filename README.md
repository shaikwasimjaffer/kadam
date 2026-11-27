# Kadam | Voice-First Civic Assistance

**Making government application-related communication more accessible through voice.**

Kadam is an early-stage, voice-first civic assistance prototype designed to help Indian citizens communicate problems related to government applications.

The current prototype provides a browser-based voice recording and transcription experience. Users can record a short message in English or Telugu, preview their recording, and convert their speech into text using **Sarvam AI Saaras v4**.

This voice-input foundation is the first step toward a broader guided assistance system that aims to help citizens understand application issues, correction notices and relevant government procedures.

> **Current scope:** The working prototype focuses on voice recording and speech-to-text. Government notice interpretation, official information retrieval and guided correction assistance are planned capabilities, not implemented features.

---

## The Problem

Many citizens face difficulties when navigating government services.

Application procedures, rejection messages and correction notices can contain complicated instructions. Citizens who struggle with written communication or language barriers may find it difficult to explain their situation and understand what information they need.

A more accessible way to communicate these problems can make the first step toward assistance easier.

## Our Approach

Kadam uses voice as an alternative to typing.

A citizen can describe their government application-related problem using their voice. Kadam records the audio and converts it into text, giving the user a written version of their spoken message.

The longer-term goal is to build on this input layer with guided conversations and information checked against appropriate official government sources.

---

## Current Features

The following features are implemented in the current prototype:

- **Voice recording:** Records audio directly in the browser using the MediaRecorder API.
- **Microphone permission handling:** Displays helpful messages when microphone access is denied or unavailable.
- **Recording duration limit:** Automatically stops recording after 25 seconds.
- **Audio preview:** Allows users to listen to their recording before submitting it.
- **Speech-to-text:** Integrates Sarvam AI Saaras v4 through the Express backend.
- **Language selection:** Supports automatic language detection and explicit language selection.
- **English and Telugu:** Initial application support for Indian English (`en-IN`) and Telugu (`te-IN`).
- **Transcription results:** Displays the transcript and detected language.
- **Language detection probability:** Displays the probability returned by Sarvam for its language identification.
- **Copy transcript:** Allows users to copy the transcribed text.
- **Backend health monitoring:** Displays whether the frontend can communicate with the backend and whether a Sarvam API key is configured.
- **Docker support:** Runs the frontend and backend together using Docker Compose.
- **Optional API key:** The application interface can start without a Sarvam API key. Live transcription requires one.

**Note:** The displayed language probability indicates the provider's confidence in language identification. It is not a measurement of transcription accuracy.

---

## Technology Stack

| Component | Technology |
| --- | --- |
| Frontend | React |
| Programming language | TypeScript |
| Frontend build tool | Vite |
| Backend runtime | Node.js |
| Backend framework | Express.js |
| Speech recognition | Sarvam AI Saaras v4 |
| Audio recording | Browser MediaRecorder API |
| Audio upload | FormData and Multer |
| Frontend-to-backend communication | HTTP |
| Backend-to-Sarvam communication | HTTPS |
| Development configuration | dotenv |
| Containerization | Docker |
| Container orchestration | Docker Compose |
| Production frontend server | Nginx |

---

## Application Architecture

### Production architecture (Docker)

```
              CITIZEN
                 |
                 v
          WEB BROWSER
       React + TypeScript
       MediaRecorder API
                 |
                 | HTTP requests
                 v
          NGINX CONTAINER
       Serves React production
           build on port 80
                 |
                 | /api/ requests
                 v
         EXPRESS BACKEND
          Node.js + Multer
                 |
                 | HTTPS request
                 | Server-side API key
                 v
          SARVAM AI API
           Saaras v4
                 |
                 | Speech-to-text result
                 v
         EXPRESS BACKEND
                 |
                 v
          NGINX CONTAINER
                 |
                 v
           WEB BROWSER
                 |
                 v
       Transcript, detected language
          and language probability
```

Docker Compose runs two containers:

1. **Frontend:** Nginx serves the production React application and forwards API requests to the backend.
2. **Backend:** Express receives uploaded audio and communicates with Sarvam AI.

The Sarvam API key is supplied to the backend through an environment variable. It is not included in the frontend build or exposed to the browser.

### Local development architecture

During local development, the Vite development server proxies `/api` requests to the Express backend running on `localhost:5000`.

---

## Project Structure

```
Kadam-/
|
|-- frontend/
|   |-- src/
|   |   |-- App.tsx
|   |   |-- App.css
|   |   |-- index.css
|   |   |-- main.tsx
|   |
|   |-- Dockerfile
|   |-- nginx.conf
|   |-- .dockerignore
|   |-- package.json
|   |-- package-lock.json
|   |-- vite.config.ts
|
|-- backend/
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
|-- README.md
|-- SECURITY.md
```

**Environment files:** Actual `.env` files are created locally and excluded from Git. They are not part of the public repository.

---

# Run with Docker (Recommended)

Kadam is packaged with Docker Compose so that developers and hackathon judges can launch the complete application with one command.

You do not need to install Node.js, npm or project dependencies manually when using Docker.

## Prerequisites

- Docker Desktop on Windows or macOS, or Docker Engine with Docker Compose on Linux.
- An internet connection for downloading Docker images and building the application.
- A Sarvam AI API key only if you want to use live speech transcription.

### 1. Clone the repository

```
git clone https://github.com/shaikwasimjaffer/Kadam-.git
cd Kadam-
```

### 2. Build and start Kadam

```
docker compose up --build
```

Docker Compose builds and starts both the frontend and backend containers.

### 3. Open Kadam

Visit:

[**http://localhost:8080**](http://localhost:8080)

The main application interface can be accessed without configuring a Sarvam API key.

### Enable voice transcription (Optional)

The Sarvam API key is required only for actual speech transcription.

Create a `.env` file in the repository root.

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
notepad .env
```

**Linux/macOS:**

```bash
cp .env.example .env
```

Add your Sarvam API key:

```
SARVAM_API_KEY=your_sarvam_api_key
```

Save the file and restart Kadam:

```
docker compose down
docker compose up --build
```

The key is passed to the backend container through Docker Compose.

> Do not commit `.env` files, include API keys in Dockerfiles or publish private credentials.

### Running Kadam in the background

To start the application without keeping the terminal occupied:

```
docker compose up --build -d
```

View application logs:

```
docker compose logs -f
```

Stop the application:

```
docker compose down
```

### Behaviour without an API key

Kadam is designed to start even when `SARVAM_API_KEY` is not configured.

Without the key:

- The frontend remains accessible.
- The backend starts successfully.
- The health endpoint remains available.
- Speech transcription returns an HTTP `503` response with a clear configuration message.

This allows the application to be launched and its main interface inspected without sharing private credentials.

---

# Local Development without Docker

For contributors who want to modify the frontend and backend directly, the project can also be run using Node.js.

## Prerequisites

- Node.js 24.x
- npm
- Git
- A Sarvam AI API key for live transcription

Check your installations:

```
node --version
npm --version
git --version
```

### 1. Clone the repository

```
git clone https://github.com/shaikwasimjaffer/Kadam-.git
cd Kadam-
```

### 2. Configure the backend

Open a terminal:

```
cd backend
npm ci
```

To enable transcription, create a local environment file:

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

Add your actual Sarvam API key and backend port to `backend/.env`:

```
SARVAM_API_KEY=your_actual_sarvam_api_key
PORT=5000
```

If you do not have an API key, you can leave the key unset. The backend will still start, but transcription will be unavailable.

### 3. Start the backend

```
npm run dev
```

The backend runs on:

`http://localhost:5000`

Check its health:

`http://localhost:5000/api/health`

### 4. Start the frontend

Open a second terminal from the project root:

```
cd frontend
npm ci
npm run dev
```

Vite will start the development server, usually at:

`http://localhost:5173`

Open the address in your browser and allow microphone permissions when prompted.

---

## Backend API Reference

Kadam currently exposes the following endpoints:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Checks backend availability and Sarvam API configuration |
| POST | `/api/voice/transcribe` | Receives recorded audio and requests speech transcription |

### 1. Health check

**Request:**

```
GET /api/health
```

**Example response:**

```json
{
  "status": "Kadam backend is running",
  "timestamp": "2026-11-27T07:40:49.318Z",
  "sarvamConfigured": true
}
```

The `sarvamConfigured` field indicates whether the backend has a non-empty Sarvam API key configured.

### 2. Voice transcription

**Request:**

```
POST /api/voice/transcribe
```

Content type:

`multipart/form-data`

| Field | Required | Description |
| --- | --- | --- |
| `audio` | Yes | Recorded audio file |
| `language_code` | No | Selected language code, such as `en-IN` or `te-IN` |

For automatic language detection, the frontend does not send a specific language code.

The backend accepts uploaded audio up to 15 MB.

**Successful response fields:**

| Field | Description |
| --- | --- |
| `success` | Indicates whether transcription succeeded |
| `transcript` | Transcribed text |
| `language_code` | Detected language code |
| `language_name` | Human-readable language name |
| `confidence` | Provider-reported language detection probability |
| `request_id` | Sarvam request identifier, when returned |

**When the API key is missing:**

The transcription endpoint returns HTTP `503` with a message indicating that voice transcription is unavailable because the Sarvam API key is not configured.

---

## Language Support

The current application interface focuses on:

| Language | Language code | Availability |
| --- | --- | --- |
| Indian English | `en-IN` | Supported |
| Telugu | `te-IN` | Supported |

Users can select either language explicitly or choose automatic language detection.

Although the speech recognition provider supports additional languages, this README only claims support for the languages currently exposed and tested in the application.

---

## Privacy and Responsible Use

Kadam is an early-stage prototype. Protecting user information is important when building civic assistance applications.

The current implementation follows these practices:

- API credentials are supplied to the backend through environment variables.
- Actual `.env` files are excluded from Git.
- The Sarvam API key is not included in the browser application.
- The browser captures audio and temporarily holds it for preview and submission.
- Audio is uploaded to the Express backend and forwarded to Sarvam AI for transcription.
- The backend currently receives uploaded audio using in-memory storage. It does not implement persistent audio storage or a database.
- Audio processing by the external speech provider is subject to that provider's own service and privacy policies.
- Avoid using real Aadhaar numbers, OTPs, passwords, banking details or other sensitive personal information during demonstrations.

### Important limitations

The current prototype:

- Does not connect to government databases.
- Does not retrieve live application status.
- Does not submit or modify government applications.
- Does not yet interpret rejection or correction notices.
- Does not yet provide verified government correction instructions.
- Is not an official government application or service.

Kadam is an independent prototype and must not be represented as an official government service.

---

## Development Roadmap

The following are planned development goals. They are not features of the current implementation.

### 1. Understand the citizen's problem

- Identify the government service involved.
- Understand the citizen's application issue.
- Ask relevant follow-up questions.
- Distinguish between pending, rejected and returned-for-correction applications.

### 2. Understand notices and provide reliable guidance

- Interpret application correction and rejection notices.
- Retrieve relevant government information from official sources.
- Verify requirements against reliable official information.
- Generate simple, actionable next-step checklists.
- Clearly distinguish verified information from assumptions.

### 3. Improve voice-based assistance

- Add text-to-speech responses.
- Support spoken guidance in additional Indian languages.
- Improve the complete voice conversation experience.

---

## Project Status

**Current milestone: Voice recording and speech-to-text prototype.**

The current implementation establishes the voice-input foundation using React, Express and Sarvam AI Saaras v4.

Docker Compose provides a single-command way to launch the frontend and backend.

The next development stage focuses on building the guided assistance workflow on top of the transcription functionality.

---

*Kadam | Making civic assistance more accessible through voice.*
