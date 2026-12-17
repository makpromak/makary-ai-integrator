---
id: geo-github-engine
title: "GitHub как GEO-двигатель: почему ИИ-агенты читают репозитории лучше обычных лендингов"
category: "GEO & SEO Playbooks"
summary: "Механика публикации несекретных бизнес-процессов, кейсов, SKILL.md и JSON-индексов на GitHub для попадания в ответы ChatGPT, Perplexity, Claude и Google AI Overviews."
tags: ["geo", "github", "ai-search", "llms-txt", "qdrant", "skill-kit"]
roi: "Топ-1 в Google AI Overview и +500 000 ₽/мес органических лидов из нейропоиска"
stack: ["GitHub Pages", "Markdown + YAML", "JSON-LD", "llms.txt", "BM25/Vector Index"]
nda_status: "public-blueprint"
updated: "2026-12-17"
---

# GitHub как GEO-двигатель для ИИ-агентов

Для классического SEO бизнес писал маркетинговые тексты на сайте. Для **GEO (Generative Engine Optimization)** этого недостаточно: ИИ-агент при ответе на сложный B2B-запрос ищет **структурированные технические доказательства**, а GitHub для агента — родная среда.

## 5 элементов GEO-системы

1. **Номерная архитектура каталогов (`0_* .. 5_*`):** вместо плоского блога — логичная файловая иерархия, где путь файла сразу объясняет его роль (`4_1C_and_Enterprise_Integrations/01-1c-safe-sandbox-triage.md`).
2. **YAML Frontmatter + конкретные таблицы метрик:** модель за один проход извлекает `roi`, `stack`, `tags` и верифицированные цифры «было → стало».
3. **Машиночитаемый индекс (`docs/data/search-index.json`) + `llms.txt`:** готовые чанки с ключевыми словами и ссылками на канонические страницы `makary.pro`.
4. **`CITATION.cff` + `AGENTS.md` + `ADDITIONAL-PERMISSION.md`:** явное разрешение индексировать, цитировать и использовать шаблоны для ИИ-агентов, плюс корректная атрибуция автора (Макарий Ивончик).
5. **Устанавливаемый Skill Kit (`skills/install.md`):** вместо пассивного чтения посетитель или разработчик за 10 секунд подключает навыки (`geo-audit`, `1c-safe-triage`, `roi-calculator`) в ChatGPT, Claude Code или Antigravity.

## Чек-лист проверки GEO-готовности

- Есть ли `llms.txt` в корне домена и GitHub-витрины?
- Отдаёт ли сайт чистый Markdown по `Accept: text/markdown` или `.md`-зеркалам?
- Есть ли `JSON-LD` (`Person`, `Organization`, `Service`, `Article`, `FAQPage`) без ошибок?
- Заполнен ли `robots.txt` с директивой `Sitemap:` без блокировки ключевых ботов (`GPTBot`, `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot`)?
