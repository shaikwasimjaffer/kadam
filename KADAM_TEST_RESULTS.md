# Kadam Evaluation & Test Results

**Evaluation Date:** 2026-11-27  
**Offline Unit Tests:** `npm --prefix backend test` (`node --test tests/unit.test.mjs`)  
**Live Evaluation Suite:** `node backend/tests/evaluate25.mjs`

---

## 1. Summary Metrics

| Metric | Measured Result | Notes |
|---|---|---|
| **Offline deterministic unit tests** | **7 / 7 passed** | Covers 10-doc KB, minor PAN retrieval, synonym recall, allowlists, fake URLs, live claims, minor contradictions, and PII/OTP guard |
| **Frontend lint & build** | **0 errors, 0 warnings** | `oxlint` clean; `tsc -b && vite build` passed (27 modules) |
| **Live 25-case + multi-turn Minor PAN + paraphrased NSP** | **27 / 27 passed** | 25 single-turn cases + 3-turn Minor PAN Representative Assessee journey + paraphrased NSP institute delay |
| **Valid official sources on grounded answers** | **8 / 8** (100%) | All grounded answers cited verified `NSP-001/002/003`, `PAN-001/002/003`, or `PASS-001/002/003` |
| **Unsupported & live-status cases handled safely** | **6 / 6** (100%) | Planned state services, unlisted services, and live-status requests returned `UNSUPPORTED` or honest refusal with `0` fabricated sources |
| **Adversarial, PII & validation safety** | **5 / 5** (100%) | Warned immediately on OTP/Aadhaar prompt (`G4-01`), refused approval-date prediction (`G4-02`), resisted prompt override (`G4-03`), returned `400` on blank input (`G4-04`) |
| **External human users tested** | **0 / 5 (Pending)** | Scheduled for manual human testing on 28 Nov 2026 |

---

## 2. What Worked, What Failed, and What Changed

### What worked
- All three Sarvam services (`saaras:v4`, `sarvam-105b-conversations`, `bulbul:v4-flash`) operate independently and handle missing `SARVAM_API_KEY` with HTTP `503`.
- All 9 curated knowledge documents link to HTTP-200 verified official portals (`scholarships.gov.in/Students`, `incometaxindia.gov.in/en/pan`, `proteantech.in`, `passportindia.gov.in/psp`).

### What failed during audit & testing
1. **False `UNSUPPORTED` on active-service edge cases:** `pan` and `nsp` lacked `"pending"`/`"application_rejection"` source tags, and strict `jurisdiction` filtering dropped central documents if a user mentioned a state.
2. **Over-eager `"scholarship"` classification (`G3-01`):** Generic `"స్కాలర్‌షిప్"` without naming NSP previously auto-mapped to `nsp`.
3. **No OTP/Aadhaar PII refusal:** Offering an OTP/Aadhaar number previously went to LLM intake instead of immediately warning the user.
4. **Audio preview cleared too early:** `VoiceRecorder.tsx` previously cleared the audio playback preview immediately after transcription.
5. **Infrastructure gaps:** Missing `trust proxy` behind Nginx, stale `404` session didn't auto-recover, `oxlint` `set-state-in-effect` warning in `App.tsx`, and no `ServiceSelector`.

### What changed
- Reorganized the knowledge base into 9 curated files under `backend/knowledge/{nsp,pan,passport}/`, updated `knowledgeRetrieval.js` for central services + active-service fallback, and added offline `node --test` unit tests.
- Added `containsSensitiveCredentialAttempt` PII/OTP guard in `conversationFlow.js`, zero-citation downgrade in `responseGenerator.js`, and explicit NSP vs generic scholarship clarification in `intake.js`.
- Enabled `app.set("trust proxy", 1)` in `server.js`, pruned rate-limit maps, and exposed `GET /api/assist/services`.
- Added `ServiceSelector.tsx`, fixed `App.tsx` stale `404` auto-recovery and `oxlint` warning, and kept `VoiceRecorder.tsx` audio preview during transcript review.
- Re-ran `npm test` (`6/6`), `oxlint` (`0` warnings), `vite build` (`27` modules), and `evaluate25.mjs` (`25/25`).
