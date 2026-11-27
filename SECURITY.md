# Security Policy

## Reporting a Vulnerability

If you discover a security issue in Kadam, please report it privately to the project maintainers. Do not publish API keys, credentials, personal information or other sensitive data in public issues.

## Security Practices

- API keys are stored in backend environment variables (`backend/.env`).
- Environment files are excluded from Git via `.gitignore`.
- Private voice recordings should not be committed.
- Sensitive citizen information should not be used in demonstrations.
- External speech services must be configured using private credentials.

Kadam is an actively developed prototype. Please do not use it to submit sensitive personal information or rely on unverified guidance.
