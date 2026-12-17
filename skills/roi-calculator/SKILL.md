---
name: roi-calculator
description: Calculates realistic "on-a-napkin" ROI and unit economics for business AI integration, comparing classic custom software / manual labor against an AI-augmented architecture (5x-20x cost and timeline compression).
---

# ROI Calculator Skill ("Math on a Napkin")

Use this skill when a founder, CEO, or CTO asks whether AI integration makes financial sense for their business process, or wants a clear before/after budget comparison.

## Required Inputs (Ask Briefly if Missing)

1. Target process (1C/CRM sync, web platform/catalog, content/photo/video factory, call-center audit & leadgen, SEO/GEO articles).
2. Current monthly cost (team hours × loaded hourly rate + contractors + lost leads).
3. Classic IT quote (if any) in rubles and months.

## Calculation Rules

1. **Compute Baseline Annual Cost:** `(monthly_labor + monthly_contractors + estimated_leakage) × 12`.
2. **Estimate AI-Integrated Architecture Cost:**
   - Setup & deterministic glue code (scripts, Docker, webhooks, DLP/152-FZ layer).
   - Monthly AI subscriptions / API tokens + maintenance buffer (`+20%`).
3. **Output a Clean Comparison Table:**
   - Columns: `Метрика | Классический путь | ИИ-контур | Выигрыш`.
   - Show: launch time, 3-month / 12-month TCO, payback period in weeks, and **exact conservative assumptions** (never invent guaranteed revenue multipliers without stating assumptions).
4. **Stop-Rule:** If payback > 6 months or process volume is too small (`< 30–50` ops/month), recommend a simple deterministic script or checklist instead of over-engineered AI.
