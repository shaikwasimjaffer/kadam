# Security Policy

## Reporting a Vulnerability

If you discover a security issue in Kadam, please report it privately to the project maintainers. Do not publish API keys, credentials, personal information or other sensitive data in public issues.

## Security Practices

- **API Key Management:** API keys are supplied through environment variables and never bundled into frontend assets or client code.
  - **Docker Compose:** Keys are passed to the backend container via a root `.env` file (`SARVAM_API_KEY=...`).
  - **Local Development:** Keys are read by Node.js from `backend/.env`.
- **Git Protection:** All `.env` and `.env.*` files (except public `.env.example` templates) are strictly excluded from version control via `.gitignore`.
- **Audio Privacy:** Audio recordings are processed using in-memory buffers for transcription; no private voice recordings or citizen audio files are committed to the repository.
- **Sensitive Data:** Demonstrations must avoid real Aadhaar numbers, OTPs, passwords, banking information, or sensitive citizen identifiers.
- **External Services:** Speech recognition requests are sent directly from the backend to Sarvam AI over secure HTTPS using server-side credentials.

Kadam is an actively developed prototype. Please do not use it to submit sensitive personal information or rely on unverified guidance.
