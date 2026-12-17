---
name: 1c-safe-triage
description: Safe engineering protocol for diagnosing 1C Enterprise (1С:Предприятие), CommerceML/REST exchanges, and CRM sync failures using AI without touching live production databases or leaking PII under 152-FZ.
---

# 1C Safe Triage Skill

Use this skill when diagnosing broken 1C exchanges (`1С ↔ Сайт ↔ CRM ↔ Платежи`), planning 1C automation with AI, or auditing 1C logs/BSL code.

## Non-Negotiable Safety Gates

1. **STOP on Direct Production Access:** Never suggest running experimental AI-generated code, SQL queries, or batch updates directly against a live production 1C database.
2. **Gate 0 — Backup & Sandbox:** Verify a fresh `.dt` or SQL snapshot exists AND has been restored into an isolated sandbox before touching configurations (`.cf`/`.cfe`) or external processors (`.epf`).
3. **Gate 1 — 152-FZ DLP Anonymization:** Before pasting XML/CommerceML logs, ЖР (Журнал регистрации), or error traces into any external LLM:
   - Strip or tokenize INN/KPP, full names (ФИО), phone numbers, emails, bank details, contract prices, margins, and stock volumes.
   - Keep only schema structure, GUID patterns, error codes, and BSL module logic.

## Diagnostic Sequence

1. **Classify Failure Mode:**
   - Scheduled job (`Регламентное задание`) silent hang or lock timeout.
   - CommerceML 2.x schema mismatch / encoding / missing GUID mapping.
   - HTTP-service / REST webhook timeout, OAuth 2.0 refresh race, or duplicate payload without idempotency key.
2. **Build Minimal Reproduction in Sandbox:** Reproduce on 3–5 anonymized synthetic items/orders.
3. **Implement Idempotent Fix + Telegram Alerting:** Add retry queue, dead-letter logging, and silent-failure alert.
4. **Release Window & 14-Day Watch:** Deploy in off-peak hours with `<5 min` rollback checklist.
