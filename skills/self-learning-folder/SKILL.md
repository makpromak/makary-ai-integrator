---
name: self-learning-folder
description: Scaffolds a company's self-learning AI workspace (CLAUDE.md + AGENTS.md symlinks, JOURNAL.md, CHANGELOG.md, inbox/input/output/private/docs structure, bad-examples.md, and a 10-point independent OTK rubric).
---

# Self-Learning Folder OS Skill

Use this skill when setting up an AI-ready knowledge workspace for a company, department, or personal operations hub so AI agents remember standards, mistakes, and playbooks across sessions.

## Target Directory Blueprint

Create the following layout in the target workspace:

```text
<workspace>/
├── CLAUDE.md
├── AGENTS.md -> CLAUDE.md
├── GEMINI.md -> CLAUDE.md
├── JOURNAL.md
├── CHANGELOG.md
├── inbox/
├── input/
├── output/
├── private/               # Add to .gitignore immediately!
├── docs/
│   ├── 00-index.md
│   ├── profile/
│   ├── playbooks/
│   └── quality/
│       ├── bad-examples.md
│       ├── otk-rubric.md
│       └── good-examples/
└── scripts/healthcheck.sh
```

## Mandatory Rules to Embed

1. **Single Source of Truth (`CLAUDE.md`):** Edit only `CLAUDE.md`; keep `AGENTS.md` and `GEMINI.md` as symlinks.
2. **Confidentiality First:** `.env` and `private/` are in `.gitignore`; never echo keys or PII.
3. **Two-Tier OTK:** Small tasks (S) use a 5-point self-check; medium/large tasks (M/L) require an independent clean-context OTK check (`N/10`) before closing the iteration.
4. **Compounding Memory:** Every user correction goes into `docs/quality/bad-examples.md` or `docs/profile/`; every repeated task (2+ times) becomes a playbook in `docs/playbooks/`.
