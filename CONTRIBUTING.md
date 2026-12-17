# Contributing to Makary AI Integrator

Contributions that improve architectural blueprints, AI agent skills, GEO audit checks, and deterministic validation scripts are welcome.

## Contribution Rules

1. **Zero NDA / Zero Secrets:** Never commit `.env` files, API tokens, real customer databases, PII, or confidential client documents. All sensitive or NDA-bound enterprise architectures must be strictly anonymized.
2. **Frontmatter Standard:** Every Markdown blueprint in `0_*` through `5_*` must start with valid YAML frontmatter (`id`, `title`, `category`, `summary`, `tags`, `roi`, `stack`, `nda_status`, `updated`).
3. **Run Local Validation Before Opening a PR:**
   ```bash
   node scripts/build-index.mjs
   node scripts/agent-search.mjs "1C 152-ФЗ"
   node scripts/validate-repo.mjs
   ```
4. **Zero External Runtime Dependencies:** Keep `scripts/` and `docs/` dependency-free (Node.js standard library + vanilla self-hosted web assets) so any AI agent or enterprise sandbox can run them offline and under strict CSP.

## Submitting Changes

1. Fork the repository and create a topic branch.
2. Add or update blueprints/skills and rebuild the search index (`node scripts/build-index.mjs`).
3. Verify `validate-repo.mjs` exits with code `0`.
4. Open a Pull Request describing the business problem, architectural fix, and measured impact.
