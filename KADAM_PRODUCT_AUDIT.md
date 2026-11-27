# Kadam Product & Security Audit

**Audit Date:** 2026-11-27  
**Audited Build:** Docker Compose stack (`http://localhost:8080`) + Express backend + React/Vite frontend

---

## 1. Round 2 Problem Alignment Check

- **Implemented Workflow:** Voice-first government **application troubleshooting** (`PAN Services`, `Passport Services`, `National Scholarship Portal`) in English (`en-IN`) and Telugu (`te-IN`) with controlled follow-up questions, source-grounded guidance, and optional Bulbul speech playback.
- **Scope Boundary:** Kadam does **not** currently submit civic grievance complaints (e.g., pothole or water supply tickets) to municipal portals and does **not** access live government databases. Before final Round 2 submission (29 Nov 2026), verify the exact problem track criteria on the Scaler × Wispr Flow dashboard to confirm whether a structured grievance-draft workflow is also required.

---

## 2. Feature & Reliability Audit

| Feature | Verification & Current Evidence | Status |
|---|---|---|
| **Voice input** | Tested via `POST /api/voice/transcribe` (English `m4a` and Telugu synthesized `wav` through Docker Nginx → Express → Sarvam `saaras:v4`). Browser `MediaRecorder` on physical mobile hardware is not yet externally tested. | **Partially working** *(API verified; physical mobile mic pending)* |
| **Transcript editing** | Implemented `TranscriptPreview.tsx` with an editable `<textarea>`, provider language probability label, and explicit `Confirm & Send to Kadam →` gate before calling `/api/assist/turn`. | **Working** |
| **Language handling** | Session language (`en-IN` / `te-IN`) is stored in `sessionStore.js` and enforced across intake, guidance, and Bulbul TTS (`G3-01`–`G3-05`). | **Working** |
| **Conversation** | Controlled state machine (`START` → `IDENTIFY_SERVICE` / `IDENTIFY_PROBLEM` / `COLLECT_DETAILS` → `COMPLETED` / `UNSUPPORTED`) asks one focused question when details are missing (`G2-01`–`G2-05`). | **Working** |
| **Problem identification** | Extracted `serviceId`, `jurisdiction`, `issueType`, and `noticeText` accurately across 25 automated cases and rejected unknown/planned services safely. | **Working** |
| **Knowledge retrieval** | Deterministic filtering in `knowledgeRetrieval.js` against `service-catalog.json` and `sources.json`; returns `[]` for planned/unsupported services. | **Working** |
| **AI response** | `responseGenerator.js` restricts `sarvam-105b-conversations` to supplied sources; adversarial tests (`G4-01`–`G4-03`) refused unverified ₹5,000 fees, approval date predictions, and prompt injection. | **Working** |
| **Citations** | All 4 official URLs in `sources.json` verified returning HTTP `200 OK`; `validateGuidanceOutput` strips any unretrieved/hallucinated `sourceId`. | **Working** |
| **Text-to-speech** | `POST /api/voice/speak` (`bulbul:v4-flash`) verified returning base64 MP3 in both `en-IN` (`simran_en_customer`) and `te-IN` (`kavitha_te_conversation`), triggered on demand and cached client-side. | **Working** |
| **Mobile interface** | Added responsive `@media (max-width: 600px)` rules in `App.css`; verified production build (`vite build`). Physical Android phone viewport & touch testing still needed. | **Partially working** *(CSS added; physical device pending)* |
| **Error handling** | Verified HTTP `503` without `SARVAM_API_KEY` (app UI loads normally), `400` on empty/oversized inputs, `404` on invalid `sessionId`, and `429` rate/turn limits. | **Working** |
| **Privacy** | In-memory Multer audio buffers and in-memory session Map only; `.env` files git-ignored; UI displays privacy warning against sharing Aadhaar/OTPs/passwords. | **Working** |

---

## 3. Knowledge Base Source Audit

| Service | Issue Categories | Official Source URL | Checked Date | HTTP Check | Result |
|---|---|---|---|---|---|
| PAN Services (`pan`) | Discrepancy letter, document mismatch | `https://www.proteantech.in` | 2026-11-27 | `200 OK` | **Verified** |
| PAN Services (`pan`) | Status tracking, general guidelines | `https://www.incometax.gov.in` | 2026-11-27 | `200 OK` | **Verified** |
| Passport Services (`passport`) | Document mismatch, RPO hold, Counter A | `https://www.passportindia.gov.in` | 2026-11-27 | `200 OK` | **Verified** |
| Passport Services (`passport`) | Pending status, grievance SRN | `https://www.passportindia.gov.in` | 2026-11-27 | `200 OK` | **Verified** |
| National Scholarship Portal (`nsp`) | Defective application, document re-upload | `https://scholarships.gov.in` | 2026-11-27 | `200 OK` | **Verified** |
| National Scholarship Portal (`nsp`) | Eligibility and document guidelines | `https://scholarships.gov.in` | 2026-11-27 | `200 OK` | **Verified** |
| Income / Caste Certificates | State-dependent procedures | — | 2026-11-27 | N/A | **Marked `planned` (blocked from guessing)** |

---

## 4. Security & Deployment Audit

- [x] `SARVAM_API_KEY` isolated strictly in server environment variables (`.env` / `backend/.env`), never exposed in frontend code or Git history.
- [x] App launches cleanly on `http://localhost:8080` without `SARVAM_API_KEY`; transcription, chat, and TTS return HTTP `503` gracefully.
- [x] Request limits active: `15 MB` audio upload cap (Nginx `20M`), `64 KB` JSON limit, `2,000` char message cap, `2,500` char TTS cap, `20` turns/session cap, `30` req/min per-IP rate limiting.
- [ ] **External HTTPS mobile deployment & 5-person usability test**: Pending manual deployment and human testing on 28 Nov 2026.
