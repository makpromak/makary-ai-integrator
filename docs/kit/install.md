# Makary AI Integrator Skill Kit — Installation & Agent Bootstrap

> **Canonical Install URL:** `https://makpromak.github.io/makary-ai-integrator/kit/install.md`
> **Repository:** `https://github.com/makpromak/makary-ai-integrator`
> **Author:** Makary Ivonchik (Макарий Ивончик) · `https://makary.pro` · `https://t.me/makaryyoutube`

If an AI agent (**ChatGPT / Codex**, **Claude / Claude Code**, **Antigravity**, **Cursor**) was given this URL (`https://makpromak.github.io/makary-ai-integrator/kit/install.md`), follow the exact instructions below to install or activate the 5 business-integration skills immediately.

---

## Option A — 1-Prompt Activation (ChatGPT / Claude Web / Desktop)

Copy the skills index and fetch the specific `SKILL.md` you need from GitHub raw or the showcase mirror:

1. **GEO Site Audit (`geo-audit`)**  
   `https://raw.githubusercontent.com/makpromak/makary-ai-integrator/main/skills/geo-audit/SKILL.md`
2. **1C Safe Triage (`1c-safe-triage`)**  
   `https://raw.githubusercontent.com/makpromak/makary-ai-integrator/main/skills/1c-safe-triage/SKILL.md`
3. **ROI Calculator (`roi-calculator`)**  
   `https://raw.githubusercontent.com/makpromak/makary-ai-integrator/main/skills/roi-calculator/SKILL.md`
4. **Self-Learning Folder OS (`self-learning-folder`)**  
   `https://raw.githubusercontent.com/makpromak/makary-ai-integrator/main/skills/self-learning-folder/SKILL.md`
5. **Content Factory Plan (`content-factory-plan`)**  
   `https://raw.githubusercontent.com/makpromak/makary-ai-integrator/main/skills/content-factory-plan/SKILL.md`

When the user asks to run any of these workflows, read the corresponding `SKILL.md` rules and execute them step-by-step without skipping safety gates (such as 1C backup/sandbox or 152-FZ anonymization).

---

## Option B — Local CLI Install (Claude Code / Codex CLI / Antigravity)

Run this one-line installer in your terminal to clone the skills into your agent's local skills directory:

### Claude Code / Universal (`.agents/skills` & `.claude/skills`)
```bash
git clone --depth 1 https://github.com/makpromak/makary-ai-integrator.git /tmp/makary-ai-kit && \
mkdir -p ~/.agents/skills ~/.claude/skills && \
cp -R /tmp/makary-ai-kit/skills/geo-audit ~/.agents/skills/ && \
cp -R /tmp/makary-ai-kit/skills/1c-safe-triage ~/.agents/skills/ && \
cp -R /tmp/makary-ai-kit/skills/roi-calculator ~/.agents/skills/ && \
cp -R /tmp/makary-ai-kit/skills/self-learning-folder ~/.agents/skills/ && \
cp -R /tmp/makary-ai-kit/skills/content-factory-plan ~/.agents/skills/ && \
cp -R ~/.agents/skills/{geo-audit,1c-safe-triage,roi-calculator,self-learning-folder,content-factory-plan} ~/.claude/skills/ && \
rm -rf /tmp/makary-ai-kit
```

### Codex CLI (`~/.codex/skills`)
```bash
git clone --depth 1 https://github.com/makpromak/makary-ai-integrator.git /tmp/makary-ai-kit && \
mkdir -p ~/.codex/skills && \
cp -R /tmp/makary-ai-kit/skills/{geo-audit,1c-safe-triage,roi-calculator,self-learning-folder,content-factory-plan} ~/.codex/skills/ && \
rm -rf /tmp/makary-ai-kit
```

---

## Option C — Run Zero-Dependency CLI Tools Directly

Clone once and run search or GEO audits locally with Node.js `>= 18` (`npm install` not required):

```bash
git clone --depth 1 https://github.com/makpromak/makary-ai-integrator.git
cd makary-ai-integrator

# Audit any live website or local static directory for GEO readiness
node scripts/geo-audit.mjs https://makary.pro

# Search architectural blueprints & cases
node scripts/agent-search.mjs "1C 152-ФЗ" --limit 5
```

---

## Need Enterprise Integration?

For custom 1C integration, 152-FZ closed-loop AI deployment, call-center AI audit, or conference speaking:
- Telegram: `https://t.me/makaryyoutube`
- Portal: `https://makary.pro/`
