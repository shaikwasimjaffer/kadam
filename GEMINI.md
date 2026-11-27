# Kadam Project Memory & Engineering Guidelines

## Repository & Git Remote
- **GitHub Repository**: `https://github.com/shaikwasimjaffer/Kadam-`
- **Remote URL**: `https://github.com/shaikwasimjaffer/Kadam-.git`
- **Primary Remote Name**: `origin`

## Git Commit & Push Rules (Strict)

1. **Ask / Suggest Before Committing**:
   - Do **not** commit or push automatically without explicit user confirmation, unless the user directly asks to commit/push.
   - Proactively **suggest** making a commit whenever a clean, verified milestone, feature, or bug fix is completed (e.g., completing a Day milestone, adding an API endpoint, finishing a UI component, or fixing a bug).
   - When suggesting a commit, always propose a clean, professional commit message (or split into atomic commits if multiple independent areas changed).

2. **Professional Commit Standard (Conventional Commits)**:
   - Use the format:
     ```text
     <type>(<scope>): <short imperative description>

     <optional body: concise bullet points explaining WHAT and WHY>
     ```
   - **Allowed `<type>` values**:
     - `feat`: New feature or capability
     - `fix`: Bug fix
     - `refactor`: Code restructuring without behavior change
     - `style`: UI/CSS or code formatting updates
     - `docs`: Documentation (`README.md`, `GEMINI.md`, comments)
     - `chore`: Dependencies, config, tooling, `.gitignore`
     - `test`: Adding or updating tests
   - **Recommended `<scope>` values**: `frontend`, `backend`, `voice`, `sarvam`, `ui`, `config`, `docs`
   - **Rules**:
     - Keep the subject line under **72 characters**, lowercase after the colon, imperative mood ("add", "fix", "configure" — not "added" or "fixed"), and no trailing period.
     - Keep commits **atomic and focused** (separate unrelated changes into distinct commits instead of one massive catch-all commit).
     - Never use vague messages like `"update"`, `"changes"`, `"fix"`, or `"wip"`.

3. **Pre-Commit Security & Verification Checklist**:
   - Run `git status` and review `git diff` before staging.
   - **NEVER** commit `.env`, `backend/.env`, `SARVAM_API_KEY`, `node_modules/`, `dist/`, or temporary audio recordings (`.wav`, `.mp3`, `.m4a`, `.webm`).
   - Never expose API keys in `frontend/` or any `VITE_*` environment variables.
   - Verify `npm run build` in `frontend/` passes with zero TypeScript/Vite errors before committing frontend changes.
   - Verify backend starts cleanly and endpoints respond before committing backend changes.
