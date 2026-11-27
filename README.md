# Kadam | Voice-First Civic Assistance

Helping citizens communicate government application problems through voice.

Kadam is a voice-first civic assistance prototype designed to make government application-related information easier to understand and access.

It provides a simple browser-based interface where citizens can explain their problems through speech. The current prototype focuses on converting spoken English and Telugu into text using Sarvam AI speech recognition.

Our broader goal is to help citizens understand application issues, correction notices and the next steps they need to take through clear, guided and source-supported assistance.

---

## The Problem

Many citizens face difficulties while navigating government services.

Application procedures, correction notices and rejection messages can be difficult to understand. Language barriers and complicated instructions make it harder for citizens to identify what went wrong and what they should do next.

Citizens need a more accessible way to explain their issues and understand the available guidance.

## Our Approach

Kadam aims to make this interaction simpler through voice.

Instead of requiring citizens to communicate only through written forms, Kadam provides a voice-based interface where they can explain their application-related problems naturally.

The current implementation establishes the voice-input and transcription foundation. Future development will focus on understanding those problems and providing reliable guidance based on verified official information.

---

## Current Features

- Browser-based voice recording (`MediaRecorder` API).
- Microphone permission handling with user-friendly error messages.
- Recording timer with a configured 25-second maximum duration.
- Audio playback preview before transcription.
- Speech-to-text integration using Sarvam AI Saaras v4.
- English and Telugu transcription support (with automatic or manual language detection).
- Detected-language information (`en-IN`, `te-IN`, etc.).
- Language detection confidence display.
- React + TypeScript frontend integrated with an Express backend via Vite proxy.
- Backend API key configuration through environment variables (`backend/.env`).
- Backend health-check endpoint (`GET /api/health`).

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
| Audio upload | FormData + Multer |
| API communication | HTTP |
| Configuration | Environment variables (`dotenv`) |

---

## Application Architecture

```text
CITIZEN
  |
  v
KADAM FRONTEND (React + TypeScript)
  |  Browser Audio Recording
  v
EXPRESS BACKEND (Node.js)
  |  Secure API Request
  v
SARVAM AI SAARAS V4
  |  Speech-to-Text
  v
TRANSCRIPTION RESULT
  |
  v
KADAM FRONTEND
  |
  v
Transcript, Detected Language & Confidence Display
```

The Sarvam API key is maintained strictly on the backend and is never exposed to the browser.

---

## Project Structure

```text
Kadam-/
|
|-- frontend/
|   |-- src/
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
|   |-- server.js
|   |-- Dockerfile
|   |-- .dockerignore
|   |-- package.json
|   |-- package-lock.json
|   |-- .env.example
|   |-- .env              # Local only (ignored by Git)
|
|-- docker-compose.yml
|-- .env.example
|-- .gitignore
|-- README.md
|-- SECURITY.md
```

---

## Run with Docker (Recommended)

Kadam can be launched using Docker Compose. You do not need to install Node.js or manually install project dependencies.

### Prerequisites
- **Docker Desktop** (Windows/macOS) or **Docker Engine with Docker Compose** (Linux).
- A **Sarvam AI API key** only if you want to test live voice transcription.

### 1. Clone the repository
```powershell
git clone https://github.com/shaikwasimjaffer/Kadam-.git
cd Kadam-
```

### 2. Start Kadam
```powershell
docker compose up --build
```

### 3. Open the application
Visit:
- **http://localhost:8080**

### API key configuration (Optional for startup)
Kadam's main interface starts without a Sarvam API key. Voice transcription requires a valid Sarvam API key.

To enable transcription, create a `.env` file in the repository root:
```env
SARVAM_API_KEY=your_sarvam_api_key
```

Then restart the application:
```powershell
docker compose down
docker compose up --build
```

> Never commit your `.env` file or publish your API key.

### Useful Docker Commands
- **Stop Kadam:** `docker compose down`
- **View application logs:** `docker compose logs`
- **Rebuild after code changes:** `docker compose up --build`

---

## Local Development without Docker

For contributors who want to modify the frontend and backend without Docker, follow the manual development instructions below.

### Prerequisites

Install the following:
- Node.js
- npm
- Git
- A Sarvam AI API key

Check your installations:
```powershell
node --version
npm --version
git --version
```

### 1. Clone the repository

```powershell
git clone https://github.com/shaikwasimjaffer/Kadam-.git
cd Kadam-
```

### 2. Configure the backend

Open a terminal:
```powershell
cd backend
npm install
```

Create your environment file from the example.

On Windows PowerShell:
```powershell
Copy-Item .env.example .env
```

Open `backend/.env` and add your own Sarvam API key:
```env
SARVAM_API_KEY=your_actual_api_key
PORT=5000
```

> **Important:** Do not upload `backend/.env` or share your API key.

### 3. Start the backend

Run:
```powershell
npm run dev
```

The backend should start on:
- `http://localhost:5000`

Check backend health:
- `http://localhost:5000/api/health`

### 4. Start the frontend

Open a second terminal from the project root:
```powershell
cd frontend
npm install
npm run dev
```

Vite will display a local development address, usually:
- `http://localhost:5173`

Open that address in your browser and allow microphone permissions when prompted.

---

## Backend API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Checks whether the backend is running |
| `POST` | `/api/voice/transcribe` | Receives audio and requests speech transcription |

---

## Language Support

The initial prototype focuses on:
- **English** (`en-IN`)
- **Telugu** (`te-IN`)

The speech recognition provider supports additional languages, but end-to-end support in Kadam depends on the features we implement and test.

---

## Development Roadmap

The following are planned development goals, not claims about the current implementation.

### Problem Understanding
- Identify the government service involved.
- Understand the citizen's application issue.
- Ask relevant follow-up questions.
- Distinguish between pending, rejected and returned-for-correction applications.

### Official Information and Guidance
- Understand correction and rejection notices.
- Retrieve relevant official government guidance.
- Verify requirements against reliable official sources.
- Generate clear, actionable next-step checklists.

### Voice-Based Assistance
- Integrate text-to-speech responses.
- Support spoken guidance in supported Indian languages.
- Improve the complete voice conversation experience.

---

## Privacy and Responsible Use

- API credentials must remain in backend environment variables.
- Never commit `.env` files or private recordings.
- Avoid using real Aadhaar numbers, OTPs, passwords, banking information or other sensitive personal information during demonstrations.
- Audio submitted for transcription is sent to the configured Sarvam AI service.
- The current prototype does not access government databases, retrieve live application status or submit applications on behalf of citizens.
- Guidance must not be presented as officially verified unless it has actually been checked against an appropriate official source.
- Kadam is an independent prototype and is not an official government application or service.

---

## Project Status

Kadam is under active development as a hackathon prototype.

The current milestone establishes voice recording and speech-to-text functionality. The guided assistance workflow is being developed as the next stage.

---

*Kadam | Making civic assistance more accessible through voice.*
