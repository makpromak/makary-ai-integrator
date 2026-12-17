#!/usr/bin/env node
/**
 * agent-search.mjs
 * Zero-dependency CLI BM25-weighted search across docs/data/search-index.json
 * Usage: node scripts/agent-search.mjs "1С 152-ФЗ" [--limit 5] [--category "..."] [--json]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const INDEX_PATH = path.resolve(__dirname, '..', 'docs', 'data', 'search-index.json');

const SYNONYM_GROUPS = [
  ['1c', '1с'],
  ['фз', 'fz', '152-fz', '152-фз', '152', 'dlp'],
  ['crm', 'срм', 'amocrm', 'bitrix'],
  ['seo', 'сео', 'wordstat', 'вордстат'],
  ['geo', 'гео', 'llms', 'ai', 'нейропоиск'],
  ['звонки', 'звонок', 'call', 'asterisk', 'vt24', 'voice'],
  ['roi', 'рои', 'экономика', '450', 'бюджет', 'окупаемость'],
];

const SYNONYMS = {};
for (const group of SYNONYM_GROUPS) {
  for (const term of group) {
    SYNONYMS[term] = group;
  }
}

function tokenize(text) {
  const base = (text || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .match(/[\p{L}\p{N}_-]{2,}/gu) || [];
  return base;
}

function expandQuery(tokens) {
  const out = new Set(tokens);
  for (const t of tokens) {
    if (SYNONYMS[t]) {
      for (const s of SYNONYMS[t]) out.add(s);
    }
  }
  return [...out];
}

function parseArgs(argv) {
  const opts = { queryParts: [], limit: 8, category: '', json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') opts.json = true;
    else if (a === '--limit' && argv[i + 1] !== undefined) {
      const parsed = Number.parseInt(argv[++i], 10);
      opts.limit = Number.isNaN(parsed) ? 8 : Math.max(0, parsed);
    }
    else if (a === '--category' && argv[i + 1]) opts.category = argv[++i];
    else if (!a.startsWith('--')) opts.queryParts.push(a);
  }
  opts.query = opts.queryParts.join(' ').trim();
  return opts;
}

function scoreField(fieldText, qTokens, weight) {
  if (!fieldText) return 0;
  const hay = fieldText.toLowerCase().replace(/ё/g, 'е');
  let score = 0;
  for (const qt of qTokens) {
    if (hay.includes(qt)) {
      // Exact word or prefix boost
      const exactRegex = new RegExp(`(^|[^\\p{L}\\p{N}])${qt.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'iu');
      score += exactRegex.test(hay) ? weight * 1.4 : weight;
    }
  }
  return score;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(INDEX_PATH)) {
    console.error(`Search index not found at ${INDEX_PATH}. Run: node scripts/build-index.mjs`);
    process.exit(1);
  }
  const index = JSON.parse(fs.readFileSync(INDEX_PATH, 'utf8'));
  let items = index.items || [];

  if (opts.category) {
    const catNeedle = opts.category.toLowerCase();
    items = items.filter((it) => (it.category || '').toLowerCase().includes(catNeedle));
  }

  const rawTokens = tokenize(opts.query);
  const qTokens = expandQuery(rawTokens);

  let ranked;
  if (qTokens.length === 0) {
    ranked = items.slice(0, opts.limit).map((it) => ({ ...it, score: 1 }));
  } else {
    const N = Math.max(1, items.length);
    const df = {};
    for (const qt of qTokens) {
      df[qt] = items.filter((it) => {
        const hay = `${it.title} ${(it.tags || []).join(' ')} ${it.summary} ${it.body_text}`.toLowerCase().replace(/ё/g, 'е');
        return hay.includes(qt);
      }).length;
    }

    ranked = items
      .map((it) => {
        let s = 0;
        s += scoreField(it.title, rawTokens, 4.5);
        s += scoreField(it.title, qTokens, 2.5);
        s += scoreField((it.tags || []).join(' '), qTokens, 3.4);
        s += scoreField(it.category, qTokens, 2.2);
        s += scoreField(it.summary, qTokens, 2.4);
        s += scoreField((it.sections || []).join(' '), qTokens, 1.8);
        s += scoreField(it.roi, qTokens, 1.6);
        s += scoreField(it.body_text, qTokens, 1.0);

        // BM25-like IDF boost for rare matching terms
        for (const qt of qTokens) {
          if (df[qt] > 0) {
            const hay = `${it.title} ${it.summary} ${it.body_text}`.toLowerCase().replace(/ё/g, 'е');
            if (hay.includes(qt)) {
              const idf = Math.log(1 + (N - df[qt] + 0.5) / (df[qt] + 0.5));
              s += idf * 1.5;
            }
          }
        }
        return { ...it, score: Number(s.toFixed(2)) };
      })
      .filter((it) => it.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, opts.limit);
  }

  if (opts.json) {
    console.log(JSON.stringify({
      query: opts.query,
      total_indexed: items.length,
      returned: ranked.length,
      results: ranked.map(({ body_text, tokens, ...rest }) => rest),
    }, null, 2));
    return;
  }

  console.log(`\nQuery: "${opts.query || '*'}" — ${ranked.length} of ${items.length} results\n`);
  if (ranked.length === 0) {
    console.log('No exact matches. Try broader terms like "1С", "GEO", "ROI", "звонки", "Docker".');
    return;
  }
  for (const [i, r] of ranked.entries()) {
    console.log(`${i + 1}. [${r.score}] ${r.title}`);
    console.log(`   Category: ${r.category} | File: ${r.path}`);
    if (r.roi) console.log(`   ROI/Impact: ${r.roi}`);
    console.log(`   Summary: ${r.summary}`);
    console.log('');
  }
}

main();
