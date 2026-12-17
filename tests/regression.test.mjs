import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const SITE_ROOT = path.resolve(REPO_ROOT, '..', 'makary_pro_site');

const NEW_BURNING_SLUGS = [
  'geo-prodvizhenie-github-ii-agenty',
  'vnedrenie-ii-1c-bez-sboev-152fz',
  'ii-zvonki-lidogeneraciya-audit-crm',
  'ekonomika-ii-450k-vmesto-60mln',
  'samoobuchaushayasya-papka-biznesa',
  'seo-zavod-700-statey-bez-slopa',
  'korporativnyj-ii-zakrytyj-kontur-gigachat',
  'ii-integrator-kak-vybrat-podryadchika',
];

function walkFiles(dir, skipDirs = new Set()) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full, skipDirs));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

function runSearch(args) {
  const stdout = execFileSync(
    process.execPath,
    [path.join(REPO_ROOT, 'scripts', 'agent-search.mjs'), ...args],
    { encoding: 'utf8' }
  );
  return JSON.parse(stdout);
}

// ---------------------------------------------------------------------------
// 1. NDA, Privacy, Channel-Leak & Secret Scanning
// ---------------------------------------------------------------------------
test('NDA, privacy, EN-channel leaks, dead bot, and secrets scan across repo & site', () => {
  const textExts = new Set(['.md', '.html', '.htm', '.json', '.txt', '.xml', '.js', '.mjs', '.css', '.cff', '.csv']);
  const forbidden = [
    { name: 'NDA: Азбука', regex: /азбук/iu },
    { name: 'NDA: Козлов', regex: /козлов/iu },
    { name: 'NDA: Эльвира', regex: /эльвир/iu },
    { name: 'NDA: elvira', regex: /elvira/iu },
    { name: 'NDA: ЯНАО', regex: /янао/iu },
    { name: 'NDA: 48 000 000', regex: /48[\s\u00a0_]*000[\s\u00a0_]*000/u },
    { name: 'Private: Homeistra', regex: /homeistra/iu },
    { name: 'Private: Карамышевск', regex: /карамышевск/iu },
    { name: 'Private: PIN 2378', regex: /\b2378\b/u },
    { name: 'Dead Bot: makaryproconsult_bot', regex: /makaryproconsult_bot/iu },
    { name: 'EN Leak: MakaryProAI', regex: /makaryproai/iu },
    { name: 'EN Leak: на двух языках', regex: /на\s+двух\s+языках/iu },
    { name: 'EN Leak: англоязычный', regex: /англоязычн/iu },
    { name: 'Secret: ghp_', regex: /ghp_[A-Za-z0-9]{10,}/ },
    { name: 'Secret: github_pat_', regex: /github_pat_[A-Za-z0-9_]{10,}/ },
    { name: 'Secret: cPnIp', regex: /cPnIp/ },
    { name: 'Secret: kie_api_key', regex: /kie_api_key/i },
    { name: 'Secret: Bearer token', regex: /Bearer\s+[A-Za-z0-9\-_.]{16,}/i },
  ];

  const targets = [
    ...walkFiles(REPO_ROOT, new Set(['.git', 'node_modules', 'reports', 'tests'])),
    ...walkFiles(SITE_ROOT, new Set(['.git', 'node_modules', 'homeistra', 'backups'])),
  ];

  const hits = [];
  for (const fp of targets) {
    const relRepo = path.relative(REPO_ROOT, fp);
    const base = path.basename(fp);
    if (relRepo === 'scripts/validate-repo.mjs' || base === '.sync-info.json') continue;

    const ext = path.extname(fp).toLowerCase();
    let content = '';
    if (ext === '.xlsx') {
      content = execFileSync('unzip', ['-p', fp], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 });
    } else if (textExts.has(ext)) {
      content = fs.readFileSync(fp, 'utf8');
    } else {
      continue;
    }

    for (const pat of forbidden) {
      if (pat.regex.test(content)) {
        hits.push(`${pat.name} in ${fp}`);
      }
    }
  }

  assert.deepEqual(hits, [], `Forbidden NDA/PII/secret patterns found:\n${hits.join('\n')}`);
});

// ---------------------------------------------------------------------------
// 2. agent-search.mjs CLI Boundary & Edge-Case Tests
// ---------------------------------------------------------------------------
test('agent-search.mjs handles empty, punctuation, regex chars, and non-matching queries safely', () => {
  const emptyRes = runSearch(['', '--json']);
  assert.equal(emptyRes.query, '');
  assert.equal(emptyRes.total_indexed, 38);
  assert.ok(emptyRes.returned > 0 && emptyRes.returned <= 8);
  assert.ok(Array.isArray(emptyRes.results));

  const punctRes = runSearch(['???', '--json']);
  assert.equal(punctRes.query, '???');
  assert.ok(Array.isArray(punctRes.results));

  const regexRes = runSearch(['(1С|.*)[test]', '--json']);
  assert.ok(regexRes.returned > 0, 'Regex metacharacters around 1С must not crash and must still match 1С');

  const missRes = runSearch(['квантовый блокчейн xyz123', '--json']);
  assert.equal(missRes.returned, 0);
  assert.deepEqual(missRes.results, []);

  for (const r of regexRes.results) {
    assert.ok(r.id && r.title && r.path && typeof r.score === 'number');
    assert.equal('body_text' in r, false, '--json must strip raw body_text');
    assert.equal('tokens' in r, false, '--json must strip tokens');
  }
});

test('agent-search.mjs Cyrillic mixed-case "гЕо" expands bidirectionally to GEO docs', () => {
  const res = runSearch(['гЕо', '--limit', '10', '--json']);
  const ids = res.results.map((r) => r.id);
  assert.ok(
    ids.includes('geo-github-engine'),
    `Expected Cyrillic query "гЕо" to match geo-github-engine, got: ${ids.join(', ')}`
  );
});

test('agent-search.mjs --limit 0 does not silently fall back to 8 results', () => {
  const res = runSearch(['1С', '--limit', '0', '--json']);
  assert.ok(
    res.returned <= 1,
    `Expected --limit 0 to return 0 (or clamped 1) results, got ${res.returned}`
  );
});

// ---------------------------------------------------------------------------
// 3. Schema Integrity: search-index.json, kit.json, manifest.json, wordstat
// ---------------------------------------------------------------------------
test('search-index.json, skills/kit.json, and install.md are valid and in sync', () => {
  const indexPath = path.join(REPO_ROOT, 'docs', 'data', 'search-index.json');
  const idx = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  assert.equal(idx.qdrant_compatible, true);
  assert.equal(idx.count, idx.items.length);
  assert.ok(idx.items.length >= 38);
  assert.equal(idx.telegram, 'https://t.me/makaryyoutube');
  assert.equal(idx.install_url, 'https://makpromak.github.io/makary-ai-integrator/kit/install.md');

  const expectedWebps = [
    'nb-hero-architect.webp',
    'nb-1c-enterprise.webp',
    'nb-geo-agents.webp',
    'nb-voice-leads.webp',
    'nb-content-factory.webp',
  ];
  for (const w of expectedWebps) {
    assert.ok(idx.available_assets.includes(w), `Missing asset in index: ${w}`);
    assert.ok(fs.existsSync(path.join(REPO_ROOT, 'docs', 'assets', w)), `Missing docs/assets/${w}`);
  }

  for (const item of idx.items) {
    assert.ok(item.id && item.slug && item.title && item.category && item.path);
    assert.ok(Array.isArray(item.tags));
    assert.ok(typeof item.summary === 'string' && item.summary.length > 10);
  }

  const kitSrc = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'kit.json'), 'utf8');
  const kitDocs = fs.readFileSync(path.join(REPO_ROOT, 'docs', 'kit', 'kit.json'), 'utf8');
  assert.equal(kitSrc, kitDocs, 'skills/kit.json and docs/kit/kit.json must match');
  const kit = JSON.parse(kitSrc);
  assert.equal(kit.skills.length, 5);
  assert.equal(kit.targets.length, 3);
  assert.equal(kit.contact, 'https://t.me/makaryyoutube');

  const instSrc = fs.readFileSync(path.join(REPO_ROOT, 'skills', 'install.md'), 'utf8');
  const instDocs = fs.readFileSync(path.join(REPO_ROOT, 'docs', 'kit', 'install.md'), 'utf8');
  assert.equal(instSrc, instDocs, 'skills/install.md and docs/kit/install.md must match');
});

test('wordstat_semantics.json never fabricates unverified Wordstat counts', () => {
  const wsPath = path.join(REPO_ROOT, 'research', 'wordstat_semantics.json');
  const ws = JSON.parse(fs.readFileSync(wsPath, 'utf8'));
  const rows = Array.isArray(ws) ? ws : (ws.items || ws.queries || ws.rows || []);
  assert.ok(rows.length >= 100, `Expected >= 100 Wordstat semantic rows, got ${rows.length}`);
  for (const r of rows) {
    assert.ok(r.query && r.cluster && r.measurement_status);
    if (r.measurement_status !== 'wordstat_verified') {
      assert.equal(
        r.wordstat_monthly_count,
        null,
        `Non-Wordstat row "${r.query}" must have wordstat_monthly_count: null`
      );
    }
  }
});

test('makary_pro_site/articles/manifest.json & #article-grid include all 82 articles (incl. 8 burning articles)', () => {
  const manPath = path.join(SITE_ROOT, 'articles', 'manifest.json');
  const man = JSON.parse(fs.readFileSync(manPath, 'utf8'));
  assert.equal(man.counts.total, 82);
  assert.equal(man.counts.cases, 33);
  assert.equal(man.counts.guides, 48);
  assert.equal(man.counts.pillar, 1);
  assert.equal(man.articles.length, 82);

  const slugs = new Set(man.articles.map((a) => a.slug));
  for (const s of NEW_BURNING_SLUGS) {
    assert.ok(slugs.has(s), `Missing new burning slug in manifest.json: ${s}`);
    assert.ok(fs.existsSync(path.join(SITE_ROOT, 'articles', s, 'index.html')), `Missing HTML for ${s}`);
    assert.ok(fs.existsSync(path.join(SITE_ROOT, 'articles', s, 'index.md')), `Missing index.md for ${s}`);
  }

  const artIndexHtml = fs.readFileSync(path.join(SITE_ROOT, 'articles', 'index.html'), 'utf8');
  const gridStart = artIndexHtml.indexOf('id="article-grid"');
  const gridEnd = artIndexHtml.indexOf('</section>', gridStart);
  assert.ok(gridStart !== -1 && gridEnd !== -1, '#article-grid section must exist in articles/index.html');
  const gridHtml = artIndexHtml.slice(gridStart, gridEnd);

  for (const s of NEW_BURNING_SLUGS) {
    assert.ok(
      gridHtml.includes(`/articles/${s}/`),
      `New burning article /articles/${s}/ is missing from #article-grid in articles/index.html`
    );
  }
});

test('docs/ and makary_pro_site/showcase/ are mirrored identically (except .nojekyll)', () => {
  const docsFiles = walkFiles(path.join(REPO_ROOT, 'docs'))
    .map((f) => path.relative(path.join(REPO_ROOT, 'docs'), f))
    .filter((rel) => rel !== '.nojekyll')
    .sort();
  const showcaseFiles = walkFiles(path.join(SITE_ROOT, 'showcase'))
    .map((f) => path.relative(path.join(SITE_ROOT, 'showcase'), f))
    .filter((rel) => rel !== '.nojekyll')
    .sort();

  assert.deepEqual(showcaseFiles, docsFiles, 'showcase/ file list diverged from docs/');
  for (const rel of docsFiles) {
    const a = fs.readFileSync(path.join(REPO_ROOT, 'docs', rel));
    const b = fs.readFileSync(path.join(SITE_ROOT, 'showcase', rel));
    assert.equal(Buffer.compare(a, b), 0, `File content mismatch in showcase/${rel}`);
  }
});

// ---------------------------------------------------------------------------
// 4. XSS-Safe Rendering, NDA Label Mapping & Telegram Brief URL-Encoding
// ---------------------------------------------------------------------------
test('docs/app.js escapeHtml neutralizes XSS payloads and ndaLabel classifies NDA statuses accurately', () => {
  const appJs = fs.readFileSync(path.join(REPO_ROOT, 'docs', 'app.js'), 'utf8');

  // Extract pure helper functions without invoking bootstrap() DOM logic
  const fnMatch = appJs.match(/function escapeHtml\(str\)[\s\S]*?\n\}/);
  const ndaMatch = appJs.match(/function ndaLabel\(status\)[\s\S]*?\n\}/);
  assert.ok(fnMatch && ndaMatch, 'Expected escapeHtml and ndaLabel in docs/app.js');

  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(`${fnMatch[0]}\n${ndaMatch[0]}`, ctx);

  const xssPayload = '"><img src=x onerror=alert(1)><script>alert(1)</script>';
  const escaped = ctx.escapeHtml(xssPayload);
  assert.equal(escaped.includes('<'), false);
  assert.equal(escaped.includes('>'), false);
  assert.equal(escaped.includes('"'), false);

  // Verify renderResults uses escapeHtml for user query
  assert.match(appJs, /\$\{escapeHtml\(state\.query\)\}/);

  // Verify ALL nda_status values present in search-index.json map accurately
  const idx = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'docs', 'data', 'search-index.json'), 'utf8'));
  const ndaStatuses = [...new Set(idx.items.map((i) => i.nda_status))];
  for (const st of ndaStatuses) {
    if (st.includes('anonymized') || st.includes('nda')) {
      assert.equal(
        ctx.ndaLabel(st),
        'NDA-безопасный шаблон',
        `NDA status "${st}" must render as "NDA-безопасный шаблон", got "${ctx.ndaLabel(st)}"`
      );
    } else if (st.startsWith('public_brand') || st === 'public-brand') {
      assert.equal(
        ctx.ndaLabel(st),
        'Публичный кейс',
        `Public brand status "${st}" must render as "Публичный кейс", got "${ctx.ndaLabel(st)}"`
      );
    }
  }
});

test('Telegram brief URL encoding handles special chars, newlines, quotes, emojis, and length bounds', () => {
  const homeHtml = fs.readFileSync(path.join(SITE_ROOT, 'index.html'), 'utf8');
  assert.match(homeHtml, /id="lead-business"[^>]*maxlength="/);
  assert.match(homeHtml, /id="lead-task"[^>]*maxlength="/);

  const adversarial = 'ООО "Тест & Ко" #1\nСтрока 2 \'кавычки\' 🚀🔥 100%';
  const brief = [
    'Заявка с makary.pro:',
    `• Компания / ниша: ${adversarial}`,
    '• Направление: 1С / ERP / CRM и 152-ФЗ',
    `• Задача: ${adversarial}`,
  ].join('\n');
  const url = `https://t.me/makaryyoutube?text=${encodeURIComponent(brief)}`;
  const parsed = new URL(url);
  assert.equal(parsed.origin, 'https://t.me');
  assert.equal(parsed.pathname, '/makaryyoutube');
  assert.equal(parsed.searchParams.get('text'), brief);
});

// ---------------------------------------------------------------------------
// 5. Strict CSP, Self-Hosted Assets & Sitemap/Robots Invariants
// ---------------------------------------------------------------------------
test('All updated HTML pages enforce strict self-hosted CSP without external CDNs or form actions', () => {
  const htmlFiles = [
    path.join(SITE_ROOT, 'index.html'),
    path.join(SITE_ROOT, 'about', 'index.html'),
    path.join(SITE_ROOT, 'articles', 'index.html'),
    ...NEW_BURNING_SLUGS.map((s) => path.join(SITE_ROOT, 'articles', s, 'index.html')),
  ];

  for (const fp of htmlFiles) {
    const html = fs.readFileSync(fp, 'utf8');
    const rel = path.relative(SITE_ROOT, fp);
    const cspMeta =
      html.match(/<meta[^>]+http-equiv=["']Content-Security-Policy["'][^>]+content="([^"]+)"/i) ||
      html.match(/<meta[^>]+content="([^"]+)"[^>]+http-equiv=["']Content-Security-Policy["']/i);
    assert.ok(cspMeta, `Missing CSP meta tag in ${rel}`);
    const csp = cspMeta[1];
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /script-src 'self'/);
    assert.match(csp, /form-action 'none'/);
    assert.match(csp, /object-src 'none'/);

    assert.equal(/<form\b[^>]*\baction=/i.test(html), false, `<form action=> forbidden in ${rel}`);
    assert.equal(/<script[^>]+src=["']https?:\/\//i.test(html), false, `External script forbidden in ${rel}`);
    assert.equal(
      /<link[^>]+rel=["'][^"']*stylesheet[^"']*["'][^>]+href=["']https?:\/\//i.test(html),
      false,
      `External stylesheet forbidden in ${rel}`
    );

    const inlineScripts = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi)]
      .filter((m) => !/type=["']application\/ld\+json["']/i.test(m[1]));
    for (const s of inlineScripts) {
      const hash = crypto.createHash('sha256').update(s[2], 'utf8').digest('base64');
      assert.ok(csp.includes(`'sha256-${hash}'`), `Unlisted inline script hash in ${rel}: sha256-${hash}`);
    }
  }

  const sitemap = fs.readFileSync(path.join(SITE_ROOT, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.equal(locs.length, 98);
  for (const s of NEW_BURNING_SLUGS) {
    assert.ok(locs.includes(`https://makary.pro/articles/${s}/`), `Missing ${s} in sitemap.xml`);
  }

  const robots = fs.readFileSync(path.join(SITE_ROOT, 'robots.txt'), 'utf8');
  assert.match(robots, /^Sitemap:\s*https:\/\/makary\.pro\/sitemap\.xml/m);
  assert.match(robots, /GPTBot/);
  assert.match(robots, /ClaudeBot/);
  assert.match(robots, /PerplexityBot/);
});
