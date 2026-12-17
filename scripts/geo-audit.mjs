#!/usr/bin/env node
/**
 * geo-audit.mjs
 * Zero-dependency GEO (Generative Engine Optimization) Site Auditor
 * Usage:
 *   node scripts/geo-audit.mjs https://makary.pro [--json]
 *   node scripts/geo-audit.mjs ./docs [--json]
 */

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const JSON_OUT = args.includes('--json');
const target = args.find((a) => !a.startsWith('--'));

if (!target) {
  console.error('Usage: node scripts/geo-audit.mjs <https://url | local-dir> [--json]');
  process.exit(1);
}

async function fetchText(url, headers = {}) {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Makary-GEO-Auditor/1.0', ...headers },
      signal: AbortSignal.timeout(10000),
      redirect: 'follow',
    });
    const text = await res.text();
    return { ok: res.ok, status: res.status, contentType: res.headers.get('content-type') || '', text };
  } catch (err) {
    return { ok: false, status: 0, contentType: '', text: '', error: err.message };
  }
}

function analyzeHtml(html) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : '';
  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([\s\S]*?)["']/i)
    || html.match(/<meta[^>]+content=["']([\s\S]*?)["'][^>]+name=["']description["']/i);
  const description = descMatch ? descMatch[1].trim() : '';
  const h1Count = (html.match(/<h1[\s>]/gi) || []).length;
  const h2Count = (html.match(/<h2[\s>]/gi) || []).length;

  const ldScripts = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  let validJsonLdCount = 0;
  const jsonLdTypes = [];
  for (const m of ldScripts) {
    try {
      const parsed = JSON.parse(m[1].trim());
      validJsonLdCount++;
      if (parsed['@type']) jsonLdTypes.push(parsed['@type']);
      if (Array.isArray(parsed['@graph'])) {
        for (const node of parsed['@graph']) {
          if (node['@type']) jsonLdTypes.push(node['@type']);
        }
      }
    } catch {
      // invalid JSON-LD ignored
    }
  }
  return { title, description, h1Count, h2Count, validJsonLdCount, jsonLdTypes: [...new Set(jsonLdTypes)] };
}

function analyzeRobots(robotsTxt) {
  if (!robotsTxt) return { hasSitemap: false, blockedBots: [] };
  const hasSitemap = /^Sitemap:\s*https?:\/\//im.test(robotsTxt);
  const blockedBots = [];
  const aiBots = ['GPTBot', 'OAI-SearchBot', 'ClaudeBot', 'PerplexityBot', 'Google-Extended'];
  const blocks = robotsTxt.split(/User-agent:/i).slice(1);
  for (const b of blocks) {
    const lines = b.split(/\r?\n/).map((l) => l.trim());
    const ua = lines[0] || '';
    const disallowsAll = lines.some((l) => /^Disallow:\s*\/\s*$/i.test(l));
    if (disallowsAll) {
      for (const bot of aiBots) {
        if (ua.toLowerCase() === bot.toLowerCase() || ua === '*') blockedBots.push(bot);
      }
    }
  }
  return { hasSitemap, blockedBots: [...new Set(blockedBots)] };
}

async function auditUrl(rawUrl) {
  const base = rawUrl.replace(/\/+$/, '');
  const [homeRes, mdRes, llmsRes, llmsFullRes, robotsRes, sitemapRes] = await Promise.all([
    fetchText(`${base}/`),
    fetchText(`${base}/`, { Accept: 'text/markdown' }),
    fetchText(`${base}/llms.txt`),
    fetchText(`${base}/llms-full.txt`),
    fetchText(`${base}/robots.txt`),
    fetchText(`${base}/sitemap.xml`),
  ]);

  const htmlStats = homeRes.ok ? analyzeHtml(homeRes.text) : { title: '', description: '', h1Count: 0, h2Count: 0, validJsonLdCount: 0, jsonLdTypes: [] };
  const robotsStats = robotsRes.ok ? analyzeRobots(robotsRes.text) : { hasSitemap: false, blockedBots: [] };
  const hasMarkdownNegotiation = mdRes.ok && (
    mdRes.contentType.includes('text/markdown') ||
    (!mdRes.text.trim().startsWith('<!DOCTYPE') && mdRes.text.includes('# '))
  );
  const sitemapValid = sitemapRes.ok && /<urlset|<sitemapindex/i.test(sitemapRes.text) && /<loc>/i.test(sitemapRes.text);
  const sitemapUrlCount = (sitemapRes.text.match(/<loc>/gi) || []).length;

  return scoreChecks({
    target: base,
    mode: 'url',
    homeOk: homeRes.ok,
    homeStatus: homeRes.status,
    llmsOk: llmsRes.ok && llmsRes.text.trim().length > 40,
    llmsFullOk: llmsFullRes.ok && llmsFullRes.text.trim().length > 100,
    robotsOk: robotsRes.ok,
    robotsStats,
    sitemapValid,
    sitemapUrlCount,
    htmlStats,
    hasMarkdownNegotiation,
    hasGithubOrSearchIndex: /github\.com|search-index\.json/i.test(homeRes.text + llmsRes.text),
  });
}

function auditLocalDir(dir) {
  const abs = path.resolve(dir);
  if (!fs.existsSync(abs)) {
    throw new Error(`Directory not found: ${abs}`);
  }
  const readIf = (rel) => {
    const p = path.join(abs, rel);
    return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  };

  const indexHtml = readIf('index.html');
  const llms = readIf('llms.txt');
  const llmsFull = readIf('llms-full.txt');
  const robots = readIf('robots.txt');
  const sitemap = readIf('sitemap.xml');
  const homeMd = readIf('home.md') || readIf('kit/install.md');
  const searchIdx = readIf('data/search-index.json');

  const htmlStats = indexHtml ? analyzeHtml(indexHtml) : { title: '', description: '', h1Count: 0, h2Count: 0, validJsonLdCount: 0, jsonLdTypes: [] };
  const robotsStats = robots ? analyzeRobots(robots) : { hasSitemap: false, blockedBots: [] };
  const sitemapValid = Boolean(sitemap && /<urlset|<sitemapindex/i.test(sitemap) && /<loc>/i.test(sitemap));
  const sitemapUrlCount = (sitemap.match(/<loc>/gi) || []).length;

  return scoreChecks({
    target: abs,
    mode: 'local-dir',
    homeOk: Boolean(indexHtml),
    homeStatus: indexHtml ? 200 : 404,
    llmsOk: llms.trim().length > 40,
    llmsFullOk: llmsFull.trim().length > 100,
    robotsOk: Boolean(robots),
    robotsStats,
    sitemapValid,
    sitemapUrlCount,
    htmlStats,
    hasMarkdownNegotiation: Boolean(homeMd) || Boolean(searchIdx),
    hasGithubOrSearchIndex: Boolean(searchIdx) || /github\.com/i.test(indexHtml + llms),
  });
}

function scoreChecks(ctx) {
  const checks = [
    {
      id: 'llms_txt',
      label: 'llms.txt / llms-full.txt',
      max: 20,
      score: ctx.llmsOk ? (ctx.llmsFullOk ? 20 : 16) : 0,
      passed: ctx.llmsOk,
      detail: ctx.llmsOk
        ? (ctx.llmsFullOk ? 'Both llms.txt and llms-full.txt detected' : 'llms.txt detected (add llms-full.txt for full context)')
        : 'Missing /llms.txt',
    },
    {
      id: 'robots_txt',
      label: 'robots.txt & AI crawlers',
      max: 15,
      score: ctx.robotsOk && ctx.robotsStats.blockedBots.length === 0
        ? (ctx.robotsStats.hasSitemap ? 15 : 10)
        : (ctx.mode === 'local-dir' && !ctx.robotsOk ? 10 : 0),
      passed: ctx.robotsStats.blockedBots.length === 0 && (ctx.robotsOk || ctx.mode === 'local-dir'),
      detail: ctx.robotsOk
        ? `Sitemap directive: ${ctx.robotsStats.hasSitemap ? 'yes' : 'no'}, blocked AI bots: ${ctx.robotsStats.blockedBots.length}`
        : (ctx.mode === 'local-dir' ? 'Local showcase dir (robots.txt inherited at root domain)' : 'Missing /robots.txt'),
    },
    {
      id: 'sitemap_xml',
      label: 'sitemap.xml coverage',
      max: 15,
      score: ctx.sitemapValid ? 15 : (ctx.mode === 'local-dir' ? 10 : 0),
      passed: ctx.sitemapValid || ctx.mode === 'local-dir',
      detail: ctx.sitemapValid ? `Valid XML with ${ctx.sitemapUrlCount} URLs` : (ctx.mode === 'local-dir' ? 'Managed at root domain sitemap' : 'Missing or invalid /sitemap.xml'),
    },
    {
      id: 'json_ld',
      label: 'Structured Data (JSON-LD)',
      max: 20,
      score: ctx.htmlStats.validJsonLdCount > 0 ? 20 : 0,
      passed: ctx.htmlStats.validJsonLdCount > 0,
      detail: ctx.htmlStats.validJsonLdCount > 0
        ? `${ctx.htmlStats.validJsonLdCount} valid JSON-LD block(s): ${ctx.htmlStats.jsonLdTypes.join(', ') || 'Schema.org'}`
        : 'No valid JSON-LD structured data found',
    },
    {
      id: 'machine_readable',
      label: 'Markdown / Search Index for Agents',
      max: 15,
      score: ctx.hasMarkdownNegotiation ? 15 : 0,
      passed: ctx.hasMarkdownNegotiation,
      detail: ctx.hasMarkdownNegotiation
        ? 'Markdown endpoint / search-index.json accessible for agents'
        : 'No Accept: text/markdown or JSON search index found',
    },
    {
      id: 'semantic_html',
      label: 'Semantic HTML (title, meta, H1/H2)',
      max: 10,
      score: (ctx.htmlStats.title ? 3 : 0) + (ctx.htmlStats.description ? 3 : 0) + (ctx.htmlStats.h1Count === 1 ? 2 : 0) + (ctx.htmlStats.h2Count >= 2 ? 2 : 0),
      passed: Boolean(ctx.htmlStats.title && ctx.htmlStats.description && ctx.htmlStats.h1Count === 1),
      detail: `title=${Boolean(ctx.htmlStats.title)}, meta_desc=${Boolean(ctx.htmlStats.description)}, h1=${ctx.htmlStats.h1Count}, h2=${ctx.htmlStats.h2Count}`,
    },
    {
      id: 'open_knowledge',
      label: 'GitHub / Machine Corroboration',
      max: 5,
      score: ctx.hasGithubOrSearchIndex ? 5 : 0,
      passed: ctx.hasGithubOrSearchIndex,
      detail: ctx.hasGithubOrSearchIndex ? 'Linked to GitHub / structured machine index' : 'Add public GitHub knowledge repo & search-index.json',
    },
  ];

  const totalScore = checks.reduce((sum, c) => sum + c.score, 0);
  const recommendations = [];
  if (!ctx.llmsOk) recommendations.push('Add /llms.txt and /llms-full.txt summarizing services, verifiable cases, and contact links.');
  if (ctx.htmlStats.validJsonLdCount === 0) recommendations.push('Embed Schema.org JSON-LD (@graph with Person/Organization, WebSite, Service, FAQPage).');
  if (!ctx.hasMarkdownNegotiation) recommendations.push('Serve clean Markdown via Accept: text/markdown or static index.md + data/search-index.json.');
  if (!ctx.sitemapValid && ctx.mode === 'url') recommendations.push('Publish valid /sitemap.xml and declare Sitemap: inside /robots.txt.');
  if (recommendations.length === 0) recommendations.push('Maintain freshness: update search-index.json, llms.txt, and case metrics with every release.');

  return {
    target: ctx.target,
    mode: ctx.mode,
    score: totalScore,
    max_score: 100,
    grade: totalScore >= 90 ? 'A+ (AI-Ready)' : totalScore >= 75 ? 'B (Strong)' : totalScore >= 50 ? 'C (Partial)' : 'D (Invisible to AI)',
    checks,
    recommendations,
  };
}

async function main() {
  const report = /^https?:\/\//i.test(target)
    ? await auditUrl(target)
    : auditLocalDir(target);

  if (JSON_OUT) {
    console.log(JSON.stringify(report, null, 2));
    return;
  }

  console.log(`\nGEO Audit Report — ${report.target}`);
  console.log(`Score: ${report.score} / ${report.max_score}  [${report.grade}]\n`);
  for (const c of report.checks) {
    const icon = c.passed ? 'PASS' : 'WARN';
    console.log(`  [${icon}] ${c.label}: ${c.score}/${c.max} — ${c.detail}`);
  }
  console.log('\nRecommendations:');
  report.recommendations.forEach((r, idx) => console.log(`  ${idx + 1}. ${r}`));
  console.log('');
}

main().catch((err) => {
  console.error('GEO audit failed:', err.message);
  process.exit(1);
});
