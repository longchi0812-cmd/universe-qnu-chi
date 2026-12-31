# AGENTS.md — UniVerse QNU
Stack: `client/` React19+Vite+Tailwind4+Axios | `server/` Express5+Prisma+SQLite (`universe.db`).
Layout: `schema.prisma` (DB), `server/services/` (logic/tx), `server/routes/` (API/validate), `client/src/services/` (Axios), `client/src/pages/` (1 file/feature).
## CONTEXT & TOKEN RULES
- Read `ARCHITECTURE_GRAPH.md` first. Open max 3–5 related files only.
- NEVER read: `node_modules/`, `dist/`, `.git/`, `*.lock`, `*.log`, images.
- Zero side-effects: Do NOT touch unrelated modules.
## WORKFLOW (Strict Order)
1. **PLAN**: List input/output, DB changes, files to create/edit. STOP and wait for user `OK`.
2. **CODE**:
   - API: Wrap in `try/catch`, validate input, proper HTTP codes, Vietnamese messages.
   - DB: Use `prisma.$transaction` for seat count, schedule conflicts, UC coin ops.
   - UI: Vietnamese, responsive, `loading`/`error` states. No hardcoded secrets.
3. **TEST**: Run `npm run build` (`client/`) and syntax/start check (`server/`). Max 3 auto-fix loops; if still failing, STOP and report error + suspected line + 2 options.
4. **REPORT**: Output 4 bullets: changed files, auto-fixed bug count, manual test steps, security/edge-case notes.
## SAFETY
- Hash passwords with `bcrypt`. Protect `/api/admin/*`.
- NEVER run `git push --force` or `git reset --hard`.