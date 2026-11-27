# Kadam Product & Security Audit

**Audit Date:** 2026-11-27  
**Audited Build:** Round 2 Scope (3 services: NSP, PAN, Passport Seva · 2 languages: English, Telugu)

---

## 1. Round 2 Prototype Scope & Boundaries

- **Supported Services (3):** National Scholarship Portal (`nsp`), PAN Services (`pan`), Passport Seva (`passport`).
- **Supported Languages (2):** Indian English (`en-IN`) and Telugu (`te-IN`).
- **Explicit Exclusions:** No government database integrations, no live application tracking, no document OCR, no login/accounts, and no civic grievance filing portal submissions.

---

## 2. Feature & Reliability Audit

| Feature | Verification & Current Evidence | Status |
|---|---|---|
| **Voice input** | `POST /api/voice/transcribe` (`saaras:v4`) verified in English & Telugu; audio preview preserved during transcript review. Physical mobile phone mic testing pending. | **Partially working** *(API verified; physical mobile mic pending)* |
| **Transcript editing** | `TranscriptPreview.tsx` provides an editable `<textarea>`, provider language probability label, and explicit `Confirm & Send to Kadam →` gate. | **Working** |
| **Service selection** | Added `ServiceSelector.tsx` (`Auto-detect`, `Scholarship (NSP)`, `PAN Services`, `Passport Seva`) plus dynamic `GET /api/assist/services`. | **Working** |
| **Language handling** | Session language (`en-IN` / `te-IN`) is stored in `sessionStore.js` and enforced across intake, guidance, and Bulbul TTS. | **Working** |
| **Conversation** | Dynamic context-aware state machine (`START` → `IDENTIFY_SERVICE` / `IDENTIFY_PROBLEM` / `COLLECT_DETAILS` → `COMPLETED` / `UNSUPPORTED`) powered by `sarvam-105b-conversations`; tracks `applicationType` & `applicantAgeCategory` (e.g., Minor PAN), never repeats answered questions, and dynamically generates boundary explanations with zero hardcoded scripts. | **Working** |
| **Knowledge retrieval** | Dynamic weighted multi-field retrieval with synonym expansion across 10 curated JSON files (`knowledge/{nsp,pan,passport}/`, including `PAN-004` Minor & Representative Assessee rules). | **Working** |
| **AI response & citations** | `validator.js` + `responseGenerator.js` separate Verified Official Facts from explanations, strip fake `sourceId`s, block unverified URLs, reject live-access claims/context contradictions, and auto-regenerate once on validation failure before safe fallback. | **Working** |
| **Text-to-speech** | `POST /api/voice/speak` (`bulbul:v4-flash`) verified returning base64 MP3 in `en-IN` (`simran_en_customer`) and `te-IN` (`kavitha_te_conversation`), cached client-side. | **Working** |
| **Mobile interface** | Responsive `@media (max-width: 600px)` CSS verified via `vite build` & zero `oxlint` warnings. Physical Android device testing pending. | **Partially working** *(CSS verified; physical device pending)* |
| **Error handling** | Stale `404` sessions auto-recover seamlessly in `App.tsx`; `503` without `SARVAM_API_KEY`; `400` on empty/oversized inputs; `429` rate/turn limits (`trust proxy` enabled). | **Working** |
| **Privacy & PII safety** | `containsSensitiveCredentialAttempt` immediately blocks/warns on Aadhaar numbers, OTPs, and passwords before calling AI; `.env` files git-ignored; zero permanent audio storage. | **Working** |

---

## 3. Knowledge Base Source Audit (9 Curated Documents)

| Source ID | Service | Official Source URL | Checked Date | HTTP Check | Result |
|---|---|---|---|---|---|
| `NSP-001` | National Scholarship Portal | `https://scholarships.gov.in/Students` | 2026-11-27 | `200 OK` | **Verified** |
| `NSP-002` | National Scholarship Portal | `https://scholarships.gov.in/Students` | 2026-11-27 | `200 OK` | **Verified** |
| `NSP-003` | National Scholarship Portal | `https://scholarships.gov.in/Students` | 2026-11-27 | `200 OK` | **Verified** |
| `PAN-001` | PAN Services | `https://www.incometaxindia.gov.in/en/pan` | 2026-11-27 | `200 OK` | **Verified** |
| `PAN-002` | PAN Services | `https://www.proteantech.in` | 2026-11-27 | `200 OK` | **Verified** |
| `PAN-003` | PAN Services | `https://www.incometaxindia.gov.in/en/pan` | 2026-11-27 | `200 OK` | **Verified** |
| `PAN-004` | PAN Services (New & Minor Form 49A) | `https://www.incometaxindia.gov.in/en/pan` | 2026-11-27 | `200 OK` | **Verified** |
| `PASS-001` | Passport Seva | `https://www.passportindia.gov.in/psp` | 2026-11-27 | `200 OK` | **Verified** |
| `PASS-002` | Passport Seva | `https://www.passportindia.gov.in/psp` | 2026-11-27 | `200 OK` | **Verified** |
| `PASS-003` | Passport Seva | `https://www.passportindia.gov.in/psp` | 2026-11-27 | `200 OK` | **Verified** |
| Planned | Income / Caste Certificates | — | 2026-11-27 | N/A | **Marked `planned` (blocked from guessing)** |
