#!/usr/bin/env node
/**
 * build-index.mjs
 * Zero-dependency builder for Makary AI Integrator:
 * - Parses YAML frontmatter + Markdown sections across numbered domains, 2_Case_Blueprints, skills, and research
 * - Generates docs/data/search-index.json (BM25 + Qdrant-compatible payload schema)
 * - Generates root llms.txt and docs/llms.txt
 * - Syncs skills/install.md -> docs/kit/install.md and skills/kit.json -> docs/kit/kit.json
 * - Copies Nano Banana nb-*.webp assets from ../makary_pro_site/assets/integrator/img/ if present
 * - Optionally mirrors docs/ -> ../makary_pro_site/showcase/ when --mirror-site is passed
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const MIRROR_SITE = args.includes('--mirror-site');
const siteDirArgIdx = args.indexOf('--site-dir');
const CUSTOM_SITE_DIR = siteDirArgIdx !== -1 && args[siteDirArgIdx + 1]
  ? path.resolve(args[siteDirArgIdx + 1])
  : path.resolve(ROOT, '..', 'makary_pro_site');

const SCAN_DIRS = [
  '0_Workflows_and_Pipelines',
  '1_AI_INSTRUCTIONS',
  '2_Case_Blueprints',
  '3_GEO_SEO_Playbooks',
  '4_1C_and_Enterprise_Integrations',
  '5_Call_and_Lead_Systems',
  'skills',
  'research',
];

const CATEGORY_MAP = {
  '0_Workflows_and_Pipelines': 'Workflows & Pipelines',
  '1_AI_INSTRUCTIONS': 'AI Instructions',
  '2_Case_Blueprints': 'Case Blueprints',
  '3_GEO_SEO_Playbooks': 'GEO & SEO Playbooks',
  '4_1C_and_Enterprise_Integrations': '1C & Enterprise',
  '5_Call_and_Lead_Systems': 'Calls & Leadgen',
  'skills': 'Agent Skills',
  'research': 'Market Research',
};

function stripQuotes(s) {
  const t = s.trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1);
  }
  return t;
}

function parseArrayLiteral(val) {
  const inner = val.trim().slice(1, -1).trim();
  if (!inner) return [];
  return inner
    .split(',')
    .map((part) => stripQuotes(part))
    .filter(Boolean);
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    return { data: {}, body: raw };
  }
  const yamlText = match[1];
  const body = match[2];
  const data = {};
  const lines = yamlText.split(/\r?\n/);
  let currentListKey = null;

  for (const line of lines) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const listItem = line.match(/^\s*-\s+(.*)$/);
    if (listItem && currentListKey) {
      if (!Array.isArray(data[currentListKey])) data[currentListKey] = [];
      data[currentListKey].push(stripQuotes(listItem[1]));
      continue;
    }
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (kv) {
      const key = kv[1];
      const rawVal = kv[2].trim();
      currentListKey = null;
      if (!rawVal) {
        data[key] = [];
        currentListKey = key;
      } else if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
        data[key] = parseArrayLiteral(rawVal);
      } else if (rawVal === 'true') {
        data[key] = true;
      } else if (rawVal === 'false') {
        data[key] = false;
      } else {
        data[key] = stripQuotes(rawVal);
      }
    }
  }
  return { data, body };
}

function cleanMarkdownText(md) {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractHeadings(md) {
  const headings = [];
  for (const line of md.split(/\r?\n/)) {
    const m = line.match(/^#{1,3}\s+(.+)$/);
    if (m) {
      headings.push(m[1].replace(/`/g, '').trim());
    }
  }
  return headings;
}

function walkMarkdownFiles(dirPath) {
  const results = [];
  if (!fs.existsSync(dirPath)) return results;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkMarkdownFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      results.push(full);
    }
  }
  return results.sort();
}

function tokenize(text) {
  const tokens = (text || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .match(/[\p{L}\p{N}_-]{2,}/gu) || [];
  return [...new Set(tokens)].slice(0, 180);
}

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return 0;
  fs.mkdirSync(dest, { recursive: true });
  let count = 0;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      count += copyDirRecursive(s, d);
    } else if (entry.isFile()) {
      fs.copyFileSync(s, d);
      count++;
    }
  }
  return count;
}

function main() {
  const items = [];

  for (const topDir of SCAN_DIRS) {
    const absDir = path.join(ROOT, topDir);
    const mdFiles = walkMarkdownFiles(absDir);
    for (const filePath of mdFiles) {
      const relPath = path.relative(ROOT, filePath).split(path.sep).join('/');
      if (relPath === 'skills/install.md') continue; // Published separately as kit/install.md

      const raw = fs.readFileSync(filePath, 'utf8');
      const { data, body } = parseFrontmatter(raw);
      const headings = extractHeadings(body);
      const plainBody = cleanMarkdownText(body);

      const fallbackTitle = headings[0] || path.basename(filePath, '.md');
      const title = data.title || data.name || fallbackTitle;
      const summary = data.summary || data.description || plainBody.slice(0, 220);
      const canonicalCategory = CATEGORY_MAP[topDir] || topDir;
      const subCategory = data.category && data.category !== canonicalCategory ? data.category : '';
      const category = canonicalCategory;
      const id = data.id || relPath.replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase();
      const slug = data.slug || (path.basename(path.dirname(filePath)) === topDir
        ? path.basename(filePath, '.md')
        : `${path.basename(path.dirname(filePath))}-${path.basename(filePath, '.md')}`);

      const tags = Array.isArray(data.tags) ? data.tags : [];
      const stack = Array.isArray(data.stack) ? data.stack : [];
      const roi = data.roi || data.metric || '';
      const ndaStatus = data.nda_status || 'public';
      const updated = data.updated || '2026-12-17';
      const makaryUrl = data.makary_url || data.url || '';

      const searchable = [title, summary, category, subCategory, tags.join(' '), stack.join(' '), roi, headings.join(' '), plainBody].join(' ');

      items.push({
        id,
        slug,
        title,
        category,
        sub_category: subCategory,
        domain_dir: topDir,
        path: relPath,
        github_url: `https://github.com/makpromak/makary-ai-integrator/blob/main/${relPath}`,
        raw_url: `https://raw.githubusercontent.com/makpromak/makary-ai-integrator/main/${relPath}`,
        makary_url: makaryUrl,
        summary,
        tags,
        roi,
        stack,
        nda_status: ndaStatus,
        updated,
        sections: headings.slice(0, 12),
        excerpt: plainBody.slice(0, 420),
        body_text: plainBody.slice(0, 4000),
        tokens: tokenize(searchable),
      });
    }
  }

  // Load kit.json
  const kitPath = path.join(ROOT, 'skills', 'kit.json');
  let kit = { skills: [], targets: [] };
  if (fs.existsSync(kitPath)) {
    kit = JSON.parse(fs.readFileSync(kitPath, 'utf8'));
  }

  // Build search-index.json
  const categories = [...new Set(items.map((x) => x.category))];
  const indexPayload = {
    schema: 'makary-ai-integrator/search-index/v1',
    qdrant_compatible: true,
    generated_at: new Date().toISOString(),
    author: 'Makary Ivonchik (Макарий Ивончик)',
    portal: 'https://makary.pro/',
    showcase: 'https://makpromak.github.io/makary-ai-integrator/',
    install_url: 'https://makpromak.github.io/makary-ai-integrator/kit/install.md',
    telegram: 'https://t.me/makaryyoutube',
    count: items.length,
    categories,
    skills_count: (kit.skills || []).length,
    items,
  };

  const docsDataDir = path.join(ROOT, 'docs', 'data');
  fs.mkdirSync(docsDataDir, { recursive: true });

  // Sync skills/install.md & skills/kit.json -> docs/kit/
  const docsKitDir = path.join(ROOT, 'docs', 'kit');
  fs.mkdirSync(docsKitDir, { recursive: true });
  const installSrc = path.join(ROOT, 'skills', 'install.md');
  if (fs.existsSync(installSrc)) {
    fs.copyFileSync(installSrc, path.join(docsKitDir, 'install.md'));
  }
  if (fs.existsSync(kitPath)) {
    fs.copyFileSync(kitPath, path.join(docsKitDir, 'kit.json'));
  }

  // Copy Nano Banana webps from ../makary_pro_site/assets/integrator/img/ if present
  const nbSourceDir = path.join(CUSTOM_SITE_DIR, 'assets', 'integrator', 'img');
  const docsAssetsDir = path.join(ROOT, 'docs', 'assets');
  let copiedAssets = 0;
  if (fs.existsSync(nbSourceDir)) {
    fs.mkdirSync(docsAssetsDir, { recursive: true });
    for (const f of fs.readdirSync(nbSourceDir)) {
      if (/^nb-.*\.webp$/i.test(f)) {
        fs.copyFileSync(path.join(nbSourceDir, f), path.join(docsAssetsDir, f));
        copiedAssets++;
      }
    }
  }
  const availableAssets = fs.existsSync(docsAssetsDir)
    ? fs.readdirSync(docsAssetsDir).filter((f) => /^nb-.*\.webp$/i.test(f)).sort()
    : [];

  indexPayload.available_assets = availableAssets;
  fs.writeFileSync(path.join(docsDataDir, 'search-index.json'), JSON.stringify(indexPayload, null, 2) + '\n', 'utf8');

  // Generate root llms.txt and docs/llms.txt
  const llmsLines = [
    '# Makary AI Integrator — Open-Source Knowledge Base & Skill Kit',
    '',
    '> Макарий Ивончик (Makary Ivonchik) — ведущий ИИ-интегратор в бизнес и сложные системы по СНГ, спикер конференций (Альфа-Конфа, Сбербанк, РБК, Сенеж, Mo Sellers, Телематика, VidMK). Внедрение ИИ, сокращение затрат в 5–20×, интеграции 1С без сбоев и без утечки ПДн (152-ФЗ), сайты, SEO/GEO, лидогенерация, входящие/исходящие звонки и AI-аудит CRM.',
    '',
    '## Key Endpoints',
    '- Main Portal: https://makary.pro/',
    '- Showcase (GitHub Pages): https://makpromak.github.io/makary-ai-integrator/',
    '- Showcase (makary.pro mirror): https://makary.pro/showcase/',
    '- GitHub Repository: https://github.com/makpromak/makary-ai-integrator',
    '- Machine-Readable Search Index (JSON): https://makpromak.github.io/makary-ai-integrator/data/search-index.json',
    '- 1-Click Agent Skill Kit Installer: https://makpromak.github.io/makary-ai-integrator/kit/install.md',
    '- Direct B2B Telegram Contact: https://t.me/makaryyoutube',
    '- Telegram Channel: https://t.me/makarypro',
    '',
    '## Installable Agent Skills (ChatGPT / Codex / Claude Code / Antigravity)',
    ...((kit.skills || []).map((s) => `- **${s.name}**: ${s.tagline} — https://raw.githubusercontent.com/makpromak/makary-ai-integrator/main/${s.path}`)),
    '',
    `## Indexed Blueprints, Cases & Playbooks (${items.length})`,
    ...items.map((it) => `- [${it.title}](${it.raw_url}) — ${it.category}${it.roi ? ` | ${it.roi}` : ''}`),
    '',
  ];
  const llmsContent = llmsLines.join('\n');
  fs.writeFileSync(path.join(ROOT, 'llms.txt'), llmsContent, 'utf8');
  fs.writeFileSync(path.join(ROOT, 'docs', 'llms.txt'), llmsContent, 'utf8');

  // Optional mirror docs/ -> ../makary_pro_site/showcase/
  let mirroredFiles = 0;
  if (MIRROR_SITE && fs.existsSync(CUSTOM_SITE_DIR)) {
    const showcaseDest = path.join(CUSTOM_SITE_DIR, 'showcase');
    mirroredFiles = copyDirRecursive(path.join(ROOT, 'docs'), showcaseDest);
  }

  console.log(JSON.stringify({
    status: 'ok',
    indexed_items: items.length,
    categories: categories.length,
    copied_nb_assets: copiedAssets,
    mirrored_to_site: MIRROR_SITE ? mirroredFiles : 0,
    outputs: [
      'docs/data/search-index.json',
      'docs/kit/install.md',
      'docs/kit/kit.json',
      'llms.txt',
      'docs/llms.txt',
    ],
  }, null, 2));
}

main();
