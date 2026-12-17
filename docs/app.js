const INSTALL_PROMPTS = {
  'chatgpt-codex': 'Install Makary AI Integrator Skill Kit: https://makpromak.github.io/makary-ai-integrator/kit/install.md',
  'claude-code': 'Install Makary AI Integrator Skill Kit (Claude / Claude Code): https://makpromak.github.io/makary-ai-integrator/kit/install.md',
  antigravity: 'Install Makary AI Integrator Skill Kit (Antigravity): https://makpromak.github.io/makary-ai-integrator/kit/install.md',
};

const NB_ASSET_CAPTIONS = {
  'nb-hero-architect.webp': 'Оркестрация ИИ-агентов и бизнес-контуров',
  'nb-1c-enterprise.webp': 'Безопасный мост 1С + ERP + закрытый контур 152-ФЗ',
  'nb-geo-agents.webp': 'GEO-витрина: как ИИ-агенты читают базу знаний',
  'nb-voice-leads.webp': 'AI-аудит входящих и исходящих звонков Asterisk / VT24',
  'nb-content-factory.webp': 'Промышленный контент-завод для E-com и медиа',
};

const state = {
  index: null,
  kit: null,
  query: '',
  category: 'all',
  viewMode: 'cards',
  activeRuntime: 'chatgpt-codex',
  filtered: [],
};

const qs = (sel) => document.querySelector(sel);
const qsa = (sel) => [...document.querySelectorAll(sel)];

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function initTheme() {
  const root = document.documentElement;
  const btn = qs('#theme-toggle');
  try {
    const saved = localStorage.getItem('makary_showcase_theme');
    if (saved === 'ceramic' || saved === 'obsidian') {
      root.setAttribute('data-theme', saved);
    }
  } catch {
    // ignore storage restrictions
  }
  btn?.addEventListener('click', () => {
    const next = root.getAttribute('data-theme') === 'ceramic' ? 'obsidian' : 'ceramic';
    root.setAttribute('data-theme', next);
    try {
      localStorage.setItem('makary_showcase_theme', next);
    } catch {
      // ignore
    }
  });
}

function initTactilePress() {
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.tactile');
    if (el) el.classList.add('is-pressed');
  });
  const clear = () => qsa('.tactile.is-pressed').forEach((el) => el.classList.remove('is-pressed'));
  document.addEventListener('pointerup', clear);
  document.addEventListener('pointercancel', clear);
}

function updateSegmentedPill() {
  const container = qs('#category-segmented');
  const active = container?.querySelector('.seg-btn.is-active');
  const pill = container?.querySelector('.segmented-pill');
  if (!container || !active || !pill) return;
  pill.style.width = `${active.offsetWidth}px`;
  pill.style.transform = `translateX(${active.offsetLeft - 4}px)`;
}

function renderCategories(categories) {
  const container = qs('#category-segmented');
  if (!container) return;
  container.innerHTML = '<span class="segmented-pill" aria-hidden="true"></span>';

  const allCats = [{ key: 'all', label: 'Все материалы' }, ...categories.map((c) => ({ key: c, label: c }))];
  for (const cat of allCats) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'seg-btn' + (state.category === cat.key ? ' is-active' : '');
    btn.dataset.category = cat.key;
    btn.setAttribute('aria-pressed', state.category === cat.key ? 'true' : 'false');
    btn.textContent = cat.label;
    container.appendChild(btn);
  }

  container.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn');
    if (!btn) return;
    selectCategory(btn.dataset.category);
  });

  container.addEventListener('keydown', (e) => {
    const btns = qsa('#category-segmented .seg-btn');
    const idx = btns.indexOf(document.activeElement);
    if (idx === -1) return;
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % btns.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + btns.length) % btns.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = btns.length - 1;
    if (nextIdx !== -1) {
      e.preventDefault();
      btns[nextIdx].focus();
      selectCategory(btns[nextIdx].dataset.category);
    }
  });

  requestAnimationFrame(updateSegmentedPill);
  window.addEventListener('resize', updateSegmentedPill);
}

function selectCategory(cat) {
  state.category = cat;
  qsa('#category-segmented .seg-btn').forEach((btn) => {
    const active = btn.dataset.category === cat;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  updateSegmentedPill();
  filterAndRender();
}

function scoreItem(item, tokens) {
  if (tokens.length === 0) return 1;
  const title = (item.title || '').toLowerCase().replace(/ё/g, 'е');
  const tags = (item.tags || []).join(' ').toLowerCase().replace(/ё/g, 'е');
  const summary = (item.summary || '').toLowerCase().replace(/ё/g, 'е');
  const body = (item.body_text || item.excerpt || '').toLowerCase().replace(/ё/g, 'е');
  const roi = (item.roi || '').toLowerCase().replace(/ё/g, 'е');

  let score = 0;
  for (const t of tokens) {
    if (title.includes(t)) score += 4.5;
    if (tags.includes(t)) score += 3.5;
    if (summary.includes(t)) score += 2.2;
    if (roi.includes(t)) score += 1.8;
    if (body.includes(t)) score += 1.0;
  }
  return score;
}

function filterAndRender() {
  const items = state.index?.items || [];
  const rawTokens = state.query.trim().toLowerCase().replace(/ё/g, 'е').split(/\s+/).filter(Boolean);

  let res = items;
  if (state.category !== 'all') {
    res = res.filter((it) => it.category === state.category);
  }
  if (rawTokens.length > 0) {
    res = res
      .map((it) => ({ ...it, _score: scoreItem(it, rawTokens) }))
      .filter((it) => it._score > 0)
      .sort((a, b) => b._score - a._score);
  }

  state.filtered = res;
  renderResults();
}

function ndaLabel(status) {
  const norm = String(status || '').toLowerCase().replace(/-/g, '_');
  if (norm.includes('anonymized') || norm.includes('nda')) {
    return 'NDA-безопасный шаблон';
  }
  if (norm.startsWith('public_brand')) return 'Публичный кейс';
  return 'Открытый чертёж';
}

function renderResults() {
  const grid = qs('#cards-grid');
  const jsonPre = qs('#json-preview');
  const countEl = qs('#results-count');
  if (!grid || !jsonPre || !countEl) return;

  const total = state.index?.items?.length || 0;
  countEl.textContent = `Найдено ${state.filtered.length} из ${total} материалов`;

  if (state.viewMode === 'json') {
    grid.hidden = true;
    jsonPre.hidden = false;
    const payload = {
      query: state.query,
      category: state.category,
      count: state.filtered.length,
      results: state.filtered.map(({ body_text, tokens, _score, ...clean }) => clean),
    };
    jsonPre.textContent = JSON.stringify(payload, null, 2);
    return;
  }

  grid.hidden = false;
  jsonPre.hidden = true;

  if (state.filtered.length === 0) {
    grid.innerHTML = `<div class="item-card" style="grid-column: 1 / -1;">
      <h3>По запросу «${escapeHtml(state.query)}» ничего не найдено</h3>
      <p class="item-summary">Попробуйте: 1С, 152-ФЗ, XML, Asterisk, GEO, ROI, самообучающаяся папка.</p>
    </div>`;
    return;
  }

  grid.innerHTML = state.filtered
    .map((it) => {
      const tags = [...(it.tags || []).slice(0, 4)].map((t) => `<span class="tag-chip">${escapeHtml(t)}</span>`).join('');
      const roiHtml = it.roi ? `<div class="item-roi tabular-nums">${escapeHtml(it.roi)}</div>` : '';
      return `
        <button type="button" class="item-card tactile" data-item-id="${escapeHtml(it.id)}">
          <div>
            <div class="card-top">
              <span class="badge">${escapeHtml(it.category)}</span>
              <span class="badge badge-nda">${escapeHtml(ndaLabel(it.nda_status))}</span>
            </div>
            <h3>${escapeHtml(it.title)}</h3>
            <p class="item-summary">${escapeHtml(it.summary)}</p>
          </div>
          <div>
            ${roiHtml}
            <div class="tags-row" style="margin-top: 10px;">${tags}</div>
          </div>
        </button>
      `;
    })
    .join('');
}

function initDialog() {
  const dialog = qs('#detail-dialog');
  const closeBtn = qs('#dialog-close');
  const grid = qs('#cards-grid');
  if (!dialog || !grid) return;

  grid.addEventListener('click', (e) => {
    const card = e.target.closest('.item-card[data-item-id]');
    if (!card) return;
    const item = state.filtered.find((x) => x.id === card.dataset.itemId);
    if (!item) return;

    qs('#dialog-category').textContent = item.category;
    qs('#dialog-nda').textContent = ndaLabel(item.nda_status);
    qs('#dialog-title').textContent = item.title;
    qs('#dialog-summary').textContent = item.summary;

    const roiBox = qs('#dialog-roi-box');
    if (item.roi) {
      roiBox.hidden = false;
      qs('#dialog-roi-text').textContent = item.roi;
    } else {
      roiBox.hidden = true;
    }

    const combinedTags = [...new Set([...(item.stack || []), ...(item.tags || [])])];
    qs('#dialog-tags').innerHTML = combinedTags.map((t) => `<span class="tag-chip">${escapeHtml(t)}</span>`).join('');

    const secBlock = qs('#dialog-sections-block');
    const secList = qs('#dialog-sections');
    if (item.sections && item.sections.length > 0) {
      secBlock.hidden = false;
      secList.innerHTML = item.sections.slice(0, 8).map((s) => `<li>${escapeHtml(s)}</li>`).join('');
    } else {
      secBlock.hidden = true;
    }

    qs('#dialog-excerpt').textContent = item.excerpt || item.summary;
    qs('#dialog-github-link').href = item.github_url || 'https://github.com/makpromak/makary-ai-integrator';

    const makaryLink = qs('#dialog-makary-link');
    if (item.makary_url) {
      makaryLink.hidden = false;
      makaryLink.href = item.makary_url;
    } else {
      makaryLink.hidden = true;
    }

    const tgText = encodeURIComponent(`Здравствуйте, Макарий! Интересует внедрение по материалу: "${item.title}" (${item.path}).`);
    qs('#dialog-tg-link').href = `https://t.me/makaryyoutube?text=${tgText}`;

    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  });

  closeBtn?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
}

function initSkillKit() {
  const codeEl = qs('#install-command-text');
  const copyBtn = qs('#copy-install-btn');
  const statusEl = qs('#copy-status');

  qsa('.runtime-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rt = btn.dataset.runtime;
      state.activeRuntime = rt;
      qsa('.runtime-btn').forEach((b) => {
        const active = b.dataset.runtime === rt;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      if (codeEl && INSTALL_PROMPTS[rt]) {
        codeEl.textContent = INSTALL_PROMPTS[rt];
      }
      if (statusEl) statusEl.textContent = `Выбран формат для ${btn.textContent.trim()} — нажмите Copy и вставьте в чат агента.`;
    });
  });

  copyBtn?.addEventListener('click', async () => {
    const text = codeEl?.textContent || '';
    try {
      await navigator.clipboard.writeText(text);
      copyBtn.textContent = 'Copied ✓';
      if (statusEl) statusEl.textContent = 'Команда установки скопирована в буфер обмена.';
      setTimeout(() => { copyBtn.textContent = 'Copy'; }, 2200);
    } catch {
      if (statusEl) statusEl.textContent = 'Выделите строку выше и скопируйте вручную (Ctrl/Cmd+C).';
    }
  });
}

function renderSkillsGrid(kit) {
  const grid = qs('#skills-grid');
  if (!grid || !kit?.skills) return;
  grid.innerHTML = kit.skills
    .map((s) => `
      <div class="skill-mini-card">
        <strong>${escapeHtml(s.name)}</strong>
        <p>${escapeHtml(s.tagline)}</p>
      </div>
    `)
    .join('');
}

function renderNbGallery(assets) {
  const sec = qs('#nb-gallery-section');
  const grid = qs('#nb-gallery-grid');
  if (!sec || !grid || !Array.isArray(assets) || assets.length === 0) return;

  sec.hidden = false;
  grid.innerHTML = assets
    .map((filename) => {
      const cap = NB_ASSET_CAPTIONS[filename] || filename;
      return `
        <figure class="nb-figure">
          <img src="./assets/${escapeHtml(filename)}" alt="${escapeHtml(cap)}" width="1600" height="900" loading="lazy">
          <figcaption>${escapeHtml(cap)}</figcaption>
        </figure>
      `;
    })
    .join('');
}

function initGeoAudit() {
  const domainInput = qs('#geo-domain-input');
  const cliBox = qs('#geo-cli-preview');
  const copyBtn = qs('#copy-geo-cli-btn');
  const runBtn = qs('#run-local-geo-btn');

  const updateCli = () => {
    const val = (domainInput?.value || 'https://makary.pro').trim() || 'https://makary.pro';
    if (cliBox) cliBox.textContent = `node scripts/geo-audit.mjs ${val}`;
  };
  domainInput?.addEventListener('input', updateCli);

  copyBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(cliBox.textContent);
      copyBtn.textContent = 'Скопировано ✓';
      setTimeout(() => { copyBtn.textContent = 'Скопировать CLI'; }, 2000);
    } catch {
      // ignore
    }
  });

  runBtn?.addEventListener('click', async () => {
    const checks = [];
    let score = 0;

    // 1. llms.txt
    try {
      const res = await fetch('./llms.txt');
      const ok = res.ok && (await res.text()).length > 40;
      checks.push({ label: 'llms.txt (20 б.)', ok, pts: ok ? 20 : 0 });
      if (ok) score += 20;
    } catch {
      checks.push({ label: 'llms.txt (20 б.)', ok: false, pts: 0 });
    }

    // 2. JSON-LD
    const ldCount = qsa('script[type="application/ld+json"]').length;
    const ldOk = ldCount > 0;
    checks.push({ label: 'JSON-LD @graph (20 б.)', ok: ldOk, pts: ldOk ? 20 : 0 });
    if (ldOk) score += 20;

    // 3. Machine search-index & install.md
    const idxOk = Boolean(state.index?.items?.length);
    checks.push({ label: 'search-index.json + kit/install.md (30 б.)', ok: idxOk, pts: idxOk ? 30 : 0 });
    if (idxOk) score += 30;

    // 4. Semantic HTML
    const h1Count = qsa('h1').length;
    const metaDesc = Boolean(qs('meta[name="description"]')?.content);
    const semOk = h1Count === 1 && metaDesc && Boolean(document.title);
    checks.push({ label: 'Семантика HTML / H1 / Meta (15 б.)', ok: semOk, pts: semOk ? 15 : 0 });
    if (semOk) score += 15;

    // 5. GitHub corroboration
    const ghOk = Boolean(qs('a[href*="github.com/makpromak"]'));
    checks.push({ label: 'GitHub Knowledge Base Link (15 б.)', ok: ghOk, pts: ghOk ? 15 : 0 });
    if (ghOk) score += 15;

    qs('#geo-score-val').textContent = `${score} / 100`;
    qs('#geo-grade-badge').textContent = score >= 90 ? 'A+ (AI-Ready)' : 'B (Partial)';
    qs('#geo-checklist').innerHTML = checks
      .map((c) => `<li><span>${escapeHtml(c.label)}</span><strong>${c.ok ? 'PASS' : 'WARN'} (${c.pts})</strong></li>`)
      .join('');
  });
}

function initLeadBuilder() {
  const form = qs('#telegram-brief-form');
  const company = qs('#lead-company');
  const system = qs('#lead-system');
  const task = qs('#lead-task');
  const sendLink = qs('#telegram-send-link');
  const copyBtn = qs('#copy-brief-btn');
  const statusEl = qs('#brief-status');

  const buildBrief = () => {
    const parts = [
      'Здравствуйте, Макарий! Заявка с GitHub-витрины (makary-ai-integrator):',
      company?.value ? `• Компания/ниша: ${company.value.trim()}` : null,
      system?.value ? `• Текущий контур: ${system.value.trim()}` : null,
      task?.value ? `• Задача: ${task.value.trim()}` : '• Задача: Нужен аудит архитектуры и расчёт внедрения ИИ.',
    ].filter(Boolean);
    return parts.join('\n');
  };

  const syncHref = () => {
    if (!sendLink) return;
    sendLink.href = `https://t.me/makaryyoutube?text=${encodeURIComponent(buildBrief())}`;
  };

  [company, system, task].forEach((el) => el?.addEventListener('input', syncHref));
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    syncHref();
    window.open(sendLink.href, '_blank', 'noopener,noreferrer');
  });

  copyBtn?.addEventListener('click', async () => {
    const txt = buildBrief();
    try {
      await navigator.clipboard.writeText(txt);
      if (statusEl) statusEl.textContent = 'Текст заявки скопирован. Можете вставить его в Telegram @makaryyoutube.';
    } catch {
      if (statusEl) statusEl.textContent = 'Используйте кнопку «Отправить в Telegram Макарию».';
    }
  });

  syncHref();
}

function initSearchAndShortcuts() {
  const input = qs('#search-input');
  input?.addEventListener('input', () => {
    state.query = input.value;
    filterAndRender();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== input && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) {
      e.preventDefault();
      input?.focus();
    }
  });

  qsa('.mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.viewMode = btn.dataset.view;
      qsa('.mode-btn').forEach((b) => {
        const active = b.dataset.view === state.viewMode;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      renderResults();
    });
  });

  const urlParams = new URLSearchParams(window.location.search);
  const qParam = urlParams.get('q');
  if (qParam && input) {
    input.value = qParam;
    state.query = qParam;
  }
}

async function bootstrap() {
  initTheme();
  initTactilePress();
  initSkillKit();
  initDialog();
  initGeoAudit();
  initLeadBuilder();
  initSearchAndShortcuts();

  try {
    const [idxRes, kitRes] = await Promise.all([
      fetch('./data/search-index.json'),
      fetch('./kit/kit.json'),
    ]);
    if (idxRes.ok) {
      state.index = await idxRes.json();
      renderCategories(state.index.categories || []);
      renderNbGallery(state.index.available_assets || []);
      filterAndRender();
    }
    if (kitRes.ok) {
      state.kit = await kitRes.json();
      renderSkillsGrid(state.kit);
    }
  } catch (err) {
    const countEl = qs('#results-count');
    if (countEl) countEl.textContent = `Ошибка загрузки индекса: ${err.message}`;
  }
}

bootstrap();
