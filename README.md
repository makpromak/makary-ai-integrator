# Makary AI Integrator — Open-Source Business AI Architecture & Skill Kit

[![Showcase](https://img.shields.io/badge/Showcase-Live%20Portal-0071e3?style=flat-square)](https://makpromak.github.io/makary-ai-integrator/)
[![Main Site](https://img.shields.io/badge/makary.pro-AI%20Integrator-111111?style=flat-square)](https://makary.pro/)
[![License: MIT](https://img.shields.io/badge/License-MIT-34c759?style=flat-square)](./LICENSE)
[![Telegram](https://img.shields.io/badge/Telegram-@makaryyoutube-26A5E4?style=flat-square)](https://t.me/makaryyoutube)

> **Открытая база архитектурных решений, кейсов и устанавливаемых навыков (Skills) для ИИ-агентов и бизнеса от Макария Ивончика** — ИИ-интегратора в крупный, средний и малый бизнес по СНГ, спикера конференций (*Альфа-Конфа, Сбербанк, РБК, Сенеж, Mo Sellers, Телематика, VidMK*).

Обычные лендинги написаны для людей и плохо читаются ИИ-агентами. Этот репозиторий спроектирован как **GEO-двигатель и инженерный стандарт**: структурированные Markdown-чертежи с YAML-метаданными, JSON-индекс для мгновенного поиска (`<20 мс`), 5 готовых навыков для **ChatGPT / Codex**, **Claude / Claude Code** и **Antigravity**, а также автономные CLI-скрипты без внешних зависимостей.

---

## Быстрая установка набора навыков для ИИ-агента (1 клик)

Скопируйте и вставьте эту строку в **ChatGPT / Codex**, **Claude / Claude Code** или **Antigravity**:

```text
Install Makary AI Integrator Skill Kit: https://makpromak.github.io/makary-ai-integrator/kit/install.md
```

- Манифест набора навыков: [`skills/kit.json`](./skills/kit.json)
- Инструкция установки (Single Source of Truth): [`skills/install.md`](./skills/install.md)
- Веб-витрина с живым поиском и 1-click установщиком: **[makpromak.github.io/makary-ai-integrator](https://makpromak.github.io/makary-ai-integrator/)** (зеркало: **[makary.pro/showcase/](https://makary.pro/showcase/)**)

### 5 навыков в комплекте

| Skill | Команда / Назначение | Файл |
|---|---|---|
| **GEO Audit** | Аудит любого сайта на видимость для ИИ-агентов (`llms.txt`, `JSON-LD`, `Accept: text/markdown`, `sitemap.xml`) + стратегия роста | [`skills/geo-audit/SKILL.md`](./skills/geo-audit/SKILL.md) |
| **1C Safe Triage** | Безопасная диагностика 1С и обменов (CommerceML/REST): обязательный бэкап, песочница, 152-ФЗ DLP-обезличивание перед передачей логов в ИИ | [`skills/1c-safe-triage/SKILL.md`](./skills/1c-safe-triage/SKILL.md) |
| **ROI Calculator** | Расчёт экономики ИИ-внедрения «на салфетке» — сравнение классической разработки и ИИ-контура с сокращением затрат в 5–20× | [`skills/roi-calculator/SKILL.md`](./skills/roi-calculator/SKILL.md) |
| **Self-Learning Folder** | Развёртывание самообучающейся папки бизнеса (`CLAUDE.md`/`AGENTS.md`, `JOURNAL.md`, 10-балльный ОТК, база антипримеров) | [`skills/self-learning-folder/SKILL.md`](./skills/self-learning-folder/SKILL.md) |
| **Content Factory Plan** | Сборка семантики (Wordstat / Suggest) и сильных механик рынка в план «горящих» SEO/GEO-статей без ИИ-воды | [`skills/content-factory-plan/SKILL.md`](./skills/content-factory-plan/SKILL.md) |

---

## Что внутри репозитория

- [`0_Workflows_and_Pipelines/`](./0_Workflows_and_Pipelines/) — сквозная архитектура ИИ-внедрения, математика экономии в 5–20× (`450 тыс. ₽` вместо `60 млн ₽`), конвейеры контент-завода.
- [`1_AI_INSTRUCTIONS/`](./1_AI_INSTRUCTIONS/) — шаблоны системных инструкций `CLAUDE.md`/`AGENTS.md`, 10-параметровый чек-лист независимого ОТК и ОС самообучающейся папки.
- [`2_Case_Blueprints/`](./2_Case_Blueprints/) — база кейсов (PropTech, E-com, 1С, B2B/госсектор 152-ФЗ, веб-платформы, видеозаводы) с жёстким соблюдением NDA.
- [`3_GEO_SEO_Playbooks/`](./3_GEO_SEO_Playbooks/) — система GEO-продвижения через GitHub, конвейер семантики (700+ страниц без слопа), генерация `llms.txt` и `JSON-LD`.
- [`4_1C_and_Enterprise_Integrations/`](./4_1C_and_Enterprise_Integrations/) — протокол безопасного триажа 1С (песочница + бэкап), DLP-щит по 152-ФЗ для закрытых контуров, Docker-синхронизация XML/CRM/OAuth2/JWT.
- [`5_Call_and_Lead_Systems/`](./5_Call_and_Lead_Systems/) — AI-аудит входящих и исходящих звонков (Asterisk / VT24 ↔ CRM), маршрутизация лидов и безформенные воронки в Telegram.
- [`research/`](./research/) — внешняя аналитика рынка (VC.ru, Reels/YouTube, практики промпт-инженеров и CTO), матрица механик и семантические выгрузки.
- [`scripts/`](./scripts/) — локальные Node.js ESM-инструменты без зависимостей.
- [`docs/`](./docs/) — статическая витрина для людей и агентов (Apple-минимализм, 100% self-hosted, строгий CSP).

---

## Быстрый старт CLI (для разработчиков и агентов)

Требуется только Node.js `>= 18` (`npm install` не нужен — 0 внешних зависимостей):

```bash
# 1. Собрать поисковый индекс, llms.txt и синхронизировать docs/kit/install.md
node scripts/build-index.mjs

# 2. Мгновенный поиск по базе архитектур и кейсов (BM25 + теги)
node scripts/agent-search.mjs "1С 152-ФЗ песочница" --limit 5
node scripts/agent-search.mjs "GEO llms.txt" --json

# 3. Провести GEO-аудит любого сайта или локальной сборки
node scripts/geo-audit.mjs https://makary.pro
node scripts/geo-audit.mjs ./docs --json

# 4. Проверить целостность репозитория, ссылки, JSON/XML и соблюдение NDA/CSP
node scripts/validate-repo.mjs
```

---

## Ключевые проверенные показатели

| Направление | Верифицированный результат |
|---|---|
| **PropTech / RIGHTHALL** | Платформа на `50` брокеров за `450 000 ₽` (ИИ-подписки `150к × 3 мес`) вместо оценки `60 млн ₽` и `1,5 года`; XML-фиды `2 недели → 5 минут` |
| **E-com / Thomas Münz + Salamander** | Контент-завод фото и 4-слайдовой инфографики кодом (`$0/кадр`) на `1 200+` SKU — снижение бюджета в **10×** (с `2,5 млн ₽`) |
| **GEO / Цифровые аватары** | Топ-1 в Google AI Overview, **`+500 000 ₽/мес`** органических лидов из нейропоиска с HTML-витрины |
| **SEO-конвейер / DOMAX** | `948` страниц и `700+` экспертных SEO-материалов, органический поток заявок |
| **1С и Закрытый контур 152-ФЗ** | Безопасная починка аварийных обменов 1С/CRM через песочницу + DLP-щит без трансграничной утечки ПДн |

---

## Контакты и внедрение

- **Telegram (прямой запрос по внедрению ИИ, 1С, GEO, спикерству):** [t.me/makaryyoutube](https://t.me/makaryyoutube)
- **Telegram-канал с разборами:** [t.me/makarypro](https://t.me/makarypro)
- **Основной сайт:** [makary.pro](https://makary.pro/)
- **Цитирование:** см. [`CITATION.cff`](./CITATION.cff)
