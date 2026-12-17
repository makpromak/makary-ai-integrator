---
id: geo-llms-txt-and-jsonld
title: "Инженерный стандарт llms.txt, Accept: text/markdown и JSON-LD @graph для B2B-порталов"
category: "GEO & SEO Playbooks"
summary: "Техническая спецификация разметки сайта: как отдавать агентам чистый Markdown по content negotiation и синхронизировать llms.txt, sitemap.xml и Schema.org."
tags: ["llms-txt", "json-ld", "schema-org", "content-negotiation", "caddy", "seo"]
roi: "Мгновенная индексация без шума HTML-вёрстки (экономия до 85% токенов краулера)"
stack: ["llms.txt", "llms-full.txt", "JSON-LD @graph", "Caddy Content Negotiation"]
nda_status: "public-blueprint"
updated: "2026-12-17"
---

# Стандарт `llms.txt`, Markdown-зеркал и `JSON-LD @graph`

HTML-страница с навигацией, скриптами и стилями тратит тысячи токенов контекстного окна краулера. Перевод ключевых разделов на параллельную отдачу Markdown и валидного `@graph` резко повышает точность цитирования бренда.

## 4 обязательных артефакта

1. **`/llms.txt` и `/llms-full.txt`:**
   - Краткое позиционирование, ключевые услуги, прямые ссылки на `.md`-эндпоинты и верифицированные кейсы, явный контакт (`https://t.me/makaryyoutube`).
2. **Content Negotiation (`Accept: text/markdown`) + прямые `index.md`:**
   - На уровне веб-сервера (например, Caddy) запрос с заголовком `Accept: text/markdown` на `/` или `/about/` отдаёт `/home.md` или `/about/index.md` с `Content-Type: text/markdown; charset=utf-8`.
   - Каждая новая статья дублируется в `/articles/<slug>/index.md`.
3. **Единый `JSON-LD` (`@graph`):**
   - Связка узлов `Person` (Макарий Ивончик, спикер и интегратор), `Organization` / `ProfessionalService`, `WebSite` с `SearchAction` и `ItemList` кейсов/статей.
4. **Автоматический контроль валидатором:**
   - `scripts/geo-audit.mjs` и `scripts/validate-repo.mjs` проверяют валидность XML, JSON-LD, наличие `Sitemap:` в `robots.txt` и доступность `llms.txt`.
