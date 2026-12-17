#!/usr/bin/env node
/**
 * validate-repo.mjs
 * Deterministic integrity, link, JSON/XML, NDA/privacy/EN-leak, and strict CSP validator.
 * Usage:
 *   node scripts/validate-repo.mjs [--site-dir /path/to/makary_pro_site] [--json]
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const JSON_OUT = args.includes('--json');
const siteDirIdx = args.indexOf('--site-dir');
const SITE_DIR = siteDirIdx !== -1 && args[siteDirIdx + 1]
  ? path.resolve(args[siteDirIdx + 1])
  : null;

const FORBIDDEN_PATTERNS = [
  { name: 'NDA: Азбука Севера', regex: /азбук[аиеу]\s+севера/iu },
  { name: 'NDA: Козлов Д.', regex: /козлов\s+д/iu },
  { name: 'NDA: Эльвира', regex: /эльвир[аыеу]/iu },
  { name: 'NDA: elvira.makary.pro', regex: /elvira\.makary\.pro/iu },
  { name: 'NDA: 48 000 000', regex: /48[\s\u00a0]*000[\s\u00a0]*000/u },
  { name: 'Private: Homeistra', regex: /homeistra/iu },
  { name: 'Private: Карамышевская', regex: /карамышевск/iu },
  { name: 'Private: PIN 2378', regex: /\b2378\b/u },
  { name: 'Dead Bot: makaryproconsult_bot', regex: /makaryproconsult_bot/iu },
  { name: 'EN Leak: MakaryProAI', regex: /makaryproai/iu },
  { name: 'EN Leak: на двух языках', regex: /на\s+двух\s+языках/iu },
  { name: 'EN Leak: англоязычный канал', regex: /англоязычн/iu },
];

// Preserved live VPS directories excluded from selective local sync (SPEC §8.2)
const EXCLUDED_LIVE_PREFIXES = [
  '/guides',
  '/8potok',
  '/avatars',
  '/avatarstop',
  '/iizi',
  '/videoii',
  '/perezaliv',
  '/uslugi',
  '/homeistra',
  '/telematika',
  '/privacy',
  '/contract',
  '/ad-media',
  '/assets/voyage-night',
  '/assets/performance',
  '/articles/academy.css',
  '/articles/journal.js',
  '/articles/academy.js',
  '/articles/editorial-refinement.js',
  '/articles/assets',
];

const TEXT_EXTS = new Set(['.md', '.html', '.htm', '.json', '.txt', '.xml', '.js', '.css', '.cff']);

const errors = [];
const warnings = [];
const stats = {
  json_checked: 0,
  jsonld_checked: 0,
  html_links_checked: 0,
  files_scanned_nda: 0,
  csp_pages_checked: 0,
};

function walkFiles(dir, skipDirs = new Set()) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, skipDirs));
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function checkJsonFile(filePath, label) {
  if (!fs.existsSync(filePath)) {
    errors.push(`Missing required JSON file: ${label} (${filePath})`);
    return null;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    stats.json_checked++;
    return parsed;
  } catch (e) {
    errors.push(`Invalid JSON in ${label}: ${e.message}`);
    return null;
  }
}

function checkXmlSitemap(filePath, label) {
  if (!fs.existsSync(filePath)) {
    errors.push(`Missing sitemap.xml: ${label}`);
    return;
  }
  const xml = fs.readFileSync(filePath, 'utf8');
  if (!/<urlset[\s>]/i.test(xml) || !/<\/urlset>/i.test(xml)) {
    errors.push(`Malformed sitemap.xml (${label}): missing <urlset> root`);
    return;
  }
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/gi)].map((m) => m[1].trim());
  if (locs.length === 0) {
    errors.push(`Empty sitemap.xml (${label}): no <loc> entries`);
  }
  for (const u of locs) {
    if (!/^https?:\/\//i.test(u)) {
      errors.push(`Invalid <loc> URL in ${label}: ${u}`);
    }
  }
}

function checkRobotsTxt(filePath, label) {
  if (!fs.existsSync(filePath)) {
    errors.push(`Missing robots.txt: ${label}`);
    return;
  }
  const txt = fs.readFileSync(filePath, 'utf8');
  if (!/^Sitemap:\s*https?:\/\//im.test(txt)) {
    errors.push(`Missing Sitemap: directive in ${label}`);
  }
}

function isExcludedLiveRoute(href) {
  const clean = href.split('#')[0].split('?')[0];
  return EXCLUDED_LIVE_PREFIXES.some((prefix) => clean === prefix || clean.startsWith(prefix + '/') || clean.startsWith(prefix));
}

function checkHtmlLinksAndJsonLd(htmlPath, rootDir, isSiteDir = false) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const dir = path.dirname(htmlPath);

  // 1. JSON-LD
  const ldBlocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const m of ldBlocks) {
    try {
      JSON.parse(m[1].trim());
      stats.jsonld_checked++;
    } catch (e) {
      errors.push(`Invalid JSON-LD in ${path.relative(rootDir, htmlPath)}: ${e.message}`);
    }
  }

  // 2. Internal links (href / src)
  const attrRegex = /\b(?:href|src)=["']([^"']+)["']/gi;
  for (const m of html.matchAll(attrRegex)) {
    const raw = m[1].trim();
    if (!raw || raw.startsWith('#') || raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('mailto:') || raw.startsWith('tel:') || raw.startsWith('data:') || raw.startsWith('javascript:')) {
      continue;
    }
    const clean = raw.split('#')[0].split('?')[0];
    if (!clean) continue;

    if (isSiteDir && clean.startsWith('/')) {
      if (isExcludedLiveRoute(clean)) continue;
      if (path.relative(rootDir, htmlPath) === '404.html' && (clean.startsWith('/css/') || clean.startsWith('/react-assets/'))) {
        continue;
      }
      // For /articles/<slug>/ in selective sync, check if it's an old preserved article (not synced locally)
      if (clean.startsWith('/articles/') && !fs.existsSync(path.join(rootDir, clean.replace(/^\//, '')))) {
        // Only enforce if it's one of the 8 new burning articles or articles/index.html/manifest.json
        if (clean === '/articles/index.html' || clean === '/articles/manifest.json') {
          errors.push(`Broken internal link in ${path.relative(rootDir, htmlPath)}: ${raw}`);
        }
        continue;
      }
    }

    let resolved;
    if (clean.startsWith('/')) {
      resolved = path.join(rootDir, clean.slice(1));
    } else {
      resolved = path.resolve(dir, clean);
    }

    stats.html_links_checked++;
    const existsAsFile = fs.existsSync(resolved) && fs.statSync(resolved).isFile();
    const existsAsDirIndex = fs.existsSync(resolved) && fs.statSync(resolved).isDirectory() && fs.existsSync(path.join(resolved, 'index.html'));
    const existsCleanIndex = fs.existsSync(resolved + '.html') || fs.existsSync(path.join(resolved, 'index.html'));

    // Note: Wave 1 docs/ may reference ./assets/nb-*.webp before Wave 2 copies NB assets
    if (!existsAsFile && !existsAsDirIndex && !existsCleanIndex) {
      if (!isSiteDir && /^\.?\/?assets\/nb-.*\.webp$/i.test(clean)) {
        warnings.push(`Optional NB asset not yet synced into docs/assets/: ${clean} (expected after Wave 2 build-index)`);
      } else {
        errors.push(`Broken relative link in ${path.relative(rootDir, htmlPath)}: ${raw}`);
      }
    }
  }
}

function checkStrictCsp(htmlPath, rootDir) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  stats.csp_pages_checked++;
  const rel = path.relative(rootDir, htmlPath);

  // External script src
  for (const m of html.matchAll(/<script[^>]+src=["'](https?:\/\/[^"']+)["']/gi)) {
    errors.push(`CSP violation (external script) in ${rel}: ${m[1]}`);
  }
  // External stylesheet or font link
  for (const m of html.matchAll(/<link[^>]+href=["'](https?:\/\/[^"']+)["'][^>]*>/gi)) {
    const tag = m[0];
    if (/rel=["'][^"']*stylesheet/i.test(tag) || /fonts\.googleapis|fonts\.gstatic|cdn\.|unpkg\.com|jsdelivr/i.test(m[1])) {
      errors.push(`CSP violation (external stylesheet/CDN) in ${rel}: ${m[1]}`);
    }
  }
  // Form action
  if (/<form\b[^>]*\baction=/i.test(html)) {
    errors.push(`CSP violation (<form action=> forbidden by form-action 'none') in ${rel}`);
  }

  // Inline script SHA-256 check if CSP meta has sha256-
  const cspMeta = html.match(/<meta[^>]+http-equiv=["']Content-Security-Policy["'][^>]+content=["']([^"']+)["']/i);
  if (cspMeta) {
    const cspVal = cspMeta[1];
    const inlineScripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
      .filter((m) => !/type=["']application\/ld\+json["']/i.test(m[0]));
    for (const s of inlineScripts) {
      const hash = crypto.createHash('sha256').update(s[1], 'utf8').digest('base64');
      if (!cspVal.includes(`'sha256-${hash}'`)) {
        errors.push(`CSP inline script hash mismatch in ${rel}: expected 'sha256-${hash}'`);
      }
    }
  }
}

function scanNdaAndHygiene(files, baseLabel, skipDirNames = new Set()) {
  for (const f of files) {
    const ext = path.extname(f).toLowerCase();
    if (!TEXT_EXTS.has(ext)) continue;
    const rel = path.relative(ROOT, f);
    if (rel === 'scripts/validate-repo.mjs') continue; // Contains pattern definitions
    if (path.basename(f) === '.sync-info.json') continue; // Local VPS sync metadata, never deployed
    const parts = f.split(path.sep);
    if (parts.some((p) => skipDirNames.has(p))) continue;

    const content = fs.readFileSync(f, 'utf8');
    stats.files_scanned_nda++;
    for (const pat of FORBIDDEN_PATTERNS) {
      if (pat.regex.test(content)) {
        errors.push(`Forbidden pattern (${pat.name}) in ${baseLabel}:${f}`);
      }
    }
  }
}

function main() {
  // 1. Validate core repo JSONs
  checkJsonFile(path.join(ROOT, 'skills', 'kit.json'), 'skills/kit.json');
  checkJsonFile(path.join(ROOT, 'docs', 'data', 'search-index.json'), 'docs/data/search-index.json');

  // 2. Validate docs/ HTML links, JSON-LD, CSP
  const docsDir = path.join(ROOT, 'docs');
  const docsHtmls = walkFiles(docsDir).filter((f) => f.endsWith('.html'));
  for (const h of docsHtmls) {
    checkHtmlLinksAndJsonLd(h, docsDir, false);
    checkStrictCsp(h, docsDir);
  }

  // 3. Scan repo files for NDA / privacy / dead-bot / EN leaks
  const repoFiles = walkFiles(ROOT, new Set(['.git', 'node_modules', 'reports']));
  scanNdaAndHygiene(repoFiles, 'repo');

  // 4. Optional --site-dir checks
  if (SITE_DIR) {
    if (!fs.existsSync(SITE_DIR)) {
      errors.push(`--site-dir does not exist: ${SITE_DIR}`);
    } else {
      const manifest = checkJsonFile(path.join(SITE_DIR, 'articles', 'manifest.json'), 'site/articles/manifest.json');
      const manifestTotal = manifest?.counts?.total ?? manifest?.total;
      if (manifest && typeof manifestTotal === 'number' && manifestTotal < 82) {
        errors.push(`articles/manifest.json counts.total (${manifestTotal}) is lower than expected 82`);
      }

      const articlesIndexPath = path.join(SITE_DIR, 'articles', 'index.html');
      if (fs.existsSync(articlesIndexPath)) {
        const artHtml = fs.readFileSync(articlesIndexPath, 'utf8');
        const gridStart = artHtml.indexOf('id="article-grid"');
        const gridEnd = artHtml.indexOf('</section>', gridStart);
        if (gridStart === -1 || gridEnd === -1) {
          errors.push('site/articles/index.html missing #article-grid section');
        } else {
          const gridHtml = artHtml.slice(gridStart, gridEnd);
          const cardCount = (gridHtml.match(/<article\b[^>]*class=["'][^"']*article-card/gi) || []).length;
          if (cardCount < 81) {
            errors.push(`site/articles/index.html #article-grid has ${cardCount} article cards, expected >= 81`);
          }
          const requiredSlugs = [
            'geo-prodvizhenie-github-ii-agenty',
            'vnedrenie-ii-1c-bez-sboev-152fz',
            'ii-zvonki-lidogeneraciya-audit-crm',
            'ekonomika-ii-450k-vmesto-60mln',
            'samoobuchaushayasya-papka-biznesa',
            'seo-zavod-700-statey-bez-slopa',
            'korporativnyj-ii-zakrytyj-kontur-gigachat',
            'ii-integrator-kak-vybrat-podryadchika',
          ];
          for (const slug of requiredSlugs) {
            if (!gridHtml.includes(`/articles/${slug}/`)) {
              errors.push(`site/articles/index.html #article-grid missing link to /articles/${slug}/`);
            }
          }
        }
      }
      checkXmlSitemap(path.join(SITE_DIR, 'sitemap.xml'), 'site/sitemap.xml');
      checkRobotsTxt(path.join(SITE_DIR, 'robots.txt'), 'site/robots.txt');

      const siteFiles = walkFiles(SITE_DIR, new Set(['.git', 'node_modules', 'homeistra', 'backups']));
      for (const f of siteFiles) {
        if (f.endsWith('.html')) {
          checkHtmlLinksAndJsonLd(f, SITE_DIR, true);
          checkStrictCsp(f, SITE_DIR);
        }
      }
      scanNdaAndHygiene(siteFiles, 'site', new Set(['homeistra', 'backups']));
    }
  }

  const report = {
    status: errors.length === 0 ? 'PASS' : 'FAIL',
    errors_count: errors.length,
    warnings_count: warnings.length,
    stats,
    errors,
    warnings,
  };

  if (JSON_OUT) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`\nRepo Validation: ${report.status}`);
    console.log(`Checked: ${stats.json_checked} JSON, ${stats.jsonld_checked} JSON-LD, ${stats.html_links_checked} links, ${stats.csp_pages_checked} CSP pages, ${stats.files_scanned_nda} files for NDA/hygiene.`);
    if (warnings.length > 0) {
      console.log('\nWarnings:');
      warnings.forEach((w) => console.log(`  [WARN] ${w}`));
    }
    if (errors.length > 0) {
      console.log('\nErrors:');
      errors.forEach((e) => console.log(`  [FAIL] ${e}`));
    } else {
      console.log('All validation checks passed with 0 errors.\n');
    }
  }

  process.exit(errors.length === 0 ? 0 : 1);
}

main();
